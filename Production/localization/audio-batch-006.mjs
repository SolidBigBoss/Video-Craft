import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync,
  rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ambience, foley, fps, frame, note, rate } from './retro-score.mjs';
import { check, cuePeak, decode, ff, measure, safeRead, samples, wav } from './retro-audio.mjs';
import { digest, localVoice, piperProvider } from './retro-voice.mjs';

const tools = fileURLToPath(new URL('../../tools/', import.meta.url)).replace(/[\\/]$/, '');
const cache = join(tools, 'audio-batch-006');
const total = 450 * frame;
const speechStart = 180 * frame;
const speechEnd = 270 * frame;
const pcm = ['-fflags', '+bitexact', '-ar', String(rate), '-ac', '2', '-c:a', 'pcm_s16le'];
const lines = { 'en-US': "Ready? Let's find out!", 'pt-BR': 'Pronto? Vamos descobrir!' };
const candidates = { 'en-US': ['norman', 'john'], 'pt-BR': ['faber'] };
const profiles = { standard: 1.06, brisk: .94 };
const phases = ['idle', 'walk', 'presentation', 'surprise', 'celebration'];
const events = [
  ['blink', 45], ['step-left', 105, 'step', 2, 9], ['step-right', 135, 'step', 2, 9],
  ['step-left-2', 165, 'step', 2, 9], ['speech', 180], ['surprise', 270, 'surprise', 4, 16],
  ['jump', 375, 'boing', 7, 23], ['landing', 405, 'step', 2, 10], ['ending', 435],
];

function span(start, end) {
  return { start_frame: start, end_frame_exclusive: end,
    start_sample: start * frame, end_sample_exclusive: end * frame };
}

function music() {
  const track = new Float64Array(total);
  const bars = [
    [0, 48, 76, 79, 77], [45, 45, 72, 74, 76], [90, 50, 77, 81, 79],
    [135, 43, 74, 71, 77], [180, 48], [225, 45],
    [285, 44, 80, 77, 74], [330, 43, 71, 74, 77],
    [360, 48, 76, 79, 84], [405, 43, 77, 74, 71],
  ];
  for (const [start, bass, ...melody] of bars) {
    const chord = bass === 45 || bass === 50 ? [3, 7] : [4, 7];
    const short = start === 330 || start === 360 || start === 405;
    const pulses = short ? [0] : [0, 22];
    for (const pulse of pulses) {
      note(track, (start + pulse) / fps, .43, bass + (pulse ? 7 : 0), 'piano', .11);
      for (const interval of chord)
        note(track, (start + pulse + 13) / fps, .23, bass + 12 + interval, 'piano', .045);
    }
    melody.forEach((pitch, i) => {
      note(track, (start + [0, 14, 22][i]) / fps, .23, pitch, 'clarinet', .12);
      if (start < 180) note(track, (start + [0, 14, 22][i]) / fps, .20, pitch + 12, 'xylophone', .025);
    });
  }
  for (const [at, pitches, instrument, length] of [
    [270, [53, 65, 71], 'trumpet', .32],
    [375, [84], 'xylophone', .22],
    [435, [48, 60, 64, 67, 84], 'piano', .49],
  ]) for (const pitch of pitches) note(track, at / fps, length, pitch, instrument, .09);
  return track;
}

function effects() {
  const track = new Float64Array(total);
  const clips = {};
  const cues = events.map(([id, at, asset, peak, length]) => {
    if (!asset) return { id, ...span(at, at), layer: id === 'ending' ? 'music' : 'animation' };
    const sound = foley({ asset, onset_frame: at, peak_frame: at + peak, duration_frames: length });
    const gain = id === 'landing' ? .95 : asset === 'step' ? .62 : .85;
    const name = `foley-${id}.wav`;
    clips[name] = sound.map(value => value * gain);
    track.set(clips[name], at * frame);
    return { id, ...span(at, at + length), layer: 'foley', file: name,
      planned_peak_sample: (at + peak) * frame,
      music_accent: id === 'surprise' || id === 'jump' };
  });
  return { track, clips, cues };
}

