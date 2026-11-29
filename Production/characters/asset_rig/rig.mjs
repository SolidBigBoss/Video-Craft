import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const sourcePath = process.env.VC_NARRATOR_REFERENCE || join(repo, 'Production', 'characters', 'references', 'narrator-v1.png');
const officialHash = 'f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16';
const parts = new Set(['head', 'hair', 'eyes', 'nose', 'mouth', 'torso', 'gloves', 'boots', 'arms', 'legs', 'brows', 'composite']);
const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const windowsDevice = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const cell = 128;
const limit = 32;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

function checkId(id) {
  requireThat(typeof id === 'string' && id.length <= 64 && idPattern.test(id) && !windowsDevice.test(id), 'ID inválido');
}

function ffmpeg(args, input) {
  const result = spawnSync(process.env.RIG_FFMPEG || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-xerror', '-threads', '1', ...args,
  ], { input, maxBuffer: 20 * 1024 * 1024, timeout: 30_000, windowsHide: true });
  if (result.error) throw result.error;
  requireThat(result.status === 0, 'FFmpeg falhou ao processar PNG/RGBA');
  return result.stdout;
}

function pngSize(bytes) {
  requireThat(bytes.length >= 33 && bytes.subarray(0, 16).equals(
    Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')), 'PNG inválido');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  requireThat(width > 0 && height > 0 && width <= 2048 && height <= 2048, 'Dimensões PNG fora do limite');
  requireThat(bytes[24] <= 8, 'PNG de mais de 8 bits por canal requer outro fluxo para preservar amostras');
  return { width, height };
}

function decode(bytes, width, height) {
  const size = pngSize(bytes);
  requireThat(size.width === width && size.height === height, 'Dimensões PNG divergentes');
  const pixels = ffmpeg(['-f', 'png_pipe', '-i', 'pipe:0', '-frames:v', '1', '-pix_fmt', 'rgba',
    '-c:v', 'rawvideo', '-threads', '1', '-f', 'rawvideo', 'pipe:1'], bytes);
  requireThat(pixels.length === width * height * 4, 'Tamanho RGBA divergente');
  return pixels;
}

export function encode(pixels, width, height) {
  return ffmpeg(['-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${width}x${height}`,
    '-i', 'pipe:0', '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'], pixels);
}

export function importSource(bytes, fixture = false) {
  const source_sha256 = sha256(bytes);
  if (!fixture) requireThat(source_sha256 === officialHash, 'SHA-256 diverge da prancha oficial');
  const canvas = pngSize(bytes);
  if (!fixture) requireThat(canvas.width === 1536 && canvas.height === 1024, 'Prancha oficial deve medir 1536 × 1024');
  return { source_kind: fixture ? 'synthetic_fixture' : 'official_reference', source_sha256, canvas };
}

function listOfLinks(entries, spriteParts, visemes) {
  requireThat(Array.isArray(entries) && entries.length <= limit, 'Lista de poses ou visemas inválida');
  const ids = new Set();
  return entries.map(entry => {
    const { id, sprites } = entry;
    checkId(id);
    requireThat(!ids.has(id), 'ID de pose ou visema duplicado');
    ids.add(id);
    requireThat(Array.isArray(sprites) && sprites.length > 0 && new Set(sprites).size === sprites.length &&
      sprites.every(sprite => spriteParts.has(sprite) && (!visemes || spriteParts.get(sprite) === 'mouth')),
    'Referência de pose ou visema inválida');
    return { id, sprites };
  });
}

function contour(pixels, width, height) {
  const stats = { visible: 0, translucent: 0, boundary: 0, touches_crop: false };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4 + 3;
      const alpha = pixels[offset];
      if (!alpha) continue;
      const edge = x === 0 || x === width - 1 || y === 0 || y === height - 1;
      stats.visible++;
      if (alpha < 255) stats.translucent++;
      if (edge || [offset - 4, offset + 4, offset - width * 4, offset + width * 4]
        .some(neighbor => pixels[neighbor] === 0)) stats.boundary++;
      stats.touches_crop ||= edge;
    }
  }
  requireThat(stats.visible > 0 && stats.visible < width * height, 'Sprite deve conter figura e transparência');
  return stats;
}

