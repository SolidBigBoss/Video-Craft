"""Read-only technical review of the existing Emu War pilot 004 package."""
import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
from fractions import Fraction
from pathlib import Path, PureWindowsPath

EPISODE = ("Production", "channels", "canal-historia", "episodes", "guerra-dos-emus")
BATCH = "outputs/pilot-batch-004"
MASTER = "visual/wheatbelt-visual-42s.mp4"
VISUAL_SAMPLE = "visual/alert/scene.mp4"
VARIANTS = {
    "guerra-dos-emus-pt-BR": "pt-BR",
    "emu-war-en-US-john": "en-US",
    "emu-war-en-US-norman": "en-US",
}
SAMPLES = {
    "opening-pt-BR": "pt-BR", "opening-pt-BR-flow": "pt-BR",
    "opening-pt-BR-narrative": "pt-BR", "opening-en-US-john": "en-US",
    "opening-en-US-norman": "en-US",
}
SCENES = ("alert", "wheat", "control", "scatter", "withdraw", "nickname")
VISUAL_EVIDENCE = (
    MASTER, "visual/cues.json", "visual/opening-board.png", "visual/scene-board.png",
    "visual/cut-board.png", "visual/ffprobe.json", "visual/opening-qa.json",
    "visual/master-qa.json", *(f"visual/{scene}/scene.mp4" for scene in SCENES),
)
EFFECTS = {"opening-speech-lines": VISUAL_SAMPLE, "wheatbelt-visual-42s-speech-lines": MASTER}
REPORT_PARTS = ("Production", "logs", "diagnostics", "dashboard-batch-005-review.json")
HASH = re.compile(r"[0-9a-f]{64}")
MAX_ASSET = 128 * 1024 * 1024
MAX_TEXT = 1024 * 1024


def inventory():
    entries = {
        "visual/evidence.json": "manifest",
        "visual/cues.json": "cue-sheet",
        MASTER: "visual-master",
        "integrated-review/speech-lines-board.png": "review-board",
    }
    for path in VISUAL_EVIDENCE:
        entries.setdefault(path, "scene-sample" if path.endswith(".mp4") else
                           "review-board" if path.endswith(".png") else "prior-diagnostic")
    for stem in EFFECTS:
        entries[f"speech-lines/{stem}.mp4"] = "effect-intermediate"
        entries[f"speech-lines/{stem}.speech-lines.json"] = "manifest"
    for stem in VARIANTS | SAMPLES:
        prefix = f"integrated-review/{stem}"
        entries[prefix + ".json"] = "manifest"
        entries[prefix + ".mp4"] = "localized-version" if stem in VARIANTS else "voice-sample"
        if stem in VARIANTS:
            entries[prefix + ".srt"] = "captions-srt"
            entries[prefix + ".vtt"] = "captions-vtt"
    return entries


def media_profiles():
    profiles = {MASTER: (42, False)}
    for scene, seconds in zip(SCENES, (6, 6, 7, 8, 8, 7)):
        profiles[f"visual/{scene}/scene.mp4"] = (seconds, False)
    for stem, source in EFFECTS.items():
        profiles[f"speech-lines/{stem}.mp4"] = (42 if source == MASTER else 6, False)
    for stem in VARIANTS | SAMPLES:
        profiles[f"integrated-review/{stem}.mp4"] = (42 if stem in VARIANTS else 6, True)
    return profiles


def safe_path(root, relative):
    path = root
    parts = relative.split("/")
    for index, part in enumerate(parts):
        if (part in {"", ".", ".."} or part.endswith((" ", "."))
                or PureWindowsPath(part).is_reserved()
                or any(char in '\\:<>|?*"' or ord(char) < 32 for char in part)):
            raise ValueError("unsafe-path")
        path /= part
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError("unsafe-path")
        if index == len(parts) - 1:
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "unsafe-file")
        else:
            require(stat.S_ISDIR(info.st_mode), "unsafe-path")
    return path


def require(condition, code):
    if not condition:
        raise ValueError(code)


def fingerprint(path):
    with path.open("rb") as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "unsafe-file")
        require(0 < info.st_size <= MAX_ASSET, "asset-size")
        digest = hashlib.sha256()
        remaining = info.st_size
        while remaining:
            block = stream.read(min(remaining, 1024 * 1024))
            require(bool(block), "changed-during-review")
            digest.update(block)
            remaining -= len(block)
        after = os.fstat(stream.fileno())
        require((after.st_size, after.st_mtime_ns) == (info.st_size, info.st_mtime_ns),
                "changed-during-review")
        return digest.hexdigest()


def unique_fields(pairs):
    data = dict(pairs)
    require(len(data) == len(pairs), "duplicate-json-key")
    return data


def read_text(path):
    with path.open("rb") as stream:
        raw = stream.read(MAX_TEXT + 1)
    require(len(raw) <= MAX_TEXT, "text-size")
    return raw.decode("utf-8-sig")


def document(path):
    return json.loads(read_text(path), object_pairs_hook=unique_fields)


def declared_hashes(records, field, expected):
    require(type(records) is list and len(records) == len(expected), "manifest-coverage")
    result = {item[field]: item["sha256"] for item in records}
    require(result.keys() == expected, "manifest-coverage")
    return result


