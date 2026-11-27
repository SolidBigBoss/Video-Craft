"""Build and verify a local multilingual audio package."""

import argparse
from dataclasses import asdict
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory
from time import perf_counter
import wave

from .audio import Audio, BYTE_RATE_MS, RATE, run, wav
from .project import ACTIVE_LOCALES, LOCALES, captions, fields, line, parse, require


def read(path):
    def unique(pairs):
        result = dict(pairs)
        require(len(result) == len(pairs), "Duplicate JSON fields")
        return result

    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def contained(root, relative):
    path = (root / relative).resolve()
    require(path.is_relative_to(root.resolve()) and path != root.resolve(),
            "Path escaped the package")
    return path


def voice_specs(path, project, *, active_only=False):
    if path is None:
        return {}
    specs = read(path)
    allowed = project.locales.keys() | (LOCALES.keys() - ACTIVE_LOCALES if active_only else set())
    require(isinstance(specs, dict) and specs.keys() <= allowed, "Unknown voice locale")
    if active_only:
        specs = {language: spec for language, spec in specs.items() if language in ACTIVE_LOCALES}
    for language, spec in specs.items():
        fields(spec, "model", "config", "model_sha256", "config_sha256", "source", "license")
        for key in ("source", "license"):
            line(spec[key])
        for key in ("model", "config"):
            value = line(spec[key])
            file = contained(path.parent, value)
            require(not Path(value).is_absolute() and file.is_file()
                    and sha256(file) == spec[f"{key}_sha256"], "Voice file hash mismatch")
            spec[key] = file
        adjacent = spec["model"].with_suffix(".onnx.json")
        require(spec["model"].suffix == ".onnx" and adjacent.resolve() == spec["config"],
                "Piper config must be adjacent to its ONNX model")
        config = read(spec["config"])
        language_data = config.get("language") if isinstance(config, dict) else None
        require(isinstance(language_data, dict) and language_data.get("code") == LOCALES[language],
                "Voice config locale mismatch")
    return specs


def locale_metadata(project, language):
    locale = project.locales[language]
    return {"locale": language, "title": locale.title, "description": locale.description,
            "primary": language == project.primary}


