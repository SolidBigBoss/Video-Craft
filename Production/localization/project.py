"""Shared timeline, editorial inputs and caption export."""

from dataclasses import dataclass
from html import escape
import re

ACTIVE_LOCALES = frozenset(("en-US", "pt-BR"))
# Keep the historical locale available for reading and verifying v1 packages.
LOCALES = {"en-US": "en_US", "pt-BR": "pt_BR", "es-419": "es_MX"}
IDENTIFIER = re.compile(r"[a-z][a-z0-9-]{0,63}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def fields(value, *keys):
    require(isinstance(value, dict) and value.keys() == set(keys),
            f"Expected fields: {', '.join(keys)}")


def line(value):
    require(isinstance(value, str) and value.strip() and len(value) <= 5000
            and all(char.isprintable() for char in value), "Expected nonempty single-line text")
    return value


def milliseconds(value):
    require(type(value) is int and 0 <= value <= 600_000, "Invalid timeline milliseconds")
    return value


@dataclass(frozen=True)
class Scene:
    scene_id: str
    start_ms: int
    duration_ms: int
    fact_ids: tuple[str, ...]


@dataclass(frozen=True)
class Cue:
    start_ms: int
    end_ms: int
    text: str


@dataclass(frozen=True)
class Adaptation:
    narration: str
    spoken_text: str
    cues: tuple[Cue, ...]


@dataclass(frozen=True)
class Locale:
    title: str
    description: str
    scenes: dict[str, Adaptation]


@dataclass(frozen=True)
class Project:
    primary: str
    duration_ms: int
    facts: dict
    scenes: tuple[Scene, ...]
    locales: dict[str, Locale]


def parse(data):
    fields(data, "schema_version", "primary", "facts", "scenes", "locales")
    require(data["schema_version"] == "1", "Unsupported localization version")
    facts = data["facts"]
    require(isinstance(facts, dict), "Expected fact registry")
    for fact_id, fact in facts.items():
        require(bool(IDENTIFIER.fullmatch(fact_id)), "Invalid fact ID")
        fields(fact, "statement", "source")
        line(fact["statement"])
        line(fact["source"])
    scenes = []
    seen = set()
    offset = 0
    require(isinstance(data["scenes"], list) and data["scenes"], "Expected scenes")
    for item in data["scenes"]:
        fields(item, "scene_id", "duration_ms", "fact_ids")
        key = line(item["scene_id"])
        duration = milliseconds(item["duration_ms"])
        ids = item["fact_ids"]
        require(IDENTIFIER.fullmatch(key) and key not in seen and duration > 0,
                "Duplicate scene, invalid scene ID or empty scene")
        require(isinstance(ids, list) and all(isinstance(i, str) and i in facts for i in ids)
                and len(set(ids)) == len(ids), "Unknown or duplicate fact ID")
        scenes.append(Scene(key, offset, duration, tuple(ids)))
        seen.add(key)
        offset = milliseconds(offset + duration)

    locales = {}
    require(isinstance(data["locales"], dict) and data["locales"].keys() <= LOCALES.keys()
            and isinstance(data["primary"], str) and data["primary"] in data["locales"],
            "Unsupported locale or missing primary locale")
    for language, item in data["locales"].items():
        fields(item, "title", "description", "scenes")
        fields(item["scenes"], *seen)
        translations = {}
        for scene in scenes:
            local = item["scenes"][scene.scene_id]
            fields(local, "narration", "spoken_text", "fact_ids", "cues")
            require(local["fact_ids"] == list(scene.fact_ids), "Localized fact references changed")
            require(isinstance(local["cues"], list) and local["cues"], "Expected caption cues")
            cues = []
            previous = 0
            for cue in local["cues"]:
                fields(cue, "start_ms", "end_ms", "text")
                start, end = milliseconds(cue["start_ms"]), milliseconds(cue["end_ms"])
                require(previous <= start < end <= scene.duration_ms, "Cue overlaps or escapes scene")
                cues.append(Cue(start, end, line(cue["text"])))
                previous = end
            translations[scene.scene_id] = Adaptation(line(local["narration"]),
                                                       line(local["spoken_text"]), tuple(cues))
        locales[language] = Locale(line(item["title"]), line(item["description"]), translations)
    return Project(data["primary"], offset, facts, tuple(scenes), locales)


def captions(project, language, vtt=False):
    def timestamp(ms):
        seconds, ms = divmod(ms, 1000)
        minutes, seconds = divmod(seconds, 60)
        hours, minutes = divmod(minutes, 60)
        mark = "." if vtt else ","
        return f"{hours:02}:{minutes:02}:{seconds:02}{mark}{ms:03}"

    blocks = ["WEBVTT"] if vtt else []
    index = 0
    for scene in project.scenes:
        for cue in project.locales[language].scenes[scene.scene_id].cues:
            index += 1
            start = timestamp(scene.start_ms + cue.start_ms)
            end = timestamp(scene.start_ms + cue.end_ms)
            blocks.append(f"{index}\n{start} --> {end}\n{escape(cue.text, quote=False)}")
    return "\n\n".join(blocks) + "\n\n"
