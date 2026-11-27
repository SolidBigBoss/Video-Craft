// Local audio-only build. Run from the root of the audio worktree.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const [mode, output = 'tools/audio-batch-004/pilot', ffmpeg, piper, variant = 'faber'] = process.argv.slice(2);
const rate = 48000;
const pcm = ['-ar', String(rate), '-ac', '2', '-c:a', 'pcm_s16le'];
const root = resolve(output);
const cache = resolve('tools/audio-batch-004');
const scriptPath = variant === 'faber-narrative' ? 'Production/localization/pilot-004-expanded.json' : 'Production/localization/pilot-004.json';
const script = JSON.parse(readFileSync(scriptPath));
const originalVoice = JSON.parse(readFileSync('Production/localization/example-voices.json'))['pt-BR'];
const maleVoices = JSON.parse(readFileSync('Production/localization/pilot-004-male-voices.json'));
if (!['faber','faber-flow','faber-narrative', ...Object.keys(maleVoices)].includes(variant)) throw new Error('Unknown voice variant');
const locale = variant.startsWith('faber') ? 'pt-BR' : 'en-US';
const voice = locale === 'pt-BR' ? originalVoice : maleVoices[variant];
const voiceDirectory = locale === 'pt-BR' ? 'tools/audio-batch-002' : 'tools/audio-batch-004/male-voices/' + variant;
const trialsConfig = variant === 'faber' ? [[1.03,.42],[.96,.32],[.87,.16],[.81,.12]]
  : [[1.25,.42],[1.18,.40],[1.12,.38],[1.06,.36],[1.0,.32],[.94,.28],[.88,.20],[.81,.12]];
const faberCredit = 'Faber recordings (CC0), fine-tuned by OHF Voice from Hi-Fi Multi-Speaker English TTS, reader 92 Cori Samuel (CC BY 4.0). Synthetic narration edited and mixed for Video Craft. https://www.openslr.org/109/ https://creativecommons.org/licenses/by/4.0/';
const credit = locale === 'pt-BR' ? faberCredit : voice.credit;
const cue = { id: 'emu-call-01', fps: 30, onset_frame: 15, peak_frame: 23, end_frame_exclusive: 33 };

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function run(exe, args, input) {
  const result = spawnSync(exe, args, { input, timeout: 120000, maxBuffer: 32 * 1024 * 1024,
    windowsHide: true, env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' } });
  check(result.status === 0, `${exe} exited ${result.status ?? result.error?.code}: ${result.stderr?.toString().trim().slice(-600) ?? ''}`);
  return result;
}

function ff(...args) {
  return run(ffmpeg, ['-hide_banner', '-nostdin', '-n', '-xerror', ...args]);
}

const hash = data => createHash('sha256').update(data).digest('hex');
const save = (name, data) => writeFileSync(join(root, name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const load = name => JSON.parse(readFileSync(join(root, name)));

function raw(path, channels = 2) {
  return ff('-loglevel', 'error', '-i', path, '-ar', String(rate), '-ac', String(channels),
    '-f', 's16le', '-').stdout;
}

function assetPcm(name, channels = 2) {
  const path = join(root, name);
  const header = readFileSync(path).subarray(0, 36);
  check(header.length === 36 && header.toString('ascii', 0, 4) === 'RIFF' &&
    header.toString('ascii', 8, 16) === 'WAVEfmt ' && header.readUInt16LE(20) === 1 &&
    header.readUInt16LE(22) === channels && header.readUInt32LE(24) === rate &&
    header.readUInt16LE(34) === 16, `Unexpected WAV format in ${name}`);
  return raw(path, channels);
}

function wave(path, data, channels = 2) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(data.length + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([header, data]), { flag: 'wx' });
}

function levels(path) {
  const log = ff('-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-').stderr.toString();
  const stats = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1));
  const result = { lufs: Number(stats.input_i), dbtp: Number(stats.input_tp) };
  check(Object.values(result).every(Number.isFinite), `Invalid loudness for ${path}`);
  return result;
}

function callSound(frequency, texture) {
  const count = rate * (cue.end_frame_exclusive - cue.onset_frame) / cue.fps;
  const peak = rate * (cue.peak_frame - cue.onset_frame) / cue.fps;
  const buffer = Buffer.alloc(count * 2);
  let noise = 0;
  let state = 1932;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const phase = 2 * Math.PI * (frequency * t - 11 * t * t);
    const distance = i < peak ? (peak - i) / peak : (i - peak) / (count - peak);
    const envelope = Math.cos(distance * Math.PI / 2) ** 2;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    noise = 0.86 * noise + 0.14 * (state / 2 ** 31 - 1);
    const sample = Math.sin(phase) + 0.28 * Math.sin(2 * phase) + texture * noise;
    buffer.writeInt16LE(Math.round(3900 * envelope * sample), i * 2);
  }
  return buffer;
}

