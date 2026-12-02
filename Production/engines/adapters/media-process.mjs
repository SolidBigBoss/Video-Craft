import {spawnSync} from 'node:child_process';
import {assert} from '../../contracts/scene-timeline.mjs';

export function media(exe, args, binary = false) {
  const result = spawnSync(exe, args, {
    encoding: binary ? null : 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  assert(result.status === 0, 'Media process failed: ' + String(result.stderr).slice(-1400));
  return result;
}