def frames_match(data, name, expected):
    return type(data[name]) is int and data[name] == expected


def caption_cues(path, seconds):
    text = read_text(path).strip()
    blocks = re.split(r"\n[ \t]*\n", text.replace("\r\n", "\n"))
    vtt = path.suffix == ".vtt"
    if vtt:
        require(blocks.pop(0) == "WEBVTT", "caption-header")
    require(bool(blocks), "caption-empty")
    mark = r"([0-9]{2}):([0-5][0-9]):([0-5][0-9])" + (r"\." if vtt else ",") + r"([0-9]{3})"
    timing = re.compile(mark + " --> " + mark)
    cues = []
    previous = 0
    for index, block in enumerate(blocks, 1):
        lines = block.splitlines()
        if not vtt:
            require(lines.pop(0) == str(index), "caption-index")
        match = timing.fullmatch(lines[0]) if lines else None
        require(match and len(lines) > 1 and all(line.strip() for line in lines[1:]), "caption-syntax")
        values = tuple(map(int, match.groups()))
        start, end = [((h * 60 + m) * 60 + s) * 1000 + ms
                      for h, m, s, ms in (values[:4], values[4:])]
        require(previous <= start < end <= seconds * 1000, "caption-timing")
        cues.append((start, end, tuple(lines[1:])))
        previous = end
    return cues


def tool_json(tool, arguments):
    result = subprocess.run([tool, *arguments], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, timeout=90, check=True)
    return json.loads(result.stdout)


def measure(path, seconds, audio, ffprobe, ffmpeg):
    result = {}
    if ffprobe:
        metadata = tool_json(ffprobe, [
            "-v", "error", "-protocol_whitelist", "file", "-f", "mov", "-count_frames",
            "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,"
            "nb_read_frames,duration,sample_rate,channels", "-of", "json", str(path),
        ])
        streams = metadata["streams"]
        video = [item for item in streams if item["codec_type"] == "video"]
        sound = [item for item in streams if item["codec_type"] == "audio"]
        require(len(video) == 1 and len(sound) == int(audio) and len(streams) == 1 + int(audio),
                "stream-layout")
        video = video[0]
        duration = Fraction(metadata["format"]["duration"])
        fps = Fraction(video["avg_frame_rate"])
        frames = int(video["nb_read_frames"])
        require(abs(duration - seconds) <= Fraction(1, 30)
                and abs(Fraction(video["duration"]) - seconds) <= Fraction(1, 30)
                and fps == 30 and frames == seconds * 30
                and (video["codec_name"], video["width"], video["height"]) == ("h264", 1080, 1920),
                "video-profile")
        if audio:
            require(sound[0]["codec_name"] == "aac"
                    and (int(sound[0]["sample_rate"]), sound[0]["channels"]) == (48000, 2)
                    and abs(Fraction(sound[0]["duration"]) - seconds) <= Fraction(1, 30), "audio-profile")
        result.update(seconds=float(duration), fps=int(fps), frames=frames, width=video["width"],
                      height=video["height"], video_codec="h264", audio_codec="aac" if audio else None)
        if audio:
            result.update(audio_hz=int(sound[0]["sample_rate"]), audio_channels=sound[0]["channels"])
    if ffmpeg:
        subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist", "file",
                        "-f", "mov", "-i", str(path), "-map", "0:v", "-map", "0:a?",
                        "-f", "null", "-"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=90, check=True)
        result["decoded"] = True
    return result


