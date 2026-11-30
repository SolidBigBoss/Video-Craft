import hashlib
import http.client
from contextlib import redirect_stderr
from io import StringIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import unittest
import wave
from datetime import datetime, timezone
from unittest.mock import patch

from Dashboard.__main__ import DashboardServer, parse_args
from Dashboard.status import (MANIFEST_LIMIT, STAGES, development_status, git_status, parse_git,
                              process_status, recent, roadmap_status, sample_status, snapshot)
from Production.orchestrator.development_roles import ROLES, REPORT_PREFIXES
from Production.quality_assurance import commercial

FIXTURE_PARENT = Path(__file__).resolve().parents[1]


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=FIXTURE_PARENT)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.config = parse_args(["--source-root", str(self.root), "--channel", "channel",
                                  "--episode", "episode", "--port", "0", "--stale-after", "60"])
        self.production = self.root / "Production"
        self.episode = self.production / "channels/channel/episodes/episode"
        self.episode.mkdir(parents=True)

    def write_json(self, name, data):
        raw = json.dumps(data).encode("utf-8")
        (self.episode / name).write_bytes(raw)
        return hashlib.sha256(raw).hexdigest()

    def brief(self):
        return self.write_json("brief.json", {
            "episode_id": "episode", "channel_id": "channel", "topic": "secret-brief"
        })

    def manifest(self, stage, hashes, **fields):
        name, deps = STAGES[stage]
        data = {
            "schema_version": "0.2", "episode_id": "episode", "stage": stage,
            "status": "ready", "inputs": [], "outputs": ["secret-output"],
            "blockers": [], "notes": [],
            "dependency_hashes": {key: hashes[key] for key in ("brief.json", *(STAGES[dep][0] for dep in deps))},
        }
        hashes[name] = self.write_json(name, data | fields)

    def test_missing_and_invalid_sources(self):
        data = snapshot(self.config)
        self.assertEqual(data["episode"]["state"], "missing")
        self.assertEqual(data["events"]["state"], "missing")
        self.assertEqual(data["development"]["registry"]["state"], "missing")
        self.assertEqual(data["development"]["batches"], [])
        self.assertEqual(data["process"]["state"], "not configured")
        (self.episode / "brief.json").write_bytes(b"x" * (MANIFEST_LIMIT + 1))
        self.assertEqual(snapshot(self.config)["episode"]["state"], "unknown")

    def test_hashes_and_whitelisted_metadata(self):
        brief_hash = self.brief()
        self.manifest("content-research", {"brief.json": brief_hash}, deliverable={"findings": "secret-text"})
        (self.episode / "events.jsonl").write_text(
            '{"event":"agent_failed","timestamp":"2026-11-26T14:00:00+00:00",'
            '"stage":"content-research","error":"<script>secret-event</script>"}\n'
            'bad json\n{"event":"agent_started","timestamp":"2026-11-26T14:00:01+00:00"}',
            encoding="utf-8",
        )
        log = self.production / "codex-development.log"
        log.write_text("INFO secret-log D:/private/path\n<iframe>secret-html</iframe>", encoding="utf-8")
        os.utime(log, (1, 1))
        data = snapshot(self.config)
        self.assertEqual(data["episode"]["stages"]["content-research"], "ready")
        self.assertEqual(data["episode"]["stages"]["script-engine"], "available")
        self.assertEqual(data["events"]["items"], [{
            "event": "agent_failed", "time": "2026-11-26T14:00:00+00:00", "stage": "content-research"
        }])
        projected_log = recent(self.root, ("Production", log.name), 60)
        self.assertEqual(projected_log["state"], "stale")
        self.assertEqual(projected_log["items"], ["Log entry (message hidden)", "INFO"])
        self.assertNotIn("secret", json.dumps(projected_log))
        self.assertNotIn("secret", json.dumps(data))
        self.assertNotIn("D:/private/path", json.dumps(data))
        self.write_json("brief.json", {"episode_id": "episode", "channel_id": "channel"})
        stages = snapshot(self.config)["episode"]["stages"]
        self.assertEqual((stages["content-research"], stages["script-engine"]), ("stale", "waiting"))

    def test_legacy_schema_preserves_drafts_without_claiming_readiness(self):
        hashes = {"brief.json": self.brief()}
        for version in (1, "0.1"):
            with self.subTest(version=version):
                self.manifest("content-research", hashes, schema_version=version)
                self.assertEqual(snapshot(self.config)["episode"]["stages"]["content-research"], "invalid")
                self.manifest("content-research", hashes, schema_version=version, status="draft")
                self.assertEqual(snapshot(self.config)["episode"]["stages"]["content-research"], "draft")

    def test_media_integrity_and_qa_binding(self):
        hashes = {"brief.json": self.brief()}
        assets = self.episode / "assets"
        assets.mkdir()
        wav = assets / "test.wav"
        with wave.open(str(wav), "wb") as audio:
            audio.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
            audio.writeframes(b"\0\0" * 800)
        (assets / "test.png").write_bytes(b"character fixture")
        (assets / "test.mp4").write_bytes(b"render fixture")

        def asset(name, role):
            return {"path": "assets/" + name, "role": role,
                    "sha256": hashlib.sha256((assets / name).read_bytes()).hexdigest()}

        text = {
            "content-research": {"findings": "fatos"}, "script-engine": {"narration": "roteiro"},
            "art-direction": {"style_guide": "guia"}, "character-design": {"character_guide": "guia"},
            "storyboard-engine": {"scene_plan": "cenas"},
        }
        media = {
            "character-design": [asset("test.png", "character")],
            "audio-engine": [asset("test.wav", "narration") | {"duration_seconds": 0.1}],
            "rendering-engine": [asset("test.mp4", "video")],
        }
        for stage in STAGES:
            if stage == "quality-assurance":
                break
            self.manifest(stage, hashes, deliverable=text.get(stage, {}), assets=media.get(stage, []))

        def stages():
            return snapshot(self.config)["episode"]["stages"]

        review = {
            "deliverable": {"review": "revisão", "reviewer": "revisor"},
            "verdict": "pass", "playback_reviewed": True,
        }
        qa = "quality-assurance"
        self.manifest(qa, hashes, **review, reviewed_sha256="wrong")
        self.assertEqual(stages()[qa], "invalid")
        self.manifest(qa, hashes, **review, reviewed_sha256=media["rendering-engine"][0]["sha256"])
        self.assertEqual(stages()[qa], "ready")
        self.assertEqual(snapshot(self.config)["episode"]["qa"], "ready")
        self.assertEqual(snapshot(self.config)["episode"]["commercial_gate"]["blockers"], ["manifest-missing"])
        self.manifest("publishing", hashes, deliverable={
            "title": "Título", "description": "Descrição", "thumbnail_brief": "Capa",
        })
        (self.episode / commercial.DIRECTORY / "evidence").mkdir(parents=True)
        identity = {"episode_id": "episode", "revision": "fixture-1", "schema_version": 1}
        evidence = {}
        for domain, checks in commercial.CHECKS.items():
            proof = identity | {"reviewer": "Fixture", "inputs": hashes, "checks": {
                check: {"status": "pass", "finding": "secret-finding"} for check in checks
            }}
            if domain == "editorial":
                proof["scores"] = dict.fromkeys(commercial.WEIGHTS, 9)
            evidence[domain] = self.write_json(commercial.FILES[domain], proof)
        gate_hash = self.write_json("commercial-qa/manifest.json", identity | {"inputs": hashes, "evidence": evidence})
        self.write_json("commercial-qa/authorization.json", identity | {
            "human_reviewer": "Fixture", "decision": "approve", "finding": "secret-approval",
            "manifest_sha256": gate_hash,
        })
        gate = snapshot(self.config)["episode"]["commercial_gate"]
        self.assertEqual(gate["state"], "approved")
        self.assertNotIn("secret", json.dumps(gate))
        (assets / "test.mp4").write_bytes(b"changed render fixture")
        gate = snapshot(self.config)["episode"]["commercial_gate"]
        self.assertEqual(gate["blockers"], ["pipeline-not-ready"])
        (assets / "test.mp4").write_bytes(b"render fixture")
        narration = media["audio-engine"][0]
        for fields in ({"path": "assets/../brief.json"}, {"duration_seconds": 1}, {"sha256": "a" * 64}):
            self.manifest("audio-engine", hashes, assets=[narration | fields])
            self.assertEqual(stages()["audio-engine"], "invalid")
        wav_bytes = bytearray(wav.read_bytes())
        wav_bytes[24:28] = bytes(4)  # Invalid sample rate in the PCM WAV fixture.
        wav.write_bytes(wav_bytes)
        self.manifest("audio-engine", hashes, assets=[asset("test.wav", "narration") | {"duration_seconds": 0.1}])
        self.assertEqual(stages()["audio-engine"], "invalid")
        self.manifest("audio-engine", hashes, assets=[narration])
        wav.unlink()
        self.assertEqual(stages()["audio-engine"], "invalid")
        self.assertEqual(stages()[qa], "waiting")

    def test_batch_010_correlates_five_roles_with_tasks_logs_and_reports(self):
        registry = self.production / "logs/development/development-runs.jsonl"
        registry.parent.mkdir(parents=True)
        reports = self.root / "docs/development/reports"
        reports.mkdir(parents=True)
        start = datetime.now(timezone.utc).isoformat()
        rows = []
        for index, (agent, prefix) in enumerate(ROLES.items(), 1):
            log_name = f"{prefix}-010.log"
            rows.append({"agent": agent, "batch": "010", "branch": f"feature/{agent}",
                         "pid": index, "started_at": start, "log_name": log_name,
                         "task_id": f"VC-010-{agent.upper()}"})
            log_directory = registry.parent / agent
            log_directory.mkdir()
            (log_directory / log_name).write_text("CODEX_EXIT=0\n" if index == 1 else "INFO progresso\n",
                                                  encoding="utf-8")
            (reports / f"{REPORT_PREFIXES[agent]}-BATCH-010-REPORT.md").write_text("# Evidência\n",
                                                                               encoding="utf-8")
        registry.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
        with patch("Dashboard.status.inspect_process", return_value={"state": "running", "started": start}):
            data = development_status(self.root, 60)
        self.assertEqual(data["registry"]["invalid_records"], 0)
        self.assertEqual(data["current_batch"], "010")
        agents = data["batches"][0]["agents"]
        self.assertEqual(set(agents), set(ROLES))
        for row in rows:
            agent = row["agent"]
            self.assertEqual(agents[agent]["roadmap_task"], row["task_id"])
            self.assertEqual(agents[agent]["report"]["name"], f"{REPORT_PREFIXES[agent]}-BATCH-010-REPORT.md")
            self.assertEqual(agents[agent]["process"], "finished" if row["pid"] == 1 else "observed")

    def test_run_metadata_and_exit_projection(self):
        registry = self.production / "development-runs.jsonl"
        start = datetime.now(timezone.utc).isoformat()
        row = {"agent": "audio", "batch": "003", "branch": "feature/multilingual-audio",
               "pid": 12345, "started_at": start, "log_name": "codex-audio-003.log"}
        old = row | {"batch": "002", "log_name": "codex-audio-002.log"}
        invalid = [
            row | {"pid": True}, row | {"log_name": "../secret"}, row | {"branch": "feature/secret"},
            row | {"started_at": "2026-11-26"}, row | {"extra": "secret"},
            row | {"batch": "0003"}, row | {"batch": 3}, row | {"batch": "000"},
            row | {"batch": "００３"}, row | {"agent": ["audio"]}, row | {"task_id": "<script>"},
            row | {"log_name": "codex-dashboard-003.log"},
        ]
        registry.write_bytes(b"".join(json.dumps(record).encode() + b"\n" for record in [row, old, *invalid]))
        log = self.production / row["log_name"]

        def current(data):
            return data["batches"][0]["agents"]["audio"]

        with patch("Dashboard.status.inspect_process", return_value={
            "state": "running", "started": start, "exe": "secret"
        }) as inspect:
            log.write_bytes(b"INFO <script>secret</script>\nCODEX_EXIT=0")
            data = development_status(self.root, 60)
            self.assertEqual(data["registry"]["invalid_records"], len(invalid))
            self.assertEqual([batch["number"] for batch in data["batches"]], ["003", "002"])
            inspect.assert_called_once_with(12345)
            self.assertEqual(current(data)["process"], "observed")
            self.assertNotIn("exit_code", current(data)["log"])
            log.write_bytes(b"INFO secret\r\nCODEX_EXIT=0\r\n")
            data = development_status(self.root, 60)
            self.assertEqual(current(data)["process"], "finished")
            self.assertEqual(current(data)["log"]["exit_code"], 0)
            self.assertIsNotNone(current(data)["finished_at"])
            self.assertEqual(current(data)["report"]["state"], "unavailable")
            self.assertNotIn("secret", json.dumps(data))
            os.utime(log, (1, 1))
            self.assertIsNone(current(development_status(self.root, 60))["finished_at"])
        with registry.open("ab") as stream:
            stream.write(json.dumps(row).encode() + b"\n")
        data = development_status(self.root, 60)
        self.assertIsNone(current(data)["run"])
        self.assertIsNotNone(data["batches"][1]["agents"]["audio"]["run"])

    def test_future_batches_and_fixed_report(self):
        records = [
            {"agent": "backend", "batch": batch, "branch": "feature/work",
             "pid": 1, "started_at": "2026-11-26T14:00:00Z",
             "log_name": f"codex-development-{batch}.log", "task_id": "VC-007"}
            for batch in ("1000", "999", "003")
        ]
        registry = self.production / "development-runs.jsonl"
        registry.write_bytes(b"\n" * 70000 + b"".join(json.dumps(row).encode() + b"\n" for row in records)
                             + b'{"agent":')
        report = self.root / "DEVELOPMENT-BATCH-1000-REPORT.md"
        report.write_text("<script>private report</script>", encoding="utf-8")
        data = development_status(self.root, 60)
        self.assertEqual(data["current_batch"], "1000")
        self.assertEqual([batch["number"] for batch in data["batches"]], ["1000", "999", "003"])
        self.assertEqual(data["registry"]["invalid_records"], 1)
        entry = data["batches"][0]["agents"]["backend"]
        self.assertEqual(entry["run"]["task_id"], "VC-007")
        self.assertEqual(entry["report"]["state"], "available")
        self.assertIsNone(entry["finished_at"])
        self.assertNotIn("private report", json.dumps(data))
        report.write_bytes(b"\xff")
        self.assertEqual(development_status(self.root, 60)["batches"][0]["agents"]["backend"]["report"]["state"], "invalid")

    def test_roadmap_projects_metadata_only(self):
        roadmap = self.production / "roadmap-production.md"
        self.assertEqual(roadmap_status(self.root)["state"], "missing")
        roadmap.write_text("# <script>private</script> — 2026-11-27\n<img>", encoding="utf-8")
        data = roadmap_status(self.root)
        self.assertEqual(data["revision"], "2026-11-27")
        self.assertEqual(set(data), {"state", "modified", "revision"})

    def test_fixed_sample_validates_asset_without_promoting_qa(self):
        parts = ("Production", "channels", "channel", "episodes", "episode")
        sample = self.episode / "outputs/pilot-batch-003/review"
        sample.mkdir(parents=True)
        video = sample / "wheatbelt-review.mp4"
        video.write_bytes(b"sample fixture")
        (sample / "evidence.json").write_text(json.dumps({
            "status": "draft", "artifacts": [{
                "path": video.name, "sha256": hashlib.sha256(video.read_bytes()).hexdigest(),
            }],
        }), encoding="utf-8")
        (sample / "ffprobe.json").write_text(json.dumps({"streams": [{
            "codec_type": "video", "duration": "6.000000", "r_frame_rate": "30/1",
            "width": 1080, "height": 1920,
        }], "format": {"size": str(video.stat().st_size)}}), encoding="utf-8")
        self.assertEqual(sample_status(self.root, parts), {
            "state": "available", "seconds": 6, "width": 1080, "height": 1920, "fps": 30,
        })
        self.assertEqual(snapshot(self.config)["episode"]["qa"], "pending")
        video.write_bytes(b"changed bytes!")
        self.assertEqual(sample_status(self.root, parts)["state"], "invalid")

    def test_tail_discards_partial_prefix_and_caps_rows(self):
        log = self.production / "codex-development.log"
        log.write_text("X" * 70000 + "ERROR hidden\n" + "INFO fixture\n" * 25 + "WARN final\n",
                       encoding="utf-8")
        items = recent(self.root, ("Production", log.name), 60)["items"]
        self.assertEqual(items, ["WARN"] + ["INFO"] * 19)

    def test_file_and_directory_links_are_rejected(self):
        outside = self.root / "outside"
        outside.mkdir()
        secret = outside / "secret"
        secret.write_text("ERROR secret", encoding="utf-8")
        try:
            (self.production / "codex-development.log").symlink_to(secret)
        except OSError:
            if os.name != "nt":
                raise
            # Directory junction creation on Windows does not require symlink privileges.
            self.episode.rmdir()
            subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(self.episode), str(outside)],
                           check=True, stdout=subprocess.DEVNULL)
            self.assertEqual(snapshot(self.config)["episode"]["state"], "unknown")
        else:
            self.assertEqual(recent(self.root, ("Production", "codex-development.log"), 60)["state"], "unknown")

    def test_hardlinked_registry_and_report_are_rejected(self):
        outside = self.root / "outside.md"
        outside.write_bytes(b"INFO private\n")
        registry = self.production / "development-runs.jsonl"
        os.link(outside, registry)
        self.assertEqual(development_status(self.root, 60)["registry"]["state"], "unknown")
        registry.unlink()
        record = {"agent": "backend", "batch": "003", "branch": "feature/pilot",
                  "pid": 1, "started_at": "2026-11-26T14:00:00Z",
                  "log_name": "codex-development-003.log"}
        registry.write_bytes(json.dumps(record).encode() + b"\n")
        os.link(outside, self.production / record["log_name"])
        os.link(outside, self.root / "PILOT-BATCH-003-REPORT.md")
        entry = development_status(self.root, 60)["batches"][0]["agents"]["backend"]
        self.assertEqual(entry["log"]["state"], "unknown")
        self.assertEqual(entry["report"]["state"], "unknown")

    def test_invalid_ids(self):
        for flag, value in [("--episode", "../secret"), ("--channel", "a/b"), ("--episode", "a" * 65)]:
            with self.subTest(value=value), redirect_stderr(StringIO()), self.assertRaises(SystemExit):
                parse_args([flag, value])

    def test_http_reads_only_loopback_and_allowlisted_routes(self):
        with DashboardServer(self.config) as server:
            self.assertEqual(server.server_address[0], "127.0.0.1")
            thread = Thread(target=server.serve_forever)
            thread.start()
            try:
                with_connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=10)
                self.addCleanup(with_connection.close)

                def request(method, url, headers=None):
                    with_connection.request(method, url, headers=headers or {})
                    response = with_connection.getresponse()
                    return response, response.read()

                response, body = request("GET", "/")
                self.assertEqual(response.status, 200)
                self.assertIn(b"Video Craft", body)
                self.assertIn("frame-ancestors 'none'", response.getheader("Content-Security-Policy"))
                for asset in ("/dashboard.css", "/dashboard.js"):
                    self.assertEqual(request("GET", asset)[0].status, 200)
                response, body = request("GET", "/api/status")
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader("Cache-Control"), "no-store")
                self.assertEqual(json.loads(body)["episode"]["id"], "episode")
                response, body = request("GET", "/api/planning")
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader("Cache-Control"), "no-store")
                self.assertEqual(json.loads(body)["decisions"]["state"], "missing")
                self.assertEqual(request("HEAD", "/api/planning")[1], b"")
                self.assertEqual(request("GET", "/api/planning?path=../../README.md")[0].status, 404)
                self.assertEqual(request("GET", "/api/planning", {"Host": "rebound.example"})[0].status, 403)
                self.assertEqual(request("GET", "/api/planning", {"Sec-Fetch-Site": "same-site"})[0].status, 403)
                self.assertEqual(request("POST", "/api/planning")[0].status, 405)
                self.assertEqual(request("HEAD", "/")[1], b"")
                self.assertEqual(request("GET", "/api/status?path=x")[0].status, 404)
                self.assertEqual(request("GET", "/../README.md")[0].status, 404)
                self.assertEqual(request("GET", "/", {"Host": "rebound.example"})[0].status, 403)
                self.assertEqual(request("GET", "/", {"Sec-Fetch-Site": "cross-site"})[0].status, 403)
                self.assertEqual(request("POST", "/api/status")[0].status, 405)
            finally:
                server.shutdown()
                thread.join()


