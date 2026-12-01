import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {prepareEpisode} from '../engines/episode-batch-014.mjs';

const studio = process.env.VC_EPISODE_014_STUDIO;
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const skip = studio && ffmpeg ? false : 'Set VC_EPISODE_014_STUDIO and VIDEO_CRAFT_AUDIO_FFMPEG';
const audio = studio && join(studio, 'Video Craft Audio', 'outputs');
const art = studio && join(studio, 'Video Craft Art', 'tools', 'art-batch-013', 'history-candidate');
const voice = audio && join(audio, 'episode-batch-014-voices');
const setup = audio && join(audio, 'audio-batch-012-narration');

function decode(path, format) {
  const args = format === 'pcm' ? ['-f', 's16le', '-'] : ['-f', 'null', '-'];
  const run = spawnSync(ffmpeg, ['-v', 'error', '-xerror', '-i', path, ...args],
    {windowsHide: true, maxBuffer: 16 * 1024 * 1024});
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr.toString());
  return run.stdout;
}

for (const [locale, frames] of [['pt-BR', 1092], ['en-US', 1158]]) {
  test('frozen episode assets, decoded sample contract and editorial captions ' + locale, {skip}, t => {
    const work = mkdtempSync(join(tmpdir(), 'episode-014-'));
    t.after(() => rmSync(work, {recursive: true, force: true}));
    const output = join(work, locale);
    const options = {art, voice, setup, output, locale};
    const timeline = prepareEpisode(options);
    assert.equal(timeline.duration_frames, frames);
    assert.equal(timeline.status, 'draft');
    assert.equal(timeline.scenes.length, 6);
    const shots = timeline.scenes.flatMap(scene => scene.shots);
    assert.equal(shots.length, 15);
    const storyboard = readJson(join(output, 'storyboard.json'));
    assert.deepEqual(storyboard.placeholder_assets, []);
    const images = timeline.assets.filter(asset => asset.type === 'image');
    assert.equal(images.length, 16);
    assert.equal(new Set(shots.flatMap(shot => shot.layers.map(layer => layer.asset))).size, 17);
    for (const {path} of images) decode(join(output, path));

    const handoff = readJson(join(output, 'handoff.json'));
    const pcm = decode(join(output, 'assets', 'narration.wav'), 'pcm');
    assert.equal(pcm.length, frames * 3200);
    const takes = readJson(join(voice, 'manifest.json')).locales[locale].takes;
    for (const [i, beat] of handoff.beats.entries()) {
      const take = takes[i];
      const span = (Math.ceil(take.samples / 1600) + (beat.id === 'button' ? 18 : 12)) * 1600;
      const original = decode(join(voice, take.path), 'pcm');
      assert.equal(beat.end_sample_exclusive - beat.start_sample, span);
      assert.equal(timeline.scenes[i].interval.end * 1600, beat.end_sample_exclusive);
      assert.deepEqual(pcm.subarray(beat.start_sample * 2, beat.voice_end_sample_exclusive * 2), original);
      assert.ok(pcm.subarray(beat.voice_end_sample_exclusive * 2, beat.end_sample_exclusive * 2)
        .every(byte => byte === 0));
      const labels = timeline.captions.filter(cue => cue.asset.startsWith('caption-' + beat.id + '-'))
        .map(cue => readFileSync(join(output, 'assets', cue.asset + '.txt'), 'utf8'));
      assert.ok(labels.flatMap(label => label.split('\n')).every(line => [...line].length <= 28));
      assert.equal(labels.join(' ').replaceAll('\n', ' '), take.text);
    }
    const before = sha256(join(output, 'timeline.json'));
    assert.throws(() => prepareEpisode(options), {code: 'EEXIST'});
    assert.equal(sha256(join(output, 'timeline.json')), before);
    writeFileSync(join(work, 'manifest.json'), '{}');
    assert.throws(() => prepareEpisode({...options, voice: work}), /SHA-256 mismatch/);
  });
}

test('mix keeps the local voice grid and rejects wrong locale and traversal',
  {skip: skip || !process.env.VC_EPISODE_014_MIX}, t => {
    const work = mkdtempSync(join(tmpdir(), 'episode-014-mix-'));
    t.after(() => rmSync(work, {recursive: true, force: true}));
    const mix = resolve(process.env.VC_EPISODE_014_MIX, 'pt-BR');
    const options = {art, voice, setup, output: join(work, 'candidate'), locale: 'pt-BR', mix};
    const result = prepareEpisode(options);
    assert.equal(result.version, '1.1.1');
    assert.equal(result.audio[0].asset, 'mix');
    assert.equal(decode(join(options.output, 'assets', 'mix.wav'), 'pcm').length,
      result.duration_frames * 1600 * 4);
    assert.throws(() => prepareEpisode({...options, locale: 'en-US'}), /Mix manifest does not match/);
    const english = prepareEpisode({...options, locale: 'en-US', output: join(work, 'english'),
      mix: resolve(process.env.VC_EPISODE_014_MIX, 'en-US')});
    assert.equal(english.duration_frames, 1158);
    assert.equal(english.audio[0].asset, 'mix');
    const manifest = readJson(join(mix, 'manifest.json'));
    manifest.narration.path = '../narration.wav';
    writeFileSync(join(work, 'manifest.json'), JSON.stringify(manifest));
    assert.throws(() => prepareEpisode({...options, mix: work}), /Invalid relative asset path/);
  });
