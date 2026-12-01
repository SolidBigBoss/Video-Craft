import {lstatSync, realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {assert, sha256} from '../../Production/contracts/scene-timeline.mjs';
import {containedFile} from '../../Production/engines/limited-animation/contract.mjs';

export function deliveryFile(root, relative, expected) {
  assert(resolve(root) === realpathSync(root), 'Redirected delivery root');
  const file = containedFile(root, relative);
  const info = lstatSync(file);
  assert(file === resolve(root, relative) && info.nlink === 1 && info.size > 0,
    'Expected a nonempty, unredirected delivery file');
  if (expected !== undefined) assert(sha256(file) === expected, 'SHA-256 mismatch: ' + relative);
  return file;
}

export function optionalDelivery(root, relative, expected) {
  try {
    return deliveryFile(root, relative, expected);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}
