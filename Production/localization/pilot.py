"""Build the 42-second pilot and expose a verified, draft-only backend handoff."""

import argparse
from fractions import Fraction
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from .__main__ import build, contained, read, sha256, verify, write
from .audio import Audio, PCM, run
from .project import parse, require

HERE = Path(__file__).parent
PROJECT = HERE / "pilot.json"
VOICES = HERE / "example-voices.json"
EPISODE = "guerra-dos-emus"
DURATION = 42000
VOICE_ARGS = ("--length-scale", "0.87", "--noise-scale", "0", "--noise-w-scale", "0")
PICTURE = {"width": 1080, "height": 1920, "fps": 30, "frames": 1260}
CREDITS = {
    "me": "Video Craft, Wheatbelt sound design. Original synthesized music, wind, wheat rustle "
          "and footfall. No external recordings. Cleared for use in this pilot.",
    "en-US": "LJ Speech (public-domain recordings), Piper model trained by Bryce Beattie. "
             "https://keithito.com/LJ-Speech-Dataset/",
    "pt-BR": "Faber recordings (CC0), adapted by OHF Voice from Hi-Fi Multi-Speaker English "
             "TTS Dataset, reader 92 Cori Samuel (CC BY 4.0). Fine-tuned and used for synthetic "
             "narration, edited and mixed for this pilot. https://www.openslr.org/109/ "
             "https://creativecommons.org/licenses/by/4.0/",
}
SOURCES = {
    "research.json": "0330ba70a4d0d144026c9771bac55ffbc67e604ad299784437fc98020c0820a2",
    "script.json": "11424b132b2167da409b0286965d668e1453d215bb3f7ce2bbc914e78a7b875a",
    "emu-treatment.md": "24f5474fb894fe4a49e28447077d1bba8545a45bd21411464982a7215064e728",
}


def make_me(audio, path):
    # Seeded sources and timed envelopes. Effects start at 1.45 s and 2.12 s.
    sources = (
        "aevalsrc=0.024*(sin(2*PI*98*t)+0.35*sin(2*PI*147*t))*"
        "(0.75+0.25*sin(2*PI*0.12*t)):s=48000:d=42",
        "anoisesrc=color=pink:amplitude=0.12:sample_rate=48000:duration=42:seed=1932",
        "anoisesrc=color=white:amplitude=0.23:sample_rate=48000:duration=0.6:seed=145",
        "anoisesrc=color=brown:amplitude=0.6:sample_rate=48000:duration=0.2:seed=212",
    )
    inputs = [item for source in sources for item in ("-f", "lavfi", "-i", source)]
    filters = (
        "[0:a]afade=d=0.5,afade=t=out:st=39:d=3[music];"
        "[1:a]highpass=f=100,lowpass=f=750,afade=d=0.4,afade=t=out:st=40:d=2[wind];"
        "[2:a]bandpass=f=2100:width_type=h:w=2100,afade=d=0.04,"
        "afade=t=out:st=0.12:d=0.48,adelay=1450[rustle];"
        "[3:a]highpass=f=42,lowpass=f=230,afade=d=0.012,"
        "afade=t=out:st=0.032:d=0.168,adelay=2120[step];"
        "[music][wind][rustle][step]amix=inputs=4:duration=first:normalize=0"
    )
    audio.ff("-loglevel", "error", *inputs, "-filter_complex", filters, *PCM, path)
    require(audio.levels(path)["integrated_lufs"] is not None, "Silent pilot M&E")


def master_record(master, ffprobe):
    if master is None:
        return {"status": "pending", "expected": PICTURE}
    require(ffprobe is not None, "Supply FFprobe to verify the visual master")
    digest = sha256(master)
    result = run([str(ffprobe), "-v", "error", "-count_frames", "-show_entries",
                  "stream=codec_type,width,height,avg_frame_rate,r_frame_rate,"
                  "nb_read_frames,start_pts,duration_ts,time_base:format=duration",
                  "-of", "json", str(master.resolve())])
    info = json.loads(result.stdout)
    streams = info["streams"]
    video = [stream for stream in streams if stream["codec_type"] == "video"]
    require(len(streams) == len(video) == 1, "Expected a single picture-only master stream")
    stream = video[0]
    time_base = Fraction(stream.get("time_base", "0"))
    require(stream.get("width") == PICTURE["width"] and stream.get("height") == PICTURE["height"]
            and stream.get("avg_frame_rate") == stream.get("r_frame_rate") == "30/1"
            and stream.get("nb_read_frames") == str(PICTURE["frames"])
            and stream.get("start_pts") == 0
            and time_base * stream.get("duration_ts", 0) == 42
            and Fraction(info["format"]["duration"]) == 42,
            "Master differs from the 42-second portrait timeline")
    result = run([str(ffprobe), "-v", "error", "-select_streams", "v:0", "-show_frames",
                  "-show_entries", "frame=best_effort_timestamp", "-of", "json",
                  str(master.resolve())])
    frames = json.loads(result.stdout)["frames"]
    require(not result.stderr and len(frames) == PICTURE["frames"] and all(
        frame.get("best_effort_timestamp", -1) * time_base == Fraction(index, PICTURE["fps"])
        for index, frame in enumerate(frames)
    ), "Master frames differ from the constant-rate timeline")
    require(sha256(master) == digest, "Master changed during verification")
    return {"status": "technical-match", "expected": PICTURE, "sha256": digest}


