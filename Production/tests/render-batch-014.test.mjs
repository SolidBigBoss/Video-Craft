import assert from 'node:assert/strict';
import {test} from 'node:test';
import {voiceGrid} from '../engines/adapters/render-batch-014.mjs';

const takes = () => ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button']
  .map((id, i) => ({id, samples: i % 2 ? 1601 : 1600}));

test('beat grid preserves sample boundaries and adds a longer button hold', () => {
  const grid = voiceGrid(takes());
  assert.deepEqual(grid.map(({start, spokenEnd, end}) => [start, spokenEnd, end]),
    [[0, 1, 13], [13, 15, 27], [27, 28, 40], [40, 42, 54], [54, 55, 67], [67, 69, 87]]);
  assert.deepEqual(grid.map(take => take.offset_samples), [0, 20800, 43200, 64000, 86400, 107200]);
  assert.deepEqual(grid.map(take => take.padding_samples), [19200, 20799, 19200, 20799, 19200, 30399]);
});

test('beat grid rejects wrong order, missing takes and invalid sample counts', () => {
  assert.throws(() => voiceGrid(takes().reverse()), /Invalid voice beat/);
  assert.throws(() => voiceGrid(takes().slice(1)), /six voice beats/);
  for (const samples of [0, -1, 1.5, Infinity, '1600', 55 * 48000 + 1]) {
    const input = takes();
    input[0].samples = samples;
    assert.throws(() => voiceGrid(input), /sample count/);
  }
});