function maskedCrop(source, stride, rect, mask) {
  const [x, y, width, height] = rect;
  const pixels = Buffer.alloc(mask.length);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const offset = (row * width + col) * 4;
      const weight = mask[offset];
      requireThat(mask[offset + 1] === weight && mask[offset + 2] === weight && mask[offset + 3] === 255,
        'Máscara deve ter cinza neutro e alpha opaco');
      const original = ((y + row) * stride + x + col) * 4;
      const alpha = Math.round(source[original + 3] * weight / 255);
      if (alpha) {
        source.copy(pixels, offset, original, original + 3);
        pixels[offset + 3] = alpha;
      }
    }
  }
  return pixels;
}

function contactSheet(sprites) {
  const columns = Math.min(sprites.length, 4);
  const width = cell * columns;
  const height = cell * Math.ceil(sprites.length / columns);
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const shade = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 ? 106 : 47;
      rgba.fill(shade, (y * width + x) * 4, (y * width + x) * 4 + 3);
      rgba[(y * width + x) * 4 + 3] = 255;
    }
  }
  for (const [index, { width: sw, height: sh, pixels }] of sprites.entries()) {
    const scale = Math.min((cell - 16) / sw, (cell - 16) / sh, 4);
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const left = index % columns * cell + Math.floor((cell - w) / 2);
    const top = Math.floor(index / columns) * cell + Math.floor((cell - h) / 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const from = (Math.floor(y * sh / h) * sw + Math.floor(x * sw / w)) * 4;
        const to = ((top + y) * width + left + x) * 4;
        const opacity = pixels[from + 3] / 255;
        for (let channel = 0; channel < 3; channel++) {
          rgba[to + channel] = Math.round(pixels[from + channel] * opacity + rgba[to + channel] * (1 - opacity));
        }
      }
    }
  }
  return { rgba, width, height };
}

export function build(source, selection, readMask, fixture = false) {
  const identity = importSource(source, fixture);
  const { canvas } = identity;
  requireThat(selection.version === 1 && selection.source_sha256 === identity.source_sha256,
    'Seleção incompatível com a fonte');
  requireThat(Array.isArray(selection.sprites) && selection.sprites.length > 0 && selection.sprites.length <= limit,
    'Quantidade de sprites inválida');
  const roles = new Map();
  const files = new Map();
  const sourcePixels = decode(source, canvas.width, canvas.height);
  const previews = [];
  const sprites = selection.sprites.map(spec => {
    const { id, part, view, expression, rect, anchor, mask_sha256 } = spec;
    for (const label of [id, view, expression]) checkId(label);
    requireThat(parts.has(part) && !roles.has(id), 'Parte inválida ou ID de sprite duplicado');
    roles.set(id, part);
    requireThat(Array.isArray(rect) && rect.length === 4 && rect.every(value => Number.isSafeInteger(value) && value >= 0),
      'Crop inválido');
    const [x, y, width, height] = rect;
    requireThat(width > 0 && height > 0 && x + width <= canvas.width && y + height <= canvas.height,
      'Crop fora da prancha');
    requireThat(Array.isArray(anchor) && anchor.length === 2 &&
      anchor.every(value => Number.isFinite(value) && value >= 0 && value <= 1), 'Pivô inválido');
    const mask = readMask(`${id}.png`);
    requireThat(sha256(mask) === mask_sha256, 'SHA-256 da máscara divergente');
    const pixels = maskedCrop(sourcePixels, canvas.width, rect, decode(mask, width, height));
    const alpha = contour(pixels, width, height);
    const path = `sprites/${id}.png`;
    const png = encode(pixels, width, height);
    files.set(path, png);
    previews.push({ pixels, width, height });
    return { id, path, sha256: sha256(png), width, height, anchor, part, view, expression, rect, mask_sha256, alpha };
  });
  const poses = listOfLinks(selection.poses, roles, false);
  const visemes = listOfLinks(selection.visemes, roles, true);
  const sheet = contactSheet(previews);
  const contact = encode(sheet.rgba, sheet.width, sheet.height);
  files.set('contact.png', contact);
  files.set('manifest.json', json({
    version: 1, ...identity, status: fixture ? 'fixture' : 'visual_review_pending',
    sprites, poses, visemes,
    contact_sheet: { path: 'contact.png', sha256: sha256(contact), cell, columns: sheet.width / cell },
  }));
  return files;
}