def produce_voice(audio, project, language, folder, scratch, piper, spec, voice_args=()):
    converted = scratch / "converted.wav"
    clips = folder / "scenes"
    clips.mkdir()
    stats = []
    with wave.open(str(folder / "voice.wav"), "wb") as output:
        output.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        for scene in project.scenes:
            source = clips / f"{scene.scene_id}.wav"
            local = project.locales[language].scenes[scene.scene_id]
            start = local.cues[0].start_ms
            room = local.cues[-1].end_ms - start
            began = perf_counter()
            if spec:
                run([str(piper), "--model", str(spec["model"]),
                     "--output-file", str(source), "--volume", "0.65", *voice_args],
                    payload=(local.spoken_text + "\n").encode("utf-8"))
            else:
                hz = 360 + list(LOCALES).index(language) * 80
                audio.tone(source, hz, max(1, room * 3 // 4), -1)
            elapsed = perf_counter() - began
            try:
                pcm, duration, levels = audio.scene_pcm(source, converted, room)
                output.writeframesraw(position_scene(scene, start, room, pcm))
            except ValueError as exc:
                raise ValueError(f"{language}/{scene.scene_id}: {exc}") from exc
            stats.append({"scene_id": scene.scene_id, "offset_ms": start,
                          "audio_seconds": duration, "generation_seconds": round(elapsed, 6),
                          "levels": levels})
    return stats


def position_scene(scene, start, room, pcm):
    require(len(pcm) <= room * BYTE_RATE_MS, "Resampled narration overruns its cue window")
    padding = (scene.duration_ms - start) * BYTE_RATE_MS - len(pcm)
    return bytes(start * BYTE_RATE_MS) + pcm + bytes(padding)


def expected_paths(project):
    paths = {"project.json", "me.wav"}
    for language in project.locales:
        paths.update(f"{language}/{name}" for name in
                     ("voice.wav", "mix.wav", "captions.srt", "captions.vtt", "metadata.json"))
        paths.update(f"{language}/scenes/{scene.scene_id}.wav" for scene in project.scenes)
    return paths


def build(args, audio, *, voice_args=()):
    raw = read(args.project)
    fields(raw, "schema_version", "primary", "facts", "scenes", "locales")
    require(isinstance(raw["locales"], dict) and raw["locales"].keys() <= LOCALES.keys(),
            "Unsupported locale")
    raw["locales"] = {language: item for language, item in raw["locales"].items()
                      if language in ACTIVE_LOCALES}
    project = parse(raw)
    specs = voice_specs(args.voices, project, active_only=True)
    require(not specs or args.piper is not None, "Supply the local Piper executable")
    require(args.fixture or set(specs) == project.locales.keys(),
            "Missing voice specifications; explicitly enable fixtures for gaps")
    require(args.fixture or args.me is not None, "Supply the aligned music and effects stem")
    target = args.output.resolve()
    require(not args.output.is_symlink() and not target.exists(), "Output must be a new directory")
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as temp:
        scratch = Path(temp)
        root = scratch / "package"
        root.mkdir()
        write(root / "project.json", raw)
        me = root / "me.wav"
        if args.me:
            audio.timeline(args.me, project.duration_ms)
            shutil.copyfile(args.me, me)
        else:
            audio.tone(me, 144, project.duration_ms, -12)
        peak = audio.levels(me)["true_peak_dbtp"]
        require(peak is None or peak < 0, "Clipped music and effects stem")
        records = {}
        for language in project.locales:
            folder = root / language
            folder.mkdir()
            spec = specs.get(language)
            stats = produce_voice(audio, project, language, folder, scratch, args.piper, spec,
                                  voice_args)
            levels = audio.mix(folder / "voice.wav", me, scratch / "mix.wav",
                               folder / "mix.wav", project.duration_ms)
            for ext in ("srt", "vtt"):
                (folder / f"captions.{ext}").write_text(captions(project, language, ext == "vtt"),
                                                       encoding="utf-8", newline="\n")
            write(folder / "metadata.json", locale_metadata(project, language))
            records[language] = {
                "voice_kind": "piper" if spec else "fixture-tone",
                "voice_provenance": {key: spec[key] for key in
                                     ("source", "license", "model_sha256", "config_sha256")} if spec else None,
                "scenes": stats, "mix_levels": levels,
            }
        write(root / "manifest.json", {
            "schema_version": "1", "qa_status": "pending",
            "primary": project.primary, "duration_ms": project.duration_ms,
            "timeline": [asdict(scene) for scene in project.scenes],
            "me_kind": "provided" if args.me else "fixture-tone",
            "locales": records,
            "sha256": {name: sha256(root / name) for name in sorted(expected_paths(project))},
        })
        verify(root, audio)
        root.rename(target)


def verify(root, audio):
    manifest = read(contained(root, "manifest.json"))
    fields(manifest, "schema_version", "qa_status", "primary", "duration_ms", "timeline",
           "me_kind", "locales", "sha256")
    require(manifest["schema_version"] == "1" and manifest["qa_status"] == "pending"
            and manifest["me_kind"] in ("provided", "fixture-tone"), "Invalid package metadata")
    project = parse(read(contained(root, "project.json")))
    require(manifest["primary"] == project.primary and manifest["duration_ms"] == project.duration_ms
            and manifest["timeline"] == [
                {**asdict(scene), "fact_ids": list(scene.fact_ids)} for scene in project.scenes
            ], "Package timeline mismatch")
    fields(manifest["locales"], *project.locales)
    fields(manifest["sha256"], *sorted(expected_paths(project)))
    for name, digest in manifest["sha256"].items():
        require(sha256(contained(root, name)) == digest, f"Changed file: {name}")
    me = contained(root, "me.wav")
    audio.timeline(me, project.duration_ms)
    me_peak = audio.levels(me)["true_peak_dbtp"]
    require(me_peak is None or me_peak < 0, "Clipped music and effects stem")
    for language, record in manifest["locales"].items():
        fields(record, "voice_kind", "voice_provenance", "scenes", "mix_levels")
        provenance = record["voice_provenance"]
        if record["voice_kind"] == "piper":
            fields(provenance, "source", "license", "config_sha256", "model_sha256")
            for key in ("source", "license"):
                line(provenance[key])
            for key in ("config_sha256", "model_sha256"):
                require(re.fullmatch("[a-f0-9]{64}", line(provenance[key])), "Invalid voice hash")
        else:
            require(record["voice_kind"] == "fixture-tone" and provenance is None,
                    "Invalid voice provenance")
        voice = contained(root, f"{language}/voice.wav")
        audio.timeline(voice, project.duration_ms)
        peak = audio.levels(voice)["true_peak_dbtp"]
        require(peak is not None and -50 < peak < 0, "Silent, weak or clipped voice stem")
        mix = contained(root, f"{language}/mix.wav")
        require(record["mix_levels"] == audio.check_mix(mix, project.duration_ms),
                "Recorded mix levels differ from measured levels")
        require(read(contained(root, f"{language}/metadata.json")) == locale_metadata(project, language),
                "Localized metadata mismatch")
        for ext in ("srt", "vtt"):
            path = contained(root, f"{language}/captions.{ext}")
            require(path.read_text(encoding="utf-8") == captions(project, language, ext == "vtt"),
                    "Caption differs from localized timeline")
        require(isinstance(record["scenes"], list) and len(record["scenes"]) == len(project.scenes),
                "Missing scene measurements")
        with TemporaryDirectory() as temp, wave.open(str(voice), "rb") as stem:
            converted = Path(temp) / "scene.wav"
            for scene, stat in zip(project.scenes, record["scenes"], strict=True):
                fields(stat, "scene_id", "offset_ms", "audio_seconds", "generation_seconds", "levels")
                cues = project.locales[language].scenes[scene.scene_id].cues
                start = cues[0].start_ms
                room = cues[-1].end_ms - start
                clip = contained(root, f"{language}/scenes/{scene.scene_id}.wav")
                pcm, duration, levels = audio.scene_pcm(clip, converted, room)
                require(stat["scene_id"] == scene.scene_id and stat["offset_ms"] == start
                        and stat["audio_seconds"] == duration and stat["levels"] == levels,
                        "Recorded scene measurements differ from measured audio")
                elapsed = stat["generation_seconds"]
                require(type(elapsed) in (int, float) and math.isfinite(elapsed) and elapsed >= 0,
                        "Invalid generation runtime")
                require(stem.readframes(scene.duration_ms * (RATE // 1000)) ==
                        position_scene(scene, start, room, pcm), "Voice stem scene mismatch")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", type=Path, required=True)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("build")
    create.add_argument("project", type=Path)
    create.add_argument("output", type=Path)
    create.add_argument("--fixture", action="store_true")
    create.add_argument("--me", type=Path)
    create.add_argument("--piper", type=Path)
    create.add_argument("--voices", type=Path)
    check = commands.add_parser("verify")
    check.add_argument("output", type=Path)
    args = parser.parse_args()
    audio = Audio(args.ffmpeg.resolve())
    try:
        if args.command == "build":
            if args.piper:
                args.piper = args.piper.resolve()
            build(args, audio)
        else:
            verify(args.output, audio)
    except (OSError, ValueError) as exc:
        print(f"Localization: {exc}", file=sys.stderr)
        return 1
    print(f"Localization package {args.command}: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
