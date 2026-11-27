"""Local PCM assembly and FFmpeg loudness measurement."""

import json
import math
import os
from pathlib import Path
import subprocess
import wave

from .project import require

RATE = 48000
BYTE_RATE_MS = RATE * 4 // 1000
PCM = ["-ar", str(RATE), "-ac", "2", "-c:a", "pcm_s16le"]
TARGET_LUFS = -16.0
PEAK_LIMIT = -1.0


def run(argv, payload=None):
    try:
        result = subprocess.run(argv, input=payload, capture_output=True,
                                env={**os.environ, "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"},
                                timeout=120, check=False)
    except subprocess.TimeoutExpired as exc:
        raise ValueError(f"{Path(argv[0]).name} timed out") from exc
    require(result.returncode == 0, f"{Path(argv[0]).name} exited with code {result.returncode}")
    return result


def wav(path):
    try:
        with wave.open(str(path), "rb") as source:
            channels, width, rate, count, _, _ = source.getparams()
            require(0 < count <= rate * 600 and 1 <= channels <= 2
                    and width == 2 and 8000 <= rate <= 96000,
                    "Expected bounded 16-bit mono or stereo PCM WAV")
            data = source.readframes(count)
            require(len(data) == count * width * channels, "Truncated WAV")
            return (rate, channels), count, data
    except (wave.Error, EOFError) as exc:
        raise ValueError("Invalid PCM WAV") from exc


class Audio:
    def __init__(self, ffmpeg):
        self.ffmpeg = str(ffmpeg)

    def ff(self, *args):
        return run([self.ffmpeg, "-nostdin", "-hide_banner", "-y", *map(str, args)])

    def tone(self, path, hz, duration_ms, gain):
        self.ff("-f", "lavfi", "-i", f"sine=frequency={hz}:sample_rate={RATE}",
                "-t", duration_ms / 1000, "-af", f"volume={gain}dB", *PCM, path)

    def levels(self, path):
        output = self.ff("-i", path, "-af", "loudnorm=print_format=json", "-f", "null", "-")
        report = output.stderr.decode("utf-8", errors="replace")
        start, end = report.rfind("{"), report.rfind("}")
        require(0 <= start < end, "FFmpeg did not return loudness metrics")
        data = json.loads(report[start:end + 1])
        integrated, peak = float(data["input_i"]), float(data["input_tp"])
        return {
            "integrated_lufs": integrated if math.isfinite(integrated) else None,
            "true_peak_dbtp": peak if math.isfinite(peak) else None,
        }

    def timeline(self, path, duration_ms):
        fmt, frames, _ = wav(path)
        require(fmt == (RATE, 2) and frames == duration_ms * (RATE // 1000),
                "WAV format or duration differs from the timeline")

    def scene_pcm(self, source, scratch, room_ms):
        (rate, _), frames, _ = wav(source)
        require(frames * 1000 <= room_ms * rate, "Narration overruns its scene")
        levels = self.levels(source)
        peak = levels["true_peak_dbtp"]
        require(peak is not None and -50 < peak < 0, "Silent, weak or clipped scene audio")
        self.ff("-loglevel", "error", "-i", source, *PCM, scratch)
        _, _, data = wav(scratch)
        return data, round(frames / rate, 6), levels

    def check_mix(self, path, duration_ms):
        self.timeline(path, duration_ms)
        levels = self.levels(path)
        loudness, peak = levels["integrated_lufs"], levels["true_peak_dbtp"]
        require(loudness is not None and abs(loudness - TARGET_LUFS) <= 1.0,
                "Mix outside the loudness tolerance")
        require(peak is not None and peak <= PEAK_LIMIT, "Mix exceeds the true-peak ceiling")
        return levels

    def mix(self, voice, me, intermediate, output, duration_ms):
        # Float avoids saturating the intermediate sum before loudness is measured.
        self.ff("-loglevel", "error", "-i", voice, "-i", me,
                "-filter_complex", "[0:a][1:a]amix=inputs=2:normalize=0:weights='1 0.25'[mix]",
                "-map", "[mix]", "-c:a", "pcm_f32le", intermediate)
        levels = self.levels(intermediate)
        loudness = levels["integrated_lufs"]
        require(loudness is not None, "Cannot normalize silent or excessively short audio")
        gain = TARGET_LUFS - loudness
        filters = f"volume={gain}dB"
        peak = levels["true_peak_dbtp"]
        if peak is not None and peak + gain > PEAK_LIMIT:
            # Oversample before limiting and leave margin for final resampling.
            filters += ",aresample=192000,alimiter=limit=0.85:level=0:latency=1"
        self.ff("-loglevel", "error", "-i", intermediate, "-af", filters, *PCM, output)
        return self.check_mix(output, duration_ms)