function callTiming(buffer) {
  const samples = buffer.length / 2;
  const step = rate / 100; // 10 ms RMS blocks for the acoustic peak.
  let peakPower = -1;
  let peak = 0;
  let first = -1;
  let end = 0;
  for (let i = 0; i < samples; i += step) {
    let power = 0;
    for (let j = i; j < Math.min(i + step, samples); j++) {
      const sample = buffer.readInt16LE(j * 2);
      if (sample !== 0) {
        if (first === -1) first = j;
        end = j + 1;
      }
      power += sample ** 2;
    }
    if (power > peakPower) {
      peakPower = power;
      peak = i + step / 2;
    }
  }
  const offset = cue.onset_frame / cue.fps;
  return { onset_s: offset + first / rate, peak_s: offset + peak / rate, end_s: offset + end / rate };
}

function makeEffects() {
  const boom = callSound(76, 0.3);
  const grunt = callSound(93, 0.95);
  wave(join(root, 'emu-call-01.wav'), boom, 1);
  wave(join(root, 'emu-call-01-grunt.wav'), grunt, 1);
  save('cue.json', { ...cue, selected: 'emu-call-01.wav', measured: callTiming(boom),
    alternative: { asset: 'emu-call-01-grunt.wav', measured: callTiming(grunt) },
    credit: 'Video Craft. Original synthesized Foley inspired by emu booming and grunting.' });
  wave(join(root, 'me.wav'), effectsPcm());
  trimOpening('me.wav', 'me-opening.wav');
}

function effectsPcm() {
  const sources = [
    'anoisesrc=color=pink:amplitude=0.10:r=48000:d=42:seed=1932',
    'anoisesrc=color=white:amplitude=0.17:r=48000:d=0.63:seed=145',
    'anoisesrc=color=brown:amplitude=0.32:r=48000:d=0.22:seed=212',
  ];
  return ff('-loglevel', 'error', '-i', join(root, 'emu-call-01.wav'),
    ...sources.flatMap(source => ['-f', 'lavfi', '-i', source]),
    '-filter_complex', '[0:a]adelay=500[call];' +
    '[1:a]highpass=f=105,lowpass=f=740,afade=d=0.35,afade=t=out:st=40:d=2[wind];' +
    '[2:a]bandpass=f=1950:width_type=h:w=1800,afade=d=0.07,afade=t=out:st=0.15:d=0.48,adelay=1450[wheat];' +
    '[3:a]highpass=f=42,lowpass=f=240,afade=d=0.01,afade=t=out:st=0.045:d=0.175,' +
    'asplit=2[a][b];[a]adelay=2120[s1];[b]volume=0.65,adelay=2540[s2];' +
    '[wind][wheat][s1][s2][call]amix=inputs=5:duration=first:normalize=0',
    ...pcm, '-f', 's16le', '-').stdout;
}

function trimOpening(source, target) {
  ff('-loglevel', 'error', '-i', join(root, source), '-t', '6', ...pcm, join(root, target));
}

function activity(buffer) {
  // 10 ms RMS gate, stereo PCM. Quiet consonants can fall below the gate.
  const bytes = rate / 100 * 4;
  const threshold = 32768 * 10 ** (-42 / 20);
  let start = null;
  let end = 0;
  let active = 0;
  for (let i = 0; i < buffer.length; i += bytes) {
    const limit = Math.min(i + bytes, buffer.length);
    let power = 0;
    for (let j = i; j < limit; j += 2) power += buffer.readInt16LE(j) ** 2;
    if (power > threshold ** 2 * (limit - i) / 2) {
      start ??= i / 4;
      end = limit / 4;
      active += (limit - i) / 4;
    }
  }
  return { start, end, active };
}

function timestamp(frame, vtt) {
  const ms = Math.round(frame / 48);
  const time = new Date(ms).toISOString().slice(11, 23);
  return vtt ? time : time.replace('.', ',');
}

function captions(cues, vtt) {
  return (vtt ? 'WEBVTT\n\n' : '') + cues.map(({ start, end, text }, index) =>
    (vtt ? '' : `${index + 1}\n`) + `${timestamp(start, vtt)} --> ${timestamp(end, vtt)}\n${text}\n`).join('\n');
}

