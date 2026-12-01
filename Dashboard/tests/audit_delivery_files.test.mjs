import assert from 'node:assert/strict';
import {linkSync, mkdtempSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {deliveryFile, optionalDelivery} from './audit_delivery_files.mjs';

test('audit distinguishes missing deliveries from unsafe paths and corrupt files', t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'delivery-audit-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const file = join(root, 'master.mp4');
  assert.equal(optionalDelivery(root, 'master.mp4'), null);
  assert.equal(optionalDelivery(join(root, 'missing'), 'master.mp4'), null);
  assert.throws(() => optionalDelivery(root, '../master.mp4'), /Invalid relative asset path/);
  writeFileSync(file, '');
  assert.throws(() => deliveryFile(root, 'master.mp4'), /nonempty/);
  writeFileSync(file, 'fixture');
  const hash = 'f16d05ec6b29248d2c61adb1e9263f78e4f7bace1b955014a2d17872cfe4064d';
  assert.equal(deliveryFile(root, 'master.mp4', hash), file);
  assert.throws(() => optionalDelivery(root, 'master.mp4', '0'.repeat(64)), /SHA-256 mismatch/);
  linkSync(file, join(root, 'alias.mp4'));
  assert.throws(() => deliveryFile(root, 'master.mp4'), /unredirected/);
});
