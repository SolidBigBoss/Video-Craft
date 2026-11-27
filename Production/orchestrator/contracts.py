import hashlib
import json
import math
from pathlib import PurePosixPath, PureWindowsPath

# Ready deliverables use stage-specific text fields and media roles.
TEXT = {
    "content-research": ("findings",),
    "script-engine": ("narration",),
    "art-direction": ("style_guide",),
    "character-design": ("character_guide",),
    "audio-engine": (),
    "storyboard-engine": ("scene_plan",),
    "rendering-engine": (),
    "quality-assurance": ("review", "reviewer"),
    "publishing": ("title", "description", "thumbnail_brief"),
}
MEDIA = {
    "character-design": ("character", {".png", ".jpg", ".webp", ".svg"}),
    "audio-engine": ("narration", {".wav"}),
    "rendering-engine": ("video", {".mp4"}),
}


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def asset_path(root, value):
    if not isinstance(value, str):
        raise ValueError("Asset path must be text")
    path = PurePosixPath(value)
    if (path.is_absolute() or len(path.parts) < 2 or path.parts[0] != "assets"
            or any(part in {"", ".", ".."} or PureWindowsPath(part).is_reserved()
                   or part.endswith((" ", ".")) for part in value.split("/"))
            or any(char in value for char in '\\:<>|?*"')
            or any(ord(char) < 32 for char in value)):
        raise ValueError("Expected a portable episode-relative assets/ path")
    resolved = (root / path).resolve()
    if not resolved.is_relative_to(root.resolve() / "assets"):
        raise ValueError("Asset escaped its root")
    return resolved


def validate(data, stage, episode, root=None, dependencies=None, *, allow_legacy_ready=False):
    required = {"schema_version", "episode_id", "stage", "status", "inputs", "outputs", "blockers", "notes"}
    if not isinstance(data, dict) or not required <= data.keys():
        raise ValueError("Missing manifest fields")
    version = data["schema_version"]
    if version not in ("0.1", "0.2"):
        raise ValueError("Unsupported schema version")
    if data["episode_id"] != episode or data["stage"] != stage:
        raise ValueError("Manifest identity mismatch")
    if data["status"] not in ("draft", "ready", "needs-repair", "blocked"):
        raise ValueError("Invalid status")
    for key in ("inputs", "outputs", "blockers", "notes"):
        if not isinstance(data[key], list) or not all(isinstance(item, str) for item in data[key]):
            raise ValueError(f"{key} must be a list of strings")
    if version == "0.1":
        if data["status"] == "ready" and not allow_legacy_ready:
            raise ValueError("Ready requires migration to schema 0.2")
        return

    deliverable = data.get("deliverable", {})
    assets = data.get("assets", [])
    if (not isinstance(deliverable, dict) or not isinstance(assets, list)
            or any(key not in TEXT[stage] or not isinstance(value, str)
                   for key, value in deliverable.items())):
        raise ValueError("Invalid stage deliverable")
    seen = set()
    for asset in assets:
        if not isinstance(asset, dict) or not {"path", "role", "sha256"} <= asset.keys():
            raise ValueError("Invalid asset record")
        if stage not in MEDIA or asset["role"] != MEDIA[stage][0] or root is None:
            raise ValueError("Unexpected media role")
        path = asset_path(root, asset["path"])
        if path in seen or path.suffix.lower() not in MEDIA[stage][1]:
            raise ValueError("Duplicate asset or unexpected media type")
        seen.add(path)
        if not path.is_file() or not path.stat().st_size or digest(path) != asset["sha256"]:
            raise ValueError("Missing, empty or modified asset")
        if stage == "audio-engine":
            duration = asset.get("duration_seconds")
            if type(duration) not in (int, float) or not 0 < duration < math.inf:
                raise ValueError("Audio requires a positive duration")
            if wav_duration(path) != duration:
                raise ValueError("Audio duration does not match the WAV")
    if data["status"] != "ready":
        return
    if (data["blockers"] or not data["outputs"]
            or any(not deliverable.get(field, "").strip() for field in TEXT[stage])
            or (stage in MEDIA and not assets)):
        raise ValueError("Ready requires complete deliverables and no blockers")
    if stage in {"rendering-engine", "audio-engine"} and len(assets) != 1:
        raise ValueError("Ready requires exactly one primary media file")
    if stage == "quality-assurance":
        render = (dependencies or {}).get("render.json", {})
        hashes = {asset["sha256"] for asset in render.get("assets", [])}
        if (data.get("verdict") != "pass" or data.get("playback_reviewed") is not True
                or not isinstance(data.get("reviewed_sha256"), str)
                or len(hashes) != 1 or data["reviewed_sha256"] not in hashes):
            raise ValueError("QA ready requires independent playback review of the current video")


def wav_duration(path):
    import wave
    try:
        with wave.open(str(path), "rb") as source:
            frames = source.getnframes()
            frame_bytes = source.getnchannels() * source.getsampwidth()
            remaining = frames
            while remaining:
                count = min(remaining, 65536)
                if len(source.readframes(count)) != count * frame_bytes:
                    raise ValueError("Truncated WAV")
                remaining -= count
            return frames / source.getframerate()
    except (wave.Error, EOFError) as exc:
        raise ValueError("Invalid WAV") from exc
