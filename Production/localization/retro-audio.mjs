// Audio-only demo and verification. All outputs stay in the batch cache.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync,
  mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ambience, cues, duration, foley, fps, frame, rate, score, validateCues } from './retro-score.mjs';
import { digest, localVoice, piperProvider, run } from './retro-voice.mjs';

const tools = fileURLToPath(new URL('../../tools/', import.meta.url));
const cache = join(tools, 'audio-batch-005');
const pcm = ['-ar', String(rate), '-ac', '2', '-c:a', 'pcm_s16le'];
const archived = {
  'pt-BR': ['pilot-faber-narrative/pt-BR/voice.wav', '38511724c2dbb0a8124a092fc688d5a67c232e9bc419bffa717dd02d7fac3b88'],
  'en-US': ['pilot-norman/en-US/voice.wav', '68d2b478700577a6b827f3023a2214d7cf43c5ef697d3804694efcfcdc3bc1a6'],
};
const grunt = ['pilot/emu-call-01-grunt.wav', '1899ef365c4c8becfe8ce9339db2c07c9d986a1385cf616debc31880f0b4e50b'];
const credits = 'Original composition and synthesized sound design for Video Craft. No third-party music, samples or sound banks. Rights reserved by the project.';
const voices = {
  'pt-BR': 'Preste atenção. O emu esticou o pescoço, deu dois passos... e mudou de ideia!',
  'en-US': 'Watch closely. The emu stretched its neck, took two steps... and changed its mind!',
};

export function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function safeRead(path) {
  check(realpathSync(path) === path, 'Redirected audio asset');
  return readFileSync(path);
}

function previous([name, sha256]) {
  const path = join(tools, 'audio-batch-004', name);
  check(digest(safeRead(path)) === sha256, 'Archived audio hash mismatch');
  return path;
}

export function ff(executable, ...args) {
  return run(executable, ['-hide_banner', '-nostdin', '-xerror', ...args]);
}

export function decode(ffmpeg, path) {
  return ff(ffmpeg, '-loglevel', 'error', '-i', path, '-ar', String(rate), '-ac', '1',
    '-f', 's16le', '-').stdout;
}

export function samples(buffer) {
  return Float64Array.from({ length: buffer.length / 2 }, (_, i) => buffer.readInt16LE(2 * i) / 32768);
}

export function wav(path, track) {
  const size = track.length * 4;
  const buffer = Buffer.alloc(44 + size);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(size + 36, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(size, 40);
  track.forEach((sample, i) => {
    check(Number.isFinite(sample) && Math.abs(sample) < 1, 'PCM overflow');
    const value = Math.round(sample * 32767);
    buffer.writeInt16LE(value, 44 + i * 4);
    buffer.writeInt16LE(value, 46 + i * 4);
  });
  writeFileSync(path, buffer, { flag: 'wx' });
}

export function measure(ffmpeg, path, peakLimit = -1) {
  const log = ff(ffmpeg, '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-').stderr.toString();
  const stats = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1));
  const lufs = stats.input_i === '-inf' ? -Infinity : Number(stats.input_i);
  const dbtp = Number(stats.input_tp);
  const seconds = decode(ffmpeg, path).length / (2 * rate);
  check((Number.isFinite(lufs) || (seconds < .4 && lufs === -Infinity))
    && Number.isFinite(dbtp) && dbtp <= peakLimit, `Invalid loudness or true peak: ${path.split(/[\\/]/).pop()}`);
  return { seconds, lufs: Number.isFinite(lufs) ? lufs : null, dbtp };
}

export function cuePeak(track) {
  const block = rate / 100;
  let max = -1;
  let at = 0;
  for (let i = 0; i < track.length; i += block) {
    let power = 0;
    for (let j = i; j < Math.min(i + block, track.length); j++) power += track[j] ** 2;
    if (power > max) {
      max = power;
      at = i + block / 2;
    }
  }
  return at;
}

export function synthesizeVoice(provider, locale, output, ffmpeg) {
  check(Object.hasOwn(voices, locale), 'Inactive voice locale');
  const provenance = provider.synthesize({ locale, text: voices[locale], output });
  const metrics = measure(ffmpeg, output);
  check(metrics.seconds >= .5 && metrics.seconds <= 10 && metrics.dbtp > -45, 'Invalid narration duration or level');
  return { provenance, metrics };
}

