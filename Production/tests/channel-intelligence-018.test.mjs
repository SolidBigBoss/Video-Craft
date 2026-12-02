import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import test from 'node:test';
import {readJson} from '../contracts/scene-timeline.mjs';

const require = createRequire(import.meta.url);
const ajvRoot = process.env.VC_SCENE_AJV_ROOT;
const Ajv = require(ajvRoot ? join(ajvRoot, 'dist/2020.js') : 'ajv/dist/2020');
const schema = readJson(new URL('../contracts/channel-intelligence-v1.schema.json', import.meta.url));
const fixture = readJson(new URL('../contracts/fixtures/channel-intelligence.synthetic.json', import.meta.url));
const validate = new Ajv({strict: true, ownProperties: true}).compile(schema);

test('accepts the synthetic niche report with consistent metrics and evidence', () => {
  assert.ok(validate(fixture), JSON.stringify(validate.errors));
  assert.equal(fixture.kind, 'synthetic');
  const urls = new Set();
  for (const channel of fixture.channels) {
    const [min, max] = channel.recent.map(video => video.views).sort((a, b) => a - b);
    const median = (min + max) / 2;
    assert.equal(channel.recent_summary.median_views, median);
    assert.equal(channel.recent_summary.min_views, min);
    assert.equal(channel.recent_summary.max_views, max);
    for (const video of [...channel.recent, ...channel.highlights]) {
      const age = (Date.parse(video.observed_on) - Date.parse(video.published_on)) / 86_400_000;
      assert.ok(age >= 0);
      assert.equal(new URL(video.url).hostname, 'fixture.invalid');
      assert.equal(video.views_per_day, video.views / Math.max(1, age));
      assert.equal(video.views_vs_recent_median, video.views / median);
      urls.add(video.url);
    }
  }
  for (const item of [...fixture.observations, ...fixture.hypotheses]) {
    assert.ok(item.evidence_urls.every(url => urls.has(url)));
  }
});

for (const [name, corrupt, keyword] of [
  ['too few channels', report => report.channels.pop(), 'minItems'],
  ['too many channels', report => report.channels.push(...report.channels), 'maxItems'],
  ['missing recent sample', report => { report.channels[0].recent = []; }, 'minItems'],
  ['missing highlights', report => { report.channels[0].highlights = []; }, 'minItems'],
  ['missing observation date', report => { delete report.channels[0].recent[0].observed_on; }, 'required'],
  ['negative views', report => { report.channels[0].recent[0].views = -1; }, 'minimum'],
  ['missing experiment control', report => { delete report.hypotheses[0].experiment.baseline; }, 'required'],
]) {
  test(`rejects ${name}`, () => {
    const report = structuredClone(fixture);
    corrupt(report);
    assert.equal(validate(report), false);
    assert.equal(validate.errors[0].keyword, keyword);
  });
}
