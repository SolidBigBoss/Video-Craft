"""Render the approved scope of the Wheatbelt study with the installed Huashu CLI."""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

PRODUCTION = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PRODUCTION))
from engines.diagnostics import FFMPEG, HUASHU, NODE, ROOT, native_environment
from orchestrator.contracts import asset_path, digest
from orchestrator.process_io import configure_stdio
from orchestrator.state_manager import save

EPISODE = "guerra-dos-emus"
VIDEO = "assets/wheatbelt-sample.mp4"


def verify_probe(probe):
    streams = probe["streams"]
    if len(streams) != 1:
        raise ValueError("Expected exactly one silent video stream")
    stream = streams[0]
    expected = {"codec_type": "video", "codec_name": "h264", "width": 1080,
                "height": 1920, "avg_frame_rate": "30/1", "nb_read_frames": "180"}
    if any(stream.get(field) != value for field, value in expected.items()):
        raise ValueError("Unexpected video stream parameters or decoded frame count")
    if float(stream["duration"]) != 6:
        raise ValueError("Unexpected video duration")


def render(project, root=ROOT):
    project = project.resolve()
    installed = root / HUASHU
    project.mkdir(parents=True)
    output = asset_path(project, VIDEO)
    output.parent.mkdir()
    vendor = project / "vendor"
    vendor.mkdir()
    shutil.copyfile(PRODUCTION / "engines/huashu/emu-sample.html", project / "index.html")
    for name in ("gsap.min.js", "GSAP-LICENSE.html", "GSAP-LICENSE.txt"):
        shutil.copyfile(installed / "templates/blank/vendor" / name, vendor / name)
    shutil.copyfile(installed / "runtime/om.js", vendor / "om.js")
    om = [str(root / NODE), str(installed / "cli/om.js")]
    check = [*om, "check", str(project), "--json"]
    encode = [*om, "render", str(project), "--silent", "--fps", "30",
              "--workers", "1", "--chunk", "15", "--format", "mp4", "--verbose", "--out", str(output)]
    probe = [str(root / FFMPEG / "ffprobe.exe"), "-v", "error", "-count_frames",
             "-show_streams", "-show_format", "-of", "json", str(output)]
    env = native_environment(root)
    for command, name, timeout in ((check, "check.json", 120), (encode, "render.log", 420),
                                   (probe, "ffprobe.json", 30)):
        with (project / name).open("wb") as log, (project / f"{name}.stderr").open("wb") as errors:
            subprocess.run(command, cwd=project, env=env, stdin=subprocess.DEVNULL,
                           stdout=log, stderr=errors, timeout=timeout, check=True)
    verify_probe(json.loads((project / "ffprobe.json").read_bytes()))
    record = {"path": VIDEO, "role": "video", "sha256": digest(output)}
    save(project / "sample-evidence.json", {"status": "draft", "engine": "Huashu",
         "playback_review": "pending", "asset": record, "commands": [check, encode, probe]})
    return record


def worker(context, workdir):
    episode = context["inputs"]["brief.json"]["episode_id"]
    if context["stage"] != "rendering-engine" or episode != EPISODE:
        raise ValueError("This composition is only for the Wheatbelt rendering-stage study")
    asset = render(workdir / "huashu")
    output = asset_path(workdir, VIDEO)
    output.parent.mkdir()
    shutil.move(workdir / "huashu" / VIDEO, output)
    return {"schema_version": "0.2", "episode_id": episode, "stage": "rendering-engine",
            "status": "draft", "inputs": [], "outputs": ["Six-second silent Huashu study"],
            "blockers": ["Full production and independent playback review pending"],
            "notes": ["Internal visual study"], "assets": [asset]}


if __name__ == "__main__":
    configure_stdio()
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample", type=Path, help="New local directory for the sample and evidence")
    args = parser.parse_args()
    if args.sample:
        print(json.dumps(render(args.sample), ensure_ascii=False))
    else:
        print(json.dumps(worker(json.load(sys.stdin), Path.cwd()), ensure_ascii=False))
