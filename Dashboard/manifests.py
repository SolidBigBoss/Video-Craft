"""Read-only projection of the production 0.2 manifest contract."""
import hashlib
import re
import wave
from pathlib import PureWindowsPath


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
MEDIA_LIMIT = 128 * 1024 * 1024


def validate_asset(asset, stage, asset_file):
    if not isinstance(asset, dict) or stage not in MEDIA:
        raise ValueError("Unexpected asset")
    role, extensions = MEDIA[stage]
    value = asset.get("path")
    checksum = asset.get("sha256")
    if (asset.get("role") != role or not isinstance(value, str) or len(value) > 240
            or not isinstance(checksum, str) or not re.fullmatch(r"[a-f0-9]{64}", checksum)):
        raise ValueError("Invalid asset metadata")
    parts = value.split("/")
    if (len(parts) < 2 or parts[0] != "assets"
            or any(part in {"", ".", ".."} or part.endswith((" ", "."))
                   or PureWindowsPath(part).is_reserved() for part in parts)
            or any(char in '\\:<>|?*"' or ord(char) < 32 for char in value)
            or PureWindowsPath(parts[-1]).suffix.lower() not in extensions):
        raise ValueError("Invalid asset path")
    path = asset_file(parts)
    with path.open("rb") as source:
        digest = hashlib.sha256()
        size = 0
        while chunk := source.read(65536):
            size += len(chunk)
            if size > MEDIA_LIMIT:
                raise ValueError("Asset exceeds verification limit")
            digest.update(chunk)
        if not size or digest.hexdigest() != checksum:
            raise ValueError("Asset evidence mismatch")
        if stage == "audio-engine":
            source.seek(0)
            try:
                with wave.open(source, "rb") as wav:
                    frames = wav.getnframes()
                    rate = wav.getframerate()
                    duration = asset.get("duration_seconds")
                    if rate <= 0 or type(duration) not in (int, float) or not 0 < duration == frames / rate:
                        raise ValueError("Invalid duration")
                    remaining = frames
                    while remaining:
                        count = min(remaining, 65536)
                        if len(wav.readframes(count)) != count * wav.getnchannels() * wav.getsampwidth():
                            raise ValueError("Truncated WAV")
                        remaining -= count
            except (wave.Error, EOFError) as exc:
                raise ValueError("Invalid WAV") from exc
    return str(path).casefold()


def validate(data, stage, episode, asset_file, dependencies):
    if (not isinstance(data, dict) or data.get("episode_id") != episode or data.get("stage") != stage
            or data.get("status") not in ("draft", "ready", "needs-repair", "blocked")):
        raise ValueError("Invalid manifest identity or status")
    for field in ("inputs", "outputs", "blockers", "notes"):
        if not isinstance(data.get(field), list) or not all(isinstance(item, str) for item in data[field]):
            raise ValueError("Invalid manifest list")
    version = data.get("schema_version")
    ready = data["status"] == "ready"
    if version == "0.1" or (type(version) is int and version == 1):
        if ready:
            raise ValueError("Legacy readiness requires migration")
        return
    if version != "0.2":
        raise ValueError("Unsupported manifest version")
    deliverable, assets = data.get("deliverable", {}), data.get("assets", [])
    if (not isinstance(deliverable, dict) or not isinstance(assets, list)
            or any(key not in TEXT[stage] or not isinstance(value, str)
                   for key, value in deliverable.items())):
        raise ValueError("Invalid stage deliverable")
    seen = set()
    for asset in assets:
        path = validate_asset(asset, stage, asset_file)
        if path in seen:
            raise ValueError("Duplicate asset")
        seen.add(path)
    if not ready:
        return
    if (data["blockers"] or not data["outputs"]
            or any(not deliverable.get(key, "").strip() for key in TEXT[stage])
            or (stage in MEDIA and not assets)
            or (stage in {"audio-engine", "rendering-engine"} and len(assets) != 1)):
        raise ValueError("Incomplete ready deliverable")
    if stage == "quality-assurance":
        render_assets = dependencies["rendering-engine"].get("assets", [])
        if (data.get("verdict") != "pass" or data.get("playback_reviewed") is not True
                or len(render_assets) != 1 or data.get("reviewed_sha256") != render_assets[0]["sha256"]):
            raise ValueError("Unverified playback review")