def handoff(root, audio, master=None, ffprobe=None):
    """Validate the package and return the paths and hashes the backend can ingest."""
    verify(root, audio)
    manifest_path = contained(root, "manifest.json")
    manifest = read(manifest_path)
    project_data = read(contained(root, "project.json"))
    project = parse(project_data)
    models = read(VOICES)
    require(project_data == read(PROJECT) and project.duration_ms == DURATION
            and manifest["me_kind"] == "provided", "Expected the full pilot with originating M&E")
    me = contained(root, "me.wav")
    with TemporaryDirectory(dir=root.parent) as temp:
        scratch = Path(temp)
        make_me(audio, scratch / "me.wav")
        require(sha256(scratch / "me.wav") == sha256(me), "M&E differs from the original recipe")
        for language, record in manifest["locales"].items():
            provenance = {key: value for key, value in models[language].items()
                          if key not in ("model", "config")}
            require(record["voice_kind"] == "piper" and record["voice_provenance"] == provenance,
                    "Missing verified pilot voice provenance")
            mix = f"{language}/mix.wav"
            audio.mix(contained(root, f"{language}/voice.wav"), me, scratch / "sum.wav",
                      scratch / "mix.wav", DURATION)
            require(sha256(scratch / "mix.wav") == manifest["sha256"][mix],
                    "Mix differs from the verified stems")

    def asset(name):
        return {"path": name, "sha256": manifest["sha256"][name]}

    return {
        "schema_version": "1", "episode_id": EPISODE, "status": "draft",
        "qa_status": "pending", "human_listening": "pending",
        "duration_ms": DURATION, "timeline": manifest["timeline"], "primary": manifest["primary"],
        "piper_args": list(VOICE_ARGS),
        "source_sha256": SOURCES, "credits": CREDITS, "master": master_record(master, ffprobe),
        "package_manifest": {"path": "manifest.json", "sha256": sha256(manifest_path)},
        "me": asset("me.wav"),
        "locales": {
            language: {"status": "draft", **{role: asset(f"{language}/{name}") for role, name in (
                ("mix", "mix.wav"), ("voice", "voice.wav"), ("srt", "captions.srt"),
                ("vtt", "captions.vtt"), ("metadata", "metadata.json"))}}
            for language in project.locales
        },
    }


def build_pilot(args, audio):
    require(read(args.voices) == read(VOICES), "Use the pinned pilot voice specifications")
    target = args.output.resolve()
    require(not args.output.is_symlink() and not target.exists(), "Output must be a new directory")
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as temp:
        scratch = Path(temp)
        me = scratch / "original.wav"
        make_me(audio, me)
        package = scratch / "package"
        build(argparse.Namespace(project=PROJECT, output=package, me=me, fixture=False,
                                 voices=args.voices, piper=args.piper.resolve()), audio,
              voice_args=VOICE_ARGS)
        write(package / "handoff.json", handoff(package, audio))
        package.rename(target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", type=Path, required=True)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("build")
    create.add_argument("output", type=Path)
    create.add_argument("--voices", type=Path, required=True)
    create.add_argument("--piper", type=Path, required=True)
    check = commands.add_parser("verify")
    check.add_argument("output", type=Path)
    check.add_argument("--master", type=Path)
    check.add_argument("--ffprobe", type=Path)
    args = parser.parse_args()
    audio = Audio(args.ffmpeg.resolve())
    try:
        if args.command == "build":
            build_pilot(args, audio)
        else:
            expected = handoff(args.output.resolve(), audio)
            recorded = read(contained(args.output, "handoff.json"))
            legacy = {"status": "pending", "reason": "Commercial voice chain unverified"}
            locales = recorded.get("locales") if isinstance(recorded, dict) else None
            if isinstance(locales, dict) and locales.get("es-419") == legacy:
                del locales["es-419"]
            require(recorded == expected, "Stale pilot handoff")
            if args.master:
                expected["master"] = master_record(args.master, args.ffprobe)
            print(json.dumps(expected, ensure_ascii=True, indent=2))
    except (OSError, ValueError, KeyError) as exc:
        print(f"Pilot localization: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