// One pose per video frame, driven by relative RMS of the isolated voice.
export function mouthPoses(voice) {
  check(voice.length <= speechEnd - speechStart, 'Voice exceeds presentation window');
  const rms = Array.from({ length: 90 }, (_, index) => {
    const values = voice.subarray(index * frame, (index + 1) * frame);
    return Math.sqrt(values.reduce((sum, value) => sum + value ** 2, 0) / frame);
  });
  const peak = Math.max(...rms);
  return rms.map((level, index) => {
    const openness = peak && level >= .008 ? Math.min(1, level / peak) : 0;
    return { ...span(180 + index, 181 + index), openness: Number(openness.toFixed(4)),
      shape: openness < .09 ? 'closed' : openness < .45 ? 'slightly-open' : 'open' };
  });
}

function synthesize(root, ffmpeg, piper, locale) {
  const attempts = [];
  let selected;
  for (const candidate of candidates[locale]) {
    const { model, config, ...verified } = localVoice(locale, candidate);
    for (const [profile, lengthScale] of Object.entries(profiles)) {
      const attempt = { candidate, profile, length_scale: lengthScale, verified_model: verified };
      attempts.push(attempt);
      if (!piper) {
        attempt.status = 'piper-not-supplied';
        continue;
      }
      const raw = join(root, 'piper-raw.wav');
      try {
        attempt.provenance = piperProvider(piper, { candidate, lengthScale })
          .synthesize({ locale, text: lines[locale], output: raw });
        const voice = samples(decode(ffmpeg, raw));
        attempt.samples = voice.length;
        const poses = voice.length <= speechEnd - speechStart ? mouthPoses(voice) : [];
        attempt.active_frames = poses.filter(pose => pose.shape !== 'closed').length;
        if (voice.length < rate / 2 || !attempt.active_frames) {
          attempt.status = 'unusable-or-outside-window';
          continue;
        }
        const name = `take-${locale}-${candidate}-${profile}.wav`;
        const metrics = measure(ffmpeg, raw, Infinity);
        attempt.raw_metrics = metrics;
        attempt.first_open_frame = poses.find(pose => pose.shape !== 'closed').start_frame;
        attempt.last_open_frame = poses.findLast(pose => pose.shape !== 'closed').start_frame;
        if (metrics.dbtp >= 0) {
          attempt.status = 'clipped';
          continue;
        }
        wav(join(root, name), voice);
        attempt.file = name;
        attempt.status = 'synthesized';
        selected ??= { name, voice };
      } catch (error) {
        if (!error.message.startsWith('Local tool failed:')) throw error;
        attempt.status = 'local-tool-failed';
        attempt.diagnostic = error.message;
      } finally {
        if (existsSync(raw)) rmSync(raw);
      }
    }
  }
  return { attempts, selected };
}

function mix(root, ffmpeg, locale) {
  const at = name => join(root, name);
  const musicPath = at(`music-${locale}-ducked.wav`);
  const exactLength = `apad=whole_len=${total},atrim=end_sample=${total}`;
  ff(ffmpeg, '-i', at('music.wav'), '-i', at(`voice-${locale}.wav`),
    '-filter_complex', `[0:a][1:a]sidechaincompress=threshold=0.025:ratio=5:attack=12:release=220,${exactLength}`,
    ...pcm, musicPath);
  const sum = at('sum.wav');
  ff(ffmpeg, '-i', at(`voice-${locale}.wav`), '-i', musicPath, '-i', at('sfx.wav'),
    '-i', at('ambience.wav'), '-filter_complex', "amix=inputs=4:normalize=0:weights='1 0.58 0.7 0.45'",
    '-c:a', 'pcm_f32le', sum);
  const { lufs } = measure(ffmpeg, sum, Infinity);
  ff(ffmpeg, '-i', sum, '-af',
    `volume=${-16 - lufs}dB,aresample=192000,alimiter=limit=0.85:level=0:latency=1,aresample=${rate},${exactLength}`,
    ...pcm, at(`demo-mix-${locale}.wav`));
  rmSync(sum);
}