function voiceBuild() {
  const model = resolve(voiceDirectory, voice.model);
  const config = resolve(voiceDirectory, voice.config);
  check(hash(readFileSync(model)) === voice.model_sha256 &&
    hash(readFileSync(config)) === voice.config_sha256, 'Voice model/config hash mismatch');
  const folder = join(root, locale);
  mkdirSync(folder);
  const track = Buffer.alloc(42 * rate * 4);
  const cues = [];
  const trials = [];
  const scratch = join(dirname(root), `${process.pid}-piper`);
  mkdirSync(scratch);
  for (const [scene, phrases] of script[locale].entries()) {
    let cursor = script.windows_ms[scene] * 48;
    const sceneEnd = script.windows_ms[scene + 1] * 48;
    for (const [index, text] of phrases.entries()) {
      const deadline = (scene === 2 && index === 0) ? script.clarification_deadline_ms * 48 : sceneEnd;
      const remaining = phrases.slice(index);
      const weight = value => value.split(/\s+/).length;
      const room = Math.floor((deadline - cursor - (40 + 100 * (remaining.length - 1)) * 48)
        * weight(text) / remaining.reduce((total, phrase) => total + weight(phrase), 0));
      // The clarification has its own deadline; the follow-up can use the rest of the scene.
      const available = scene === 2 && index === 0 ? deadline - cursor : room;
      let accepted = false;
      for (const [length, noise] of trialsConfig) {
        const clip = join(scratch, `${scene}-${index}-${length}.wav`);
        run(piper, ['--model', model, '--config', config, '--output-file', clip,
          '--length-scale', String(length), '--noise-scale', String(noise),
          '--noise-w-scale', '0.25', '--sentence-silence', '0.12', '--volume', '0.67'],
        Buffer.from(text.replace('1932', locale === 'pt-BR' ? 'mil novecentos e trinta e dois' : 'nineteen thirty-two') + '\n'));
        const data = raw(clip);
        const { start, end, active } = activity(data);
        check(start !== null, 'Piper returned silence');
        const from = Math.max(0, start - 20 * 48);
        const to = Math.min(data.length / 4, end + 25 * 48);
        trials.push({ scene, index, length, noise, active_s: active / rate, clip_s: (to - from) / rate });
        if (to - from > available) continue;
        data.copy(track, cursor * 4, from * 4, to * 4);
        cues.push({ start: cursor + start - from, end: cursor + end - from, text });
        cursor += to - from + 100 * 48;
        accepted = true;
        break;
      }
      check(accepted, `Piper phrase exceeds scene ${scene + 1}, phrase ${index + 1}`);
    }
  }
  wave(join(folder, 'voice.wav'), track);
  for (const kind of ['srt', 'vtt']) writeFileSync(join(folder, `captions.${kind}`), captions(cues, kind === 'vtt'), { flag: 'wx' });
  const summed = join(scratch, 'float-mix.wav');
  ff('-loglevel', 'error', '-i', join(folder, 'voice.wav'), '-i', join(root, 'me.wav'),
    '-filter_complex', '[0:a]asplit=2[v][key];[1:a]equalizer=f=2000:t=o:w=2:g=-4,volume=0.42[m];' +
    '[m][key]sidechaincompress=threshold=0.035:ratio=4:attack=15:release=250[d];[v][d]amix=inputs=2:normalize=0',
    '-c:a', 'pcm_f32le', summed);
  const { lufs } = levels(summed);
  ff('-loglevel', 'error', '-i', summed, '-af',
    `volume=${-16 - lufs}dB,aresample=192000,alimiter=limit=0.85:level=0:latency=1`,
    ...pcm, join(folder, 'mix.wav'));
  trimOpening(locale + '/mix.wav', locale + '/mix-opening.wav');
  const activeFrames = activity(track).active;
  return { voice: { ...voice, credit }, cues, trials, active_s: activeFrames / rate,
    coverage: activeFrames / (42 * rate) };
}

function files(dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    check(realpathSync(path) === path, 'Symlink or noncanonical asset path');
    if (entry.isDirectory()) return files(path);
    check(entry.isFile(), 'Unexpected asset type');
    return [relative(root, path).split(sep).join('/')];
  }).sort();
}

function assets() {
  return Object.fromEntries(files().filter(name => !['manifest.json', 'handoff.json'].includes(name))
    .map(name => [name, hash(readFileSync(join(root, name)))]));
}