class GitTests(unittest.TestCase):
    def test_porcelain_projection(self):
        result = parse_git(b"# branch.head feature/local-dashboard\x00# branch.oid " + b"a" * 40
                           + b"\x001 MM secret-file\x00? another-secret\x00u UU private-file\x00")
        self.assertEqual(result["branch"], "feature/local-dashboard")
        self.assertEqual(result["commit"], "a" * 40)
        self.assertEqual(result["changes"], dict(staged=1, unstaged=1, untracked=1, conflicts=1))
        self.assertNotIn("secret", json.dumps(result))
        self.assertIsNone(parse_git(b"# branch.head ghp_secret\x00")["branch"])

    @unittest.skipUnless(shutil.which("git"), "Git is required for the fixture repository")
    def test_real_git_status_does_not_write_index(self):
        with tempfile.TemporaryDirectory(dir=FIXTURE_PARENT) as directory:
            root = Path(directory)

            def git(*args):
                subprocess.run(["git", "-C", directory, *args], check=True, capture_output=True)

            git("init", "-b", "main")
            tracked = root / "tracked.txt"
            tracked.write_text("base", encoding="utf-8")
            git("add", "tracked.txt")
            # Use an object and direct ref for the fixture, without creating a Git commit.
            tracked.write_text("changed", encoding="utf-8")
            (root / "untracked.txt").touch()
            index = root / ".git/index"
            before = (index.read_bytes(), index.stat().st_mtime_ns)
            data = git_status(root)
            self.assertEqual(data["branch"], "main")
            self.assertIsNone(data["commit"])
            self.assertEqual(data["changes"], dict(staged=1, unstaged=1, untracked=1, conflicts=0))
            self.assertEqual((index.read_bytes(), index.stat().st_mtime_ns), before)
            git("config", "filter.fixture.clean", "unexpected-command")
            self.assertEqual(git_status(root)["state"], "unknown")


@unittest.skipUnless(os.name == "nt", "Windows process inspection")
class ProcessTests(unittest.TestCase):
    def test_current_process_matches_executable(self):
        # On Windows the venv launcher spawns the base interpreter with a separate PID.
        executable = Path(sys._base_executable).resolve()
        self.assertEqual(process_status(os.getpid(), executable)["state"], "running")
        launcher = Path(sys.executable).resolve()
        if launcher != executable:
            self.assertEqual(process_status(os.getpid(), launcher)["state"], "different process")
            with subprocess.Popen([str(launcher), "-I", "-B", "-c", "input()"], stdin=subprocess.PIPE) as child:
                self.assertEqual(process_status(child.pid, launcher)["state"], "running")
                child.communicate(b"\n", timeout=5)
        self.assertEqual(process_status(os.getpid(), executable.with_name("different.exe"))["state"],
                         "different process")
        self.assertEqual(process_status(2**31 - 1, executable)["state"], "not running")


if __name__ == "__main__":
    unittest.main()
