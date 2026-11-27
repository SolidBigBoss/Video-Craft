import http.client
import json
import tempfile
import unittest
from pathlib import Path
from threading import Thread
from unittest.mock import patch

from Dashboard.__main__ import DashboardServer, parse_args
from Dashboard.status import pilot_review_status
from Production.quality_assurance import package as qa


class PilotReviewTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent)
        self.addCleanup(temp.cleanup)
        self.source = Path(temp.name) / "source"
        self.review = Path(temp.name) / "review"
        self.batch = self.source.joinpath(*qa.EPISODE, qa.BATCH)
        self.report = self.review.joinpath(*qa.REPORT_PARTS)
        self.report.parent.mkdir(parents=True)
        assets = {}
        for name, role in qa.inventory().items():
            asset = self.batch / name
            asset.parent.mkdir(parents=True, exist_ok=True)
            asset.write_bytes(b"fixture")
            assets[name] = {"role": role, "sha256": qa.fingerprint(asset)}
        measurements = {
            name: dict(decoded=True, seconds=seconds, width=1080, height=1920, fps=30,
                       frames=seconds * 30, video_codec="h264", audio_codec="aac" if audio else None,
                       **({"audio_hz": 48000, "audio_channels": 2} if audio else {}))
            for name, (seconds, audio) in qa.media_profiles().items()
        }
        self.data = {"schema_version": 1, "batch": "004", "episode_id": qa.EPISODE[-1],
                     "technical": "verified", "editorial": "pending", "issues": [],
                     "tools": {"ffprobe": True, "ffmpeg": True}, "assets": assets,
                     "measurements": measurements, "caption_counts": dict.fromkeys(qa.VARIANTS, 1),
                     "private": "<script>never-project</script>"}

    def save(self):
        self.report.write_text(json.dumps(self.data), encoding="utf-8")

    def test_projection_and_stale_evidence(self):
        self.assertEqual(pilot_review_status(self.source, self.review), {"state": "missing"})
        self.save()
        status = pilot_review_status(self.source, self.review)
        self.assertEqual(status["state"], "verified")
        self.assertEqual(status["editorial"], "pending")
        self.assertEqual(status["locales"], ["en-US", "pt-BR"])
        (self.batch / qa.MASTER).write_bytes(b"changed")
        self.assertEqual(pilot_review_status(self.source, self.review), {"state": "stale"})

    def test_malformed_evidence_and_extra_path(self):
        self.data["assets"]["../../auth.json"] = {}
        self.save()
        self.assertEqual(pilot_review_status(self.source, self.review), {"state": "invalid"})
        self.report.write_text('{"batch":"004","batch":"004"}', encoding="utf-8")
        self.assertEqual(pilot_review_status(self.source, self.review), {"state": "invalid"})

    def test_ephemeral_http_projects_only_safe_fields(self):
        self.save()
        config = parse_args(["--source-root", str(self.source), "--port", "0"])
        with patch("Dashboard.status.pilot_review_status", side_effect=lambda root:
                   pilot_review_status(root, self.review)), DashboardServer(config) as server:
            thread = Thread(target=server.serve_forever)
            thread.start()
            connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=10)
            try:
                connection.request("GET", "/api/status")
                response = connection.getresponse()
                body = response.read()
                self.assertEqual(response.status, 200)
                episode = json.loads(body)["episode"]
                self.assertEqual(episode["pilot_review"]["state"], "verified")
                self.assertEqual(episode["qa"], "pending")
                self.assertNotIn(b"never-project", body)
                self.assertNotIn(qa.MASTER.encode(), body)
                connection.request("GET", "/Production/logs/diagnostics/dashboard-batch-005-review.json")
                denied = connection.getresponse()
                self.assertEqual(denied.status, 404)
                denied.read()
            finally:
                connection.close()
                server.shutdown()
                thread.join()
