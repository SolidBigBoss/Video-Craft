import {existsSync, realpathSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {renderAuditedComposition} from './motion-render.mjs';

const durations = {'pt-BR': 1092, 'en-US': 1158};

function makeProof(source, timelineHash) {
  assert(source.locale === 'pt-BR', 'Proof requires the PT-BR timeline');
  const ids = ['wheat-gap', 'damaged-wheat', 'field-return'];
  const poses = [
    [{zoom: 1.02, x: -0.25, y: 0}, {zoom: 1.10, x: 0.45, y: 0.10}, ['emu-alert', 'wheat-standing']],
    [{zoom: 1.04, x: 0.35, y: -0.15}, {zoom: 1.11, x: -0.40, y: 0.15}, ['wheat-damage-detail']],
    [{zoom: 1.09, x: -0.35, y: 0.25}, {zoom: 1.02, x: 0.20, y: 0}, []],
  ];
  const captions = [];
  const scenes = ids.map((id, index) => {
    const shot = source.scenes.flatMap(scene => scene.shots).find(row => row.id === id);
    assert(shot, 'Missing proof shot: ' + id);
    const start = index * 120;
    const interval = {start, end: start + 120};
    const retime = frame => start + Math.round(120 * (frame - shot.interval.start) /
      (shot.interval.end - shot.interval.start));
    const overlap = cue => Math.min(cue.interval.end, shot.interval.end) -
      Math.max(cue.interval.start, shot.interval.start);
    const caption = source.captions.reduce((best, cue) =>
      overlap(cue) > (best ? overlap(best) : 0) ? cue : best, null);
    assert(caption, 'Missing representative caption in ' + id);
    captions.push({...caption, interval: {start: start + 12, end: start + 108}});
    return {id: 'proof-' + id, interval, shots: [{...shot, interval,
      layers: shot.layers.map(layer => ({...layer,
        interval: {start: retime(layer.interval.start), end: retime(layer.interval.end)}}))}]};
  });
  const document = {...source, scenes, captions, audio: [], duration_frames: 360, requires: ['image', 'captions']};
  const plan = {version: 1, locale: document.locale, timeline_sha256: timelineHash,
    cues: poses.map(([from, to, parallax_layers], index) => ({shot: ids[index], from, to, parallax_layers}))};
  return {document, plan};
}

export function validateAudioMaster(source, timelineHash, masterHash, receipt) {
  const [mix] = source.audio;
  const asset = source.assets.find(item => item.id === mix?.asset);
  assert(source.audio.length === 1 && mix.source_start === 0 && mix.gain === 1 &&
    mix.interval.start === 0 && mix.interval.end === source.duration_frames && asset?.format === 'wav' &&
    receipt?.mix_wav_sha256 === asset.sha256, 'Audio master receipt differs from timeline mix');
  assert(receipt?.locale === source.locale && receipt.mp4_sha256 === masterHash &&
    receipt.new_timeline_sha256 === timelineHash && receipt.frames === source.duration_frames,
  'Timeline or master differs from bound audio inputs');
}

export function renderControlledEpisode({timeline, output, planPath, master, receipt, options}) {
  assert(planPath && master && receipt, 'Controlled render requires motion and bound audio inputs');
  const timelineHash = sha256(timeline);
  const masterHash = sha256(master);
  validateAudioMaster(readJson(timeline), timelineHash, masterHash, readJson(receipt));
  return renderAuditedComposition({timeline, output, planPath,
    expectedHash: timelineHash, reviewedAudio: {path: master, sha256: masterHash}, legacyAudit: true, options});
}

function main([mode, ffmpeg, ffprobe, font, source, destination, planRoot, masterRoot, ...extra]) {
  assert(destination && !extra.length && ((mode === 'proof' && !planRoot && !masterRoot) ||
    (mode === 'episode' && planRoot && masterRoot)),
  'Usage: render-batch-016.mjs <proof|episode> <ffmpeg> <ffprobe> <font> <source> <destination> [plan-root master-root]');
  const options = {ffmpeg: resolve(ffmpeg), ffprobe: resolve(ffprobe), font: resolve(font)};
  const produce = input => {
    const {output, frames, moving_shots, review} = renderAuditedComposition({...input, legacyAudit: true, options});
    console.log(JSON.stringify({output, frames, moving_shots, review}));
  };
  if (mode === 'proof') {
    produce({timeline: resolve(source), output: resolve(destination, 'motion-proof.mp4'), proof: makeProof});
    return;
  }
  for (const locale of Object.keys(durations)) {
    const relativePlan = locale + '/motion-plan.json';
    if (!existsSync(resolve(planRoot, relativePlan))) {
      console.error('Missing backend motion plan: ' + relativePlan);
      process.exitCode ||= 2;
      continue;
    }
    const name = 'episode-' + locale + '.mp4';
    try {
      const planPath = containedFile(realpathSync(planRoot), relativePlan);
      const timeline = resolve(source, locale + '-mix015-review', 'timeline.json');
      const master = resolve(masterRoot, name);
      const receipt = readJson(join(dirname(master), 'episode-' + locale + '.qa.json'));
      const document = readJson(timeline);
      assert(document.locale === locale && document.duration_frames === durations[locale],
        'Unexpected historical episode format');
      validateAudioMaster(document, sha256(timeline), sha256(master), receipt);
      produce({timeline, output: resolve(destination, name),
        planPath, expectedHash: receipt.new_timeline_sha256,
        reviewedAudio: {path: master, sha256: receipt.mp4_sha256}});
    } catch (error) {
      console.error(locale + ': ' + error.message);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
