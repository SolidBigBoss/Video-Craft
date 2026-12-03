import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { poses } from '../art_batch_012/narrator.mjs';
import { createCharacter } from './factory.mjs';

const config = JSON.parse(await readFile(new URL('./example.json', import.meta.url), 'utf8'));

test('mantém identidade e registro entre poses do mesmo personagem', () => {
  const first = createCharacter(config);
  assert.deepEqual(first, createCharacter(config));
  assert.equal(first.vectors.size, 4);
  assert.notDeepEqual(first.vectors.get('P01').wrist, first.vectors.get('P04').wrist);
  assert.notEqual(first.vectors.get('P01').vector, first.vectors.get('P04').vector);
  for (const { vector, ankles } of first.vectors.values()) {
    assert.match(vector, /#79b9ac/);
    assert.match(vector, /#af86bb/);
    assert.doesNotMatch(vector, /M213 332/);
    assert.equal(ankles.length, 2);
  }
});

test('varia a arte e rejeita valores desconhecidos', () => {
  const base = createCharacter(config).vectors.get('P01').vector;
  for (const [key, value] of Object.entries({ hair: 'sweep', face: 'round', palette: 'plum', shoes: 'ochre' })) {
    assert.notEqual(createCharacter({ ...config, [key]: value }).vectors.get('P01').vector, base);
  }
  for (const bad of [{ id: '../outside' }, { hair: 'constructor' }, { poses: ['P99'] }, { poses: ['P01', 'P01'] }]) {
    assert.throws(() => createCharacter({ ...config, ...bad }), Error);
  }
});

test('preserva olhos e bocas personalizados das poses 012', () => {
  const character = createCharacter({ ...config, poses: poses.map(pose => pose.id) });
  for (const pose of poses) {
    const vector = character.vectors.get(pose.id).vector;
    assert.doesNotMatch(vector, /undefined/);
    for (const drawing of [pose.faceEyes, pose.faceMouth]) {
      if (drawing?.startsWith('<path')) assert.ok(vector.includes(drawing), pose.id);
    }
  }
});