function archiveVoice(root, ffmpeg, locale) {
  const { model, config, ...provenance } = localVoice(locale);
  const source = decode(ffmpeg, previous(archived[locale]));
  check(source.length === 42 * rate * 2, 'Unexpected archived voice duration');
  // Opening scene, including its original pauses; leave space for effects after it.
  const track = new Float64Array(duration);
  track.set(samples(source.subarray(0, 6 * rate * 2)));
  const name = `voice-${locale}-archive.wav`;
  wav(join(root, name), track);
  return { name, provenance, source_sha256: archived[locale][1], source_sample_range: [0, 6 * rate] };
}

function build(root, ffmpeg) {
  validateCues(cues);
  const save = (name, data) => writeFileSync(join(root, name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  for (const style of ['ragtime', 'swing', 'narrator']) wav(join(root, style + '.wav'), score(style));
  wav(join(root, 'ambience.wav'), ambience());
  const effects = new Float64Array(duration);
  const measured = cues.map(cue => {
    const sound = cue.asset === 'emu-grunt' ? samples(decode(ffmpeg, previous(grunt))) : foley(cue);
    check(sound.length === cue.duration_frames * frame, 'Foley duration mismatch');
    const peak = cuePeak(sound) + cue.onset_frame * frame;
    check(Math.abs(peak - cue.peak_frame * frame) <= frame, 'Foley peak exceeds one frame tolerance');
    wav(join(root, `foley-${cue.id}.wav`), sound);
    sound.forEach((sample, i) => { effects[cue.onset_frame * frame + i] += sample; });
    return { ...cue, measured_peak_sample: peak };
  });
  wav(join(root, 'sfx.wav'), effects);
  const archives = Object.fromEntries(Object.keys(voices).map(locale => [locale, archiveVoice(root, ffmpeg, locale)]));
  const at = name => join(root, name);
  for (const locale of Object.keys(archives)) {
    ff(ffmpeg, '-loglevel', 'error', '-i', at(archives[locale].name), '-i', at('swing.wav'),
      '-filter_complex', '[1:a][0:a]sidechaincompress=threshold=0.025:ratio=5:attack=12:release=220,apad,atrim=end_sample=480000',
      ...pcm, at(`music-${locale}-ducked.wav`));
    ff(ffmpeg, '-loglevel', 'error', '-i', at(archives[locale].name), '-i', at(`music-${locale}-ducked.wav`),
      '-i', at('sfx.wav'), '-i', at('ambience.wav'), '-filter_complex',
      "amix=inputs=4:normalize=0:weights='1 0.58 0.7 0.45'", '-c:a', 'pcm_f32le', at('sum.wav'));
    // Meter the pre-master and apply gain before oversampled true-peak protection.
    const sum = measure(ffmpeg, at('sum.wav'), Infinity);
    ff(ffmpeg, '-loglevel', 'error', '-i', at('sum.wav'), '-af',
      `volume=${-16 - sum.lufs}dB,aresample=192000,alimiter=limit=0.85:level=0:latency=1`,
      ...pcm, at(`demo-mix-${locale}.wav`));
    rmSync(at('sum.wav'));
  }
  save('cues.json', { fps, sample_rate: rate, picture_sync: 'unvalidated', cues: measured });
  save('manifest.json', { batch: 'AUDIO-BATCH-005', independent_qa: 'pending', picture_sync: 'unvalidated',
    status: 'audio-only-demo', credits, archives, emu_grunt_sha256: grunt[1],
    instruments: ['synthetic piano', 'synthetic clarinet', 'synthetic trumpet', 'synthetic xylophone'],
    assets: Object.fromEntries(readdirSync(root).map(name => [name, {
      sha256: digest(safeRead(at(name))), ...(name.endsWith('.wav') ? measure(ffmpeg, at(name)) : {}),
    }])) });
}

function expectedWavs() {
  return {
    'ragtime.wav': 10, 'swing.wav': 10, 'narrator.wav': 2, 'ambience.wav': 10, 'sfx.wav': 10,
    ...Object.fromEntries(cues.map(cue => [`foley-${cue.id}.wav`, cue.duration_frames / fps])),
    ...Object.fromEntries(Object.keys(voices).flatMap(locale =>
      [`voice-${locale}-archive.wav`, `music-${locale}-ducked.wav`, `demo-mix-${locale}.wav`]
        .map(name => [name, 10]))),
  };
}

function verify(root, ffmpeg) {
  check(realpathSync(root) === root, 'Redirected demo directory');
  const read = name => JSON.parse(safeRead(join(root, name)).toString('utf8'));
  const manifest = read('manifest.json');
  const expected = expectedWavs();
  check(manifest.batch === 'AUDIO-BATCH-005' && manifest.status === 'audio-only-demo'
    && manifest.independent_qa === 'pending' && manifest.picture_sync === 'unvalidated', 'Invalid demo status');
  const names = ['cues.json', ...Object.keys(expected)];
  check(Object.keys(manifest.assets).sort().join() === names.sort().join()
    && readdirSync(root).sort().join() === [...names, 'manifest.json'].sort().join(), 'Unexpected demo assets');
  for (const name of names) {
    const path = join(root, name);
    const { sha256, ...metrics } = manifest.assets[name];
    check(digest(safeRead(path)) === sha256, `Changed demo asset: ${name}`);
    if (name.endsWith('.wav')) {
      const measured = measure(ffmpeg, path);
      check(measured.seconds === expected[name] && Object.keys(measured).every(key => measured[key] === metrics[key]),
        `Invalid audio measurement: ${name} (${measured.seconds}s, expected ${expected[name]}s)`);
      if (name.startsWith('demo-mix')) check(Math.abs(measured.lufs + 16) <= 1, 'Demo mix outside loudness tolerance');
    }
  }
  const timeline = read('cues.json');
  validateCues(timeline.cues);
  check(timeline.fps === fps && timeline.sample_rate === rate && timeline.picture_sync === 'unvalidated'
    && timeline.cues.length === cues.length, 'Invalid cue timeline');
  const expectedSfx = Buffer.alloc(duration * 2);
  for (const [i, cue] of timeline.cues.entries()) {
    const { measured_peak_sample: peak, ...metadata } = cue;
    const pcm = decode(ffmpeg, join(root, `foley-${cues[i].id}.wav`));
    const onset = cue.onset_frame * frame;
    check(Object.keys(cues[i]).length === Object.keys(metadata).length
      && Object.entries(cues[i]).every(([key, value]) => metadata[key] === value)
      && cuePeak(samples(pcm)) + onset === peak
      && Math.abs(peak - cue.peak_frame * frame) <= frame, 'Cue measurement mismatch');
    // The demo cues occupy disjoint frame ranges.
    pcm.copy(expectedSfx, 2 * onset);
  }
  check(decode(ffmpeg, join(root, 'sfx.wav')).equals(expectedSfx), 'SFX stem differs from cue placement');
  return manifest;
}

function output(name) {
  check(typeof name === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(name), 'Expected a simple output directory name');
  check(realpathSync(tools) === tools.replace(/[\\/]$/, ''), 'Redirected tools directory');
  mkdirSync(cache, { recursive: true });
  check(realpathSync(cache) === cache, 'Redirected batch cache');
  return join(cache, name);
}

function main([command, name, ffmpeg, piper, locale]) {
  check(['build', 'verify', 'voice'].includes(command) && ffmpeg,
    'Usage: retro-audio.mjs build|verify NAME FFMPEG; voice NAME FFMPEG PIPER LOCALE');
  const target = output(name);
  if (command === 'verify') return verify(target, ffmpeg);
  check(!existsSync(target), 'Output must be a new directory');
  const scratch = mkdtempSync(join(cache, '.build-'));
  try {
    let result;
    if (command === 'voice') {
      check(piper, 'Supply the installed Piper executable');
      result = synthesizeVoice(piperProvider(piper), locale, join(scratch, 'voice.wav'), ffmpeg);
      result.sha256 = digest(safeRead(join(scratch, 'voice.wav')));
      writeFileSync(join(scratch, 'manifest.json'), JSON.stringify(result, null, 2) + '\n');
    } else {
      build(scratch, ffmpeg);
      result = verify(scratch, ffmpeg);
    }
    renameSync(scratch, target);
    return result;
  } finally {
    if (existsSync(scratch)) {
      check(realpathSync(scratch) === scratch, 'Redirected temporary directory');
      rmSync(scratch, { recursive: true });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
