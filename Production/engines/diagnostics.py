"""Read-only probes for the installed native engines."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NODE = Path("tools/node-v26.13.1-win-x64/node.exe")
FFMPEG = Path("tools/ffmpeg-9.1-essentials_build/bin")
STICKMAN = Path("Stickman-Video-Director/stickman-video-director-main/skills/directing-stickman-videos")
HUASHU = Path("Huashu-Motion/huashu-motion-main")
INSTALLATIONS = {
    "stickman": (STICKMAN, Path("scripts/autopilot.mjs"), ["doctor", "--style", "B6"]),
    "huashu": (HUASHU, Path("cli/om.js"), ["doctor"]),
}
STICKMAN_CHECKS = ("node", "ffmpeg", "ffprobe", "canvas", "sharp", "fonts",
                   "b4_hook_font", "b6_python_paint_dependencies", "b6_public_caption_font",
                   "b6_complete_pack")


def doctor_checks(engine, raw):
    if engine == "stickman":
        try:
            checks = json.loads(raw)["checks"]
            return {key: checks.get(key) is True for key in STICKMAN_CHECKS}
        except (ValueError, KeyError, TypeError, AttributeError):
            return {}
    result = {}
    for line in raw.decode("utf-8", errors="replace").splitlines():
        for key, prefix in (("node", "Node "), ("ffmpeg", "FFmpeg + ffprobe"),
                            ("encoders", "encoders "), ("chrome", "Chrome")):
            if line[2:].startswith(prefix) and line[:2] in ("✓ ", "✗ "):
                result[key] = line.startswith("✓")
    return result


def native_environment(root):
    env = {key: os.environ[key] for key in ("SystemRoot", "WINDIR", "LOCALAPPDATA",
           "ProgramFiles", "ProgramFiles(x86)", "TEMP", "TMP") if key in os.environ}
    system = Path(env.get("SystemRoot", r"C:\Windows")) / "System32"
    env["PATH"] = os.pathsep.join(str(path) for path in (root / FFMPEG, root / NODE.parent, system))
    env["PATHEXT"] = ".COM;.EXE;.BAT;.CMD"
    return env


def discover(root=ROOT, *, probe=False, b6_python=Path(sys.executable)):
    reports = {}
    for engine, (directory, entrypoint, args) in INSTALLATIONS.items():
        cwd = root / directory
        required = [root / NODE, root / FFMPEG / "ffmpeg.exe",
                    root / FFMPEG / "ffprobe.exe", cwd / entrypoint]
        missing = [path.relative_to(root).as_posix() for path in required if not path.is_file()]
        if engine == "stickman" and not b6_python.is_file():
            missing.append("B6 Python executable")
        report = {"entrypoint": (directory / entrypoint).as_posix(), "missing": missing,
                  "doctor": "unavailable" if missing else "unchecked"}
        reports[engine] = report
        if missing or not probe:
            continue
        # Native doctor only needs system locations and the installed media tools.
        env = native_environment(root)
        command = [str(root / NODE), str(cwd / entrypoint), *args]
        if engine == "stickman":
            command.extend(["--python", str(b6_python.resolve())])
        try:
            with tempfile.TemporaryFile() as output:
                result = subprocess.run(command,
                                        cwd=cwd, env=env, timeout=45, check=False,
                                        stdin=subprocess.DEVNULL, stdout=output, stderr=output)
                output.seek(0)
                checks = doctor_checks(engine, output.read(64 * 1024))
        except (OSError, subprocess.TimeoutExpired) as exc:
            report["doctor"] = type(exc).__name__
        else:
            report.update(doctor="passed" if result.returncode == 0 and checks and all(checks.values()) else "failed",
                          returncode=result.returncode, checks=checks)
    return reports


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--b6-python", type=Path, default=Path(sys.executable))
    args = parser.parse_args()
    print(json.dumps(discover(probe=args.probe, b6_python=args.b6_python), indent=2))