function plainDirectory(path) {
  const stat = lstatSync(path);
  requireThat(stat.isDirectory() && !stat.isSymbolicLink(), 'Diretório local comum obrigatório');
  return path;
}

function plainFile(path) {
  const stat = lstatSync(path);
  requireThat(stat.isFile() && !stat.isSymbolicLink() && stat.size <= 32 * 1024 * 1024, 'Arquivo local inválido');
  return readFileSync(path);
}

function ensureDirectory(path) {
  try {
    mkdirSync(path);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return plainDirectory(path);
}

export function outputRoot() {
  const tools = ensureDirectory(join(realpathSync(repo), 'tools'));
  return ensureDirectory(join(tools, 'rig-batch-006'));
}

function verify(directory, files) {
  plainDirectory(directory);
  plainDirectory(join(directory, 'sprites'));
  for (const [name, bytes] of files) {
    requireThat(plainFile(join(directory, name)).equals(bytes), `Pacote divergente: ${name}`);
  }
}

function writePackage(root, directory, files) {
  const staging = mkdtempSync(join(root, '.build-'));
  try {
    mkdirSync(join(staging, 'sprites'));
    for (const [name, bytes] of files) writeFileSync(join(staging, name), bytes, { flag: 'wx' });
    verify(staging, files);
    renameSync(staging, directory);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function main(args) {
  const [command, packageId, selectionPath, extra] = args;
  const approving = command === 'approve';
  requireThat((['build', 'verify'].includes(command) && (args.length === 3 || args.length === 4)) ||
    (approving && args.length === 4 && /^[a-f0-9]{64}$/.test(extra)),
  'Uso: node rig.mjs build|verify <pacote> <selection.json> [fonte de fixture] ou approve <pacote> <selection.json> <SHA-256 revisado>');
  checkId(packageId);
  const fixturePath = approving ? undefined : extra;
  const source = plainFile(fixturePath ?? sourcePath);
  const selectionFile = resolve(selectionPath);
  const selection = JSON.parse(plainFile(selectionFile));
  const masks = plainDirectory(join(dirname(selectionFile), 'masks'));
  const files = build(source, selection, name => plainFile(join(masks, name)), Boolean(fixturePath));
  const root = outputRoot();
  const directory = join(root, packageId);
  const manifest_sha256 = sha256(files.get('manifest.json'));
  if (command === 'build') writePackage(root, directory, files);
  else verify(directory, files);
  const approval = json({ version: 1, manifest_sha256, status: 'extraction_visually_approved' });
  const reviewPath = join(directory, 'visual-review.json');
  if (approving) {
    requireThat(extra === manifest_sha256, 'SHA-256 revisado diverge do manifesto');
    writeFileSync(reviewPath, approval, { flag: 'wx' });
  }
  if (command === 'verify') {
    try {
      const receipt = plainFile(reviewPath);
      requireThat(!fixturePath && receipt.equals(approval), 'Recibo de revisão inválido');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  console.log(`${command}: ${directory} | manifest_sha256=${manifest_sha256}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`Rig: ${error.message}`);
    process.exitCode = 1;
  }
}