def validate_package(root, ffprobe=None, ffmpeg=None):
    """Validate the fixed Pilot 004 profile without modifying the source or publishing."""
    assets = {}
    issues = []
    measurements = {}
    captions = {}

    def check(name, operation):
        try:
            return operation()
        except FileNotFoundError:
            code = "missing"
        except subprocess.TimeoutExpired:
            code = "tool-timeout"
        except subprocess.CalledProcessError:
            code = "tool-failed"
        except (OSError, ValueError, TypeError, LookupError, AttributeError, RecursionError,
                ZeroDivisionError, OverflowError) as error:
            # Keep exceptions, filenames from manifests and tool stderr out of the report.
            code = str(error) if type(error) is ValueError and re.fullmatch(
                r"[a-z]+(?:-[a-z]+)+", str(error)
            ) else "invalid-data"
        issues.append({"check": name, "code": code})
        return None

    def locate(name):
        return safe_path(root, f"{BATCH}/{name}")

    def load(name):
        return document(locate(name))

    def matches(name, expected):
        require(isinstance(expected, str) and HASH.fullmatch(expected)
                and assets[name]["sha256"] == expected, "hash-mismatch")

    for name, role in inventory().items():
        digest = check(name, lambda: fingerprint(locate(name)))
        if digest:
            assets[name] = {"role": role, "sha256": digest}

    def visual():
        data = load("visual/evidence.json")
        require(data["status"] == "draft" and data["editorial_qa"] == data["human_approval"] == "pending",
                "visual-status")
        expected = {name.removeprefix("visual/") for name in VISUAL_EVIDENCE}
        for name, digest in declared_hashes(data["artifacts"], "path", expected).items():
            check(f"visual/{name}#manifest", lambda: matches(f"visual/{name}", digest))

    def cue_sheet():
        data = load("visual/cues.json")
        require(all(frames_match(data, key, value) for key, value in (
            ("fps", 30), ("duration_frames", 1260), ("duration_seconds", 42))), "cue-profile")
        require([(item["id"], item["start_frame"], item["end_frame_exclusive"]) for item in data["scenes"]]
                == [(scene, start, end) for scene, start, end in zip(
                    SCENES, (0, 180, 360, 570, 810, 1050), (180, 360, 570, 810, 1050, 1260))],
                "scene-grid")
        require(data["opening_cut_frames"] == [36, 98], "opening-cuts")
        cue, = data["cues"]
        require(cue["id"] == "emu-call-01" and cue["scene_id"] == "alert"
                and all(frames_match(cue, key, value) for key, value in (
                    ("onset_frame", 15), ("peak_frame", 23), ("end_frame_exclusive", 33),
                    ("duration_frames", 18))) and cue["duration_seconds"] == 0.6, "cue-grid")
        return {field: cue[field] for field in ("id", "onset_frame", "peak_frame", "end_frame_exclusive")}

    check("visual/evidence.json#manifest", visual)
    cue = check("visual/cues.json#grid", cue_sheet)

    def effect(stem, source, seconds):
        prefix = f"speech-lines/{stem}"
        data = load(prefix + ".speech-lines.json")
        require(data["status"] == "draft" and data["qa"] == "pending"
                and frames_match(data, "frames", seconds * 30) and frames_match(data, "fps", 30)
                and cue is not None and data["cue"] == cue, "effect-manifest")
        matches(source, data["source_sha256"])
        matches(prefix + ".mp4", data["video_sha256"])

    def localized(stem, locale, seconds):
        prefix = f"integrated-review/{stem}"
        data = load(prefix + ".json")
        require(data["status"] == "draft" and data["qa"] == "pending" and data["locale"] == locale
                and data["seconds"] == seconds and frames_match(data, "frames", seconds * 30)
                and cue is not None and data["cue"] == cue, "locale-manifest")
        matches(prefix + ".mp4", data["output_sha256"])
        effect_stem = "wheatbelt-visual-42s-speech-lines" if seconds == 42 else "opening-speech-lines"
        matches(f"speech-lines/{effect_stem}.mp4", data["video_input_sha256"])
        require(isinstance(data["audio_input_sha256"], str)
                and HASH.fullmatch(data["audio_input_sha256"]), "audio-input-hash")
        expected = {f"{stem}.srt", f"{stem}.vtt"} if seconds == 42 else set()
        records = declared_hashes(data["captions"], "file", expected)
        for name, digest in records.items():
            matches(f"integrated-review/{name}", digest)
        if expected:
            srt = caption_cues(locate(prefix + ".srt"), seconds)
            vtt = caption_cues(locate(prefix + ".vtt"), seconds)
            require(srt == vtt, "caption-disagreement")
            captions[stem] = len(srt)

    for stem, source in EFFECTS.items():
        seconds = 42 if source == MASTER else 6
        check(f"speech-lines/{stem}#manifest", lambda: effect(stem, source, seconds))
    for stem, locale in (VARIANTS | SAMPLES).items():
        seconds = 42 if stem in VARIANTS else 6
        check(f"integrated-review/{stem}#manifest", lambda: localized(stem, locale, seconds))
    for name, (seconds, audio) in media_profiles().items():
        if name in assets and (ffprobe or ffmpeg):
            result = check(name + "#media", lambda: measure(locate(name), seconds, audio, ffprobe, ffmpeg))
            if result is not None:
                if check(name + "#final-hash", lambda: fingerprint(locate(name))) == assets[name]["sha256"]:
                    measurements[name] = result
                else:
                    issues.append({"check": name, "code": "changed-during-review"})

    return {
        "schema_version": 1, "batch": "004", "episode_id": EPISODE[-1], "editorial": "pending",
        "technical": "invalid" if issues else "verified" if ffprobe and ffmpeg else "partial",
        "tools": {"ffprobe": bool(ffprobe), "ffmpeg": bool(ffmpeg)},
        "assets": assets, "measurements": measurements, "caption_counts": captions, "cue": cue,
        "issues": issues,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_root", type=Path, help="worktree containing the original episode")
    parser.add_argument("--ffprobe", default=shutil.which("ffprobe"))
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    args = parser.parse_args()
    root = args.source_root.resolve()
    # Check the complete episode path from the explicitly selected source root.
    try:
        safe_path(root, "/".join((*EPISODE, "brief.json")))
    except (OSError, ValueError):
        parser.exit(2, "Episode root missing or unsafe.\n")
    report = validate_package(root.joinpath(*EPISODE), args.ffprobe, args.ffmpeg)
    print(json.dumps(report, indent=2, ensure_ascii=True))
    return {"verified": 0, "invalid": 1, "partial": 2}[report["technical"]]


if __name__ == "__main__":
    raise SystemExit(main())