function inspect() {
  const metadata = load('cue.json');
  const isolated = assetPcm('emu-call-01.wav', 1);
  const alternate = assetPcm('emu-call-01-grunt.wav', 1);
  const timing = callTiming(isolated);
  check(isolated.equals(callSound(76, 0.3)) && alternate.equals(callSound(93, 0.95)), 'Foley PCM mismatch');
  check(Object.entries(cue).every(([key, value]) => metadata[key] === value) &&
    JSON.stringify(timing) === JSON.stringify(metadata.measured) &&
    JSON.stringify(callTiming(alternate)) === JSON.stringify(metadata.alternative.measured), 'Cue metadata mismatch');
  check(Math.abs(timing.onset_s - 0.5) <= 0.015 && Math.abs(timing.peak_s - 23 / 30) <= 0.02 &&
    Math.abs(timing.end_s - 1.1) <= 0.015, 'Foley timing outside tolerance');
  const me = assetPcm('me.wav');
  const opening = assetPcm('me-opening.wav');
  check(me.length === 42 * rate * 4 && opening.length === 6 * rate * 4 &&
    opening.equals(me.subarray(0, opening.length)), 'M&E timeline mismatch');
  check(me.equals(effectsPcm()), 'M&E differs from its cue and ambience recipe');
  const meLevels = levels(join(root, 'me.wav'));
  check(meLevels.dbtp <= -1, 'M&E true peak exceeds ceiling');
  return { cue: timing, me: meLevels };
}

function verify() {
  const currentAssets = assets();
  const report = load('manifest.json');
  check(report.status === 'draft' && report.master === 'pending' && report.independent_qa === 'pending',
    'Incorrect review status');
  check(report.script_sha256 === hash(readFileSync(scriptPath)), 'Script changed');
  const expected = { manifest_sha256: hash(readFileSync(join(root, 'manifest.json'))), assets: currentAssets };
  check(JSON.stringify(load('handoff.json')) === JSON.stringify(expected), 'Handoff or asset hash mismatch');
  check(JSON.stringify(report.measurements) === JSON.stringify(inspect()), 'Measurement mismatch');
  if (report.locales[locale].status === 'draft') {
    const { cues, active_s } = report.locales[locale];
    const narration = assetPcm(locale + '/voice.wav');
    const mix = assetPcm(locale + '/mix.wav');
    const opening = assetPcm(locale + '/mix-opening.wav');
    check(narration.length === 42 * rate * 4 && mix.length === narration.length &&
      opening.length === 6 * rate * 4 && opening.equals(mix.subarray(0, opening.length)), 'Voice/mix timeline mismatch');
    check(activity(narration).active / rate === active_s, 'Voice activity mismatch');
    let previousEnd = 0;
    let index = 0;
    for (const [scene, phrases] of script[locale].entries()) {
      for (const [phrase, text] of phrases.entries()) {
        const deadline = scene === 2 && phrase === 0 ? script.clarification_deadline_ms : script.windows_ms[scene + 1];
        const cue = cues[index++];
        check(cue?.text === text && cue.start >= Math.max(previousEnd, script.windows_ms[scene] * 48) &&
          cue.end > cue.start && cue.end <= deadline * 48, 'Caption outside its narration window');
        previousEnd = cue.end;
      }
    }
    check(cues.length === index, 'Unexpected extra caption');
    const { lufs, dbtp } = levels(join(root, locale + '/mix.wav'));
    check(Math.abs(lufs + 16) <= 1 && dbtp <= -1, 'Mix loudness outside tolerance');
    for (const kind of ['srt', 'vtt']) {
      check(readFileSync(join(root, locale + '/captions.' + kind), 'utf8') === captions(cues, kind === 'vtt'),
        'Captions differ from the measured cues');
    }
  }
  return report.measurements;
}

try {
  check(ffmpeg && ['build', 'verify', 'baseline'].includes(mode),
    'Usage: node Production/localization/pilot-004.mjs build|verify|baseline OUTPUT FFMPEG [PIPER]');
  check(dirname(root) === cache, 'Output must be a direct child of tools/audio-batch-004');
  if (mode === 'baseline') {
    const count = activity(raw(resolve('tools/audio-batch-003/pilot/pt-BR/voice.wav'))).active;
    console.log(JSON.stringify({ active_s: count / rate, coverage: count / (42 * rate) }));
  } else if (mode === 'build') {
    mkdirSync(cache, { recursive: true });
    check(realpathSync(cache) === cache, 'Cache is redirected');
    if (piper) run(piper, ['--help']);
    mkdirSync(root);
    makeEffects();
    const locales = {
      'pt-BR': { status: 'pending', reason: 'Voice not generated in this package' },
      'en-US': { status: 'pending', reason: 'Voice not generated in this package' },
      'es-419': { status: 'pending', reason: 'Voice provenance unresolved' },
    };
    if (piper) locales[locale] = { ...voiceBuild(), status: 'draft' };
    save('manifest.json', { batch: 'AUDIO-BATCH-004', status: 'draft', master: 'pending',
      independent_qa: 'pending', duration_s: 42, script_sha256: hash(readFileSync(scriptPath)),
      locales, measurements: inspect() });
    save('handoff.json', { manifest_sha256: hash(readFileSync(join(root, 'manifest.json'))), assets: assets() });
    console.log(JSON.stringify(verify()));
  } else {
    check(realpathSync(root) === root, 'Package is redirected');
    console.log(JSON.stringify(verify()));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
