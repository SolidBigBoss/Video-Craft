import { readFileSync } from 'node:fs';
import { align, rhubarbProvider } from './index.mjs';

const [locale, recognizer, wav, transcript, json, ...extra] = process.argv.slice(2);
if (!json || extra.length) {
  console.error('Usage: node import-rhubarb.mjs LOCALE RECOGNIZER WAV TRANSCRIPT_TXT RHUBARB_JSON');
  process.exitCode = 2;
} else {
  try {
    const readText = path => readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
    const input = { locale, audio: readFileSync(wav), transcript: readText(transcript) };
    const provider = rhubarbProvider(JSON.parse(readText(json)), recognizer);
    console.log(JSON.stringify(align(input, provider), null, 2));
  } catch (error) {
    // Never echo file paths, provider output, or the transcript on failure.
    console.error(error.code ? 'Could not read an input file.' : 'Invalid WAV, locale, transcript or cue document.');
    process.exitCode = 1;
  }
}
