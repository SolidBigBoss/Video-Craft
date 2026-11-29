import { createHash } from 'node:crypto';

function validate(condition, message) {
  if (!condition) throw new TypeError(message);
}

function wavTimebase(audio) {
  validate(Buffer.isBuffer(audio) && audio.length >= 44
    && audio.toString('ascii', 0, 4) === 'RIFF'
    && audio.readUInt32LE(4) === audio.length - 8
    && audio.toString('ascii', 8, 12) === 'WAVE', 'Expected complete RIFF WAV');
  let format;
  let dataSize;
  let offset = 12;
  while (offset + 8 <= audio.length) {
    const id = audio.toString('ascii', offset, offset + 4);
    const size = audio.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + size % 2;
    validate(offset <= audio.length, 'Truncated WAV chunk');
    if (id === 'fmt ') {
      validate(!format && size >= 16, 'Invalid WAV format chunk');
      format = {
        encoding: audio.readUInt16LE(start),
        channels: audio.readUInt16LE(start + 2),
        rate: audio.readUInt32LE(start + 4),
        byteRate: audio.readUInt32LE(start + 8),
        block: audio.readUInt16LE(start + 12),
        bits: audio.readUInt16LE(start + 14),
      };
    }
    if (id === 'data') {
      validate(dataSize === undefined, 'Duplicate WAV data chunk');
      dataSize = size;
    }
  }
  validate(offset === audio.length && format?.encoding === 1
    && [1, 2].includes(format.channels) && format.bits === 16 && format.rate > 0
    && format.block === format.channels * 2 && format.byteRate === format.rate * format.block
    && dataSize > 0 && dataSize % format.block === 0, 'Expected mono or stereo PCM16 WAV');
  return { unit: 'sample', sampleRate: format.rate, durationSamples: dataSize / format.block };
}

/** The synchronous provider receives audio bytes, transcript, locale and measured timebase. */
export function align({ audio, transcript, locale }, provider) {
  validate(typeof transcript === 'string' && transcript.trim(), 'Transcript required');
  validate(typeof locale === 'string' && Intl.getCanonicalLocales(locale).length === 1, 'Locale required');
  const timebase = wavTimebase(audio);
  const audioSha256 = createHash('sha256').update(audio).digest('hex');
  const { method, limitations, words, phonemes, visemes, captions } =
    provider({ audio, transcript, locale, timebase: { ...timebase } });
  validate(typeof method === 'string' && method.trim() && Array.isArray(limitations)
    && limitations.every(value => typeof value === 'string' && value.trim()), 'Invalid method or limitations');

  function intervals(segments) {
    validate(Array.isArray(segments), 'Expected interval array');
    let previousEnd = 0;
    return Array.from(segments, segment => {
      const { start, end, label, confidence } = segment ?? {};
      validate(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= previousEnd
        && end > start && end <= timebase.durationSamples, 'Nonmonotonic or out-of-bounds interval');
      validate(typeof label === 'string' && label.trim(), 'Missing interval label');
      validate(confidence === null || (Number.isFinite(confidence) && confidence >= 0 && confidence <= 1),
        'Invalid confidence');
      previousEnd = end;
      return { start, end, label, confidence };
    });
  }

  return {
    locale, audioSha256, timebase, method, limitations,
    alignment: { words: intervals(words), phonemes: intervals(phonemes) },
    cues: { visemes: intervals(visemes) },
    captions: captions === null ? null : intervals(captions),
  };
}

export function rhubarbRecognizer(locale) {
  return new Intl.Locale(locale).language === 'en' ? 'pocketSphinx' : 'phonetic';
}

/** Import an existing Rhubarb document. Its metadata path is never used. */
export function rhubarbProvider(document, recognizer) {
  return ({ locale, timebase }) => {
    validate(recognizer === rhubarbRecognizer(locale), 'Recognizer does not match locale');
    const { sampleRate, durationSamples } = timebase;
    const toSamples = seconds => {
      validate(Number.isFinite(seconds) && seconds >= 0, 'Invalid Rhubarb timestamp');
      return Math.round(seconds * sampleRate);
    };
    const reportedEnd = toSamples(document?.metadata?.duration);
    // Rhubarb truncates WAV duration to centiseconds.
    validate(reportedEnd <= durationSamples && durationSamples - reportedEnd <= Math.ceil(sampleRate / 100),
      'Rhubarb duration does not match WAV');
    validate(Array.isArray(document.mouthCues) && document.mouthCues.length, 'Missing mouth cues');
    let boundary = 0;
    const visemes = Array.from(document.mouthCues, cue => {
      const start = toSamples(cue?.start);
      const end = toSamples(cue?.end);
      validate(start === boundary && end > start && end <= reportedEnd, 'Invalid Rhubarb cue coverage');
      validate(typeof cue.value === 'string' && /^[A-HX]$/.test(cue.value), 'Invalid Rhubarb shape');
      boundary = end;
      return { start, end, label: cue.value, confidence: null };
    });
    validate(boundary === reportedEnd, 'Incomplete Rhubarb cue coverage');
    return {
      method: `rhubarb/${recognizer}`,
      limitations: [
        'Viseme identifiers use the Rhubarb mouth inventory.',
        'No word or phoneme boundaries, captions or numeric confidence.',
        'Duration match alone cannot establish the origin of the cue document.',
      ],
      words: [], phonemes: [], visemes, captions: null,
    };
  };
}