function save(root, name, value) {
  writeFileSync(join(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
}

function inspect(ffmpeg, root, name) {
  const path = join(root, name);
  const bytes = safeRead(path);
  const sha256 = digest(bytes);
  if (!name.endsWith('.wav')) return { sha256 };
  const length = bytes.readUInt32LE(40) / 4;
  check(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 36, 40) === 'data'
    && bytes.readUInt16LE(20) === 1 && bytes.readUInt16LE(22) === 2 && bytes.readUInt32LE(24) === rate
    && bytes.readUInt16LE(34) === 16 && bytes.length === 44 + length * 4, 'Invalid PCM format: ' + name);
  let peak = 0;
  for (let offset = 44; offset < bytes.length; offset += 2)
    peak = Math.max(peak, Math.abs(bytes.readInt16LE(offset)));
  if (!peak) {
    check(name.startsWith('voice-'), 'Unexpected silent stem');
    return { sha256, samples: length, lufs: null, dbtp: null };
  }
  check(peak < 32767, 'Clipped PCM');
  const { seconds, lufs, dbtp } = measure(ffmpeg, path, name.startsWith('demo-mix-') ? -1 : 0);
  check(Math.round(seconds * rate) === length, 'Decoded duration mismatch');
  if (name.startsWith('demo-mix-')) check(Math.abs(lufs + 16) <= 1, 'Mix outside loudness tolerance');
  return { sha256, samples: length, lufs, dbtp };
}

function build(root, ffmpeg, piper) {
  const { track, clips, cues } = effects();
  for (const [name, values] of Object.entries({
    'music.wav': music(), 'ambience.wav': ambience(total), 'sfx.wav': track, ...clips,
  })) wav(join(root, name), values);
  for (const cue of cues.filter(item => item.file))
    cue.measured_peak_sample = cue.start_sample + cuePeak(samples(decode(ffmpeg, join(root, cue.file))));
  save(root, 'timeline.json', { fps, sample_rate: rate, samples_per_frame: frame,
    ...span(0, 450), phases: phases.map((id, i) => ({ id, ...span(i * 90, (i + 1) * 90) })), cues });
  const narration = {};
  for (const locale of Object.keys(lines)) {
    const { selected, attempts } = synthesize(root, ffmpeg, piper, locale);
    const voice = new Float64Array(total);
    if (selected) voice.set(selected.voice, speechStart);
    wav(join(root, `voice-${locale}.wav`), voice);
    save(root, `mouth-${locale}.json`, selected
      ? { method: 'approximate-rms-mouth-opening', source: selected.name,
        cues: mouthPoses(samples(decode(ffmpeg, join(root, selected.name)))) }
      : { method: 'pending-voice', cues: [] });
    mix(root, ffmpeg, locale);
    narration[locale] = { text: lines[locale], ...span(180, 270), attempts,
      status: selected ? 'synthesized-review-pending' : 'pending-local-synthesis',
      selected: selected?.name ?? null };
  }
  const assets = Object.fromEntries(readdirSync(root).map(name => [name, inspect(ffmpeg, root, name)]));
  save(root, 'manifest.json', { batch: 'AUDIO-BATCH-006',
    status: Object.values(narration).every(item => item.selected) ? 'audio-demo' : 'demo-with-pending-narration',
    independent_qa: 'pending', picture_sync: 'unvalidated', fps, sample_rate: rate, ...span(0, 450),
    credits: 'Original Video Craft composition and synthesized Foley. Rights reserved by the project.',
    narration, assets });
}

export function verify(root, ffmpeg) {
  check(realpathSync(root) === root, 'Redirected demo directory');
  const read = name => JSON.parse(safeRead(join(root, name)).toString('utf8'));
  const manifest = read('manifest.json');
  const same = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), message);
  check(manifest.batch === 'AUDIO-BATCH-006' && manifest.independent_qa === 'pending'
    && manifest.picture_sync === 'unvalidated' && manifest.fps === fps && manifest.sample_rate === rate,
  'Invalid manifest');
  for (const [key, value] of Object.entries(span(0, 450))) check(manifest[key] === value, 'Invalid manifest range');
  const { clips, cues } = effects();
  const reconstructed = Buffer.alloc(total * 4);
  for (const cue of cues.filter(item => item.file)) {
    const data = safeRead(join(root, cue.file)).subarray(44);
    check(data.length === clips[cue.file].length * 4, 'Invalid Foley clip length');
    data.copy(reconstructed, cue.start_sample * 4);
    cue.measured_peak_sample = cue.start_sample + cuePeak(samples(decode(ffmpeg, join(root, cue.file))));
    check(Math.abs(cue.measured_peak_sample - cue.planned_peak_sample) <= frame, 'Foley peak offset');
  }
  check(reconstructed.equals(safeRead(join(root, 'sfx.wav')).subarray(44)), 'Foley placement mismatch');
  same(read('timeline.json'), { fps, sample_rate: rate, samples_per_frame: frame, ...span(0, 450),
    phases: phases.map((id, i) => ({ id, ...span(i * 90, (i + 1) * 90) })), cues }, 'Invalid timeline');
  const expected = ['timeline.json', 'music.wav', 'sfx.wav', 'ambience.wav', ...Object.keys(clips)];
  same(Object.keys(manifest.narration), Object.keys(lines), 'Invalid locales');
  for (const locale of Object.keys(lines)) {
    expected.push(`mouth-${locale}.json`, `voice-${locale}.wav`, `music-${locale}-ducked.wav`, `demo-mix-${locale}.wav`);
    const item = manifest.narration[locale];
    check(item.text === lines[locale] && Object.entries(span(180, 270)).every(([key, value]) => item[key] === value),
      'Invalid speech cue');
    const planned = candidates[locale].flatMap(candidate => Object.entries(profiles).map(
      ([profile, lengthScale]) => ({ candidate, profile, length_scale: lengthScale })));
    check(Array.isArray(item.attempts) && item.attempts.length === planned.length, 'Invalid voice attempt list');
    const offered = [];
    for (const [index, attempt] of item.attempts.entries()) {
      const { candidate, profile } = planned[index];
      check(Object.entries(planned[index]).every(([key, value]) => attempt[key] === value),
        'Invalid voice attempt configuration');
      if (attempt.status === 'synthesized') {
        check(attempt.file === `take-${locale}-${candidate}-${profile}.wav`
          && Number.isInteger(attempt.samples) && attempt.samples >= rate / 2
          && attempt.samples <= speechEnd - speechStart
          && manifest.assets[attempt.file]?.samples === attempt.samples, 'Invalid voice take');
        offered.push(attempt.file);
      } else {
        check(attempt.file === undefined && ['piper-not-supplied', 'local-tool-failed',
          'unusable-or-outside-window', 'clipped'].includes(attempt.status), 'Invalid voice attempt status');
      }
    }
    check(item.selected === (offered[0] ?? null), 'Invalid take selection');
    expected.push(...offered);
    const voice = Buffer.alloc(total * 4);
    let mouth = { method: 'pending-voice', cues: [] };
    if (item.selected) {
      const take = safeRead(join(root, item.selected)).subarray(44);
      check(take.length <= (speechEnd - speechStart) * 4, 'Selected take overruns speech');
      take.copy(voice, speechStart * 4);
      mouth = { method: 'approximate-rms-mouth-opening', source: item.selected,
        cues: mouthPoses(samples(decode(ffmpeg, join(root, item.selected)))) };
    }
    check(voice.equals(safeRead(join(root, `voice-${locale}.wav`)).subarray(44)), 'Invalid voice placement');
    check(item.status === (item.selected ? 'synthesized-review-pending' : 'pending-local-synthesis'), 'Invalid narration status');
    same(read(`mouth-${locale}.json`), mouth, 'Invalid mouth cues');
  }
  check(manifest.status === (Object.values(manifest.narration).every(item => item.selected)
    ? 'audio-demo' : 'demo-with-pending-narration'), 'Invalid demo status');
  same(Object.keys(manifest.assets).sort(), expected.sort(), 'Invalid asset manifest');
  same(readdirSync(root).sort(), [...expected, 'manifest.json'].sort(), 'Unexpected demo files');
  for (const name of expected) {
    const measured = inspect(ffmpeg, root, name);
    same(manifest.assets[name], measured, `Asset integrity mismatch: ${name}`);
    if (name.endsWith('.wav') && !name.startsWith('take-'))
      check(measured.samples === (clips[name]?.length ?? total), `Invalid stem length: ${name} (${measured.samples})`);
  }
  return manifest;
}

function main([command, name, ffmpeg, piper]) {
  check(['build', 'verify'].includes(command) && /^[a-z][a-z0-9-]{0,63}$/.test(name ?? '') && ffmpeg,
    'Usage: audio-batch-006.mjs build|verify NAME FFMPEG [PIPER]');
  check(realpathSync(tools) === tools, 'Redirected tools directory');
  mkdirSync(cache, { recursive: true });
  check(realpathSync(cache) === cache, 'Redirected batch cache');
  const target = join(cache, name);
  if (command === 'verify') return verify(target, ffmpeg);
  check(!existsSync(target), 'Output must be a new directory');
  const scratch = mkdtempSync(join(cache, '.build-'));
  try {
    build(scratch, ffmpeg, piper);
    const manifest = verify(scratch, ffmpeg);
    renameSync(scratch, target);
    return manifest;
  } finally {
    if (existsSync(scratch) && realpathSync(scratch) === scratch) rmSync(scratch, { recursive: true });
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
