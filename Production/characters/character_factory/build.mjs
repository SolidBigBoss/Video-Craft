import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createCharacter, writeCharacter } from './factory.mjs';

const [specPath, output, sharpPath] = process.argv.slice(2);
if (!specPath || !output) {
  throw new Error('Uso: node build.mjs PERFIL.json DIRETORIO_NOVO [CAMINHO_SHARP]');
}
const spec = JSON.parse(await readFile(specPath, 'utf8'));
const sharp = sharpPath && createRequire(import.meta.url)(resolve(sharpPath));
await writeCharacter(createCharacter(spec), output,
  sharp && (input => sharp(input).ensureAlpha().png().toBuffer()));
