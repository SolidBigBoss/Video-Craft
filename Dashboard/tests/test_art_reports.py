import os
import tempfile
import unittest
from pathlib import Path

from Dashboard.__main__ import parse_args
from Dashboard.status import development_status


class ArtReportsTests(unittest.TestCase):
    def test_fixed_metadata_without_runs_and_opt_in_fallback(self):
        with tempfile.TemporaryDirectory() as folder:
            studio = Path(folder)
            source = studio / "Video Craft"
            relative = Path("docs/development/reports")
            own = source / relative
            sibling = studio / "Video Craft Art" / relative
            own.mkdir(parents=True)
            sibling.mkdir(parents=True)
            (own / "ART-BATCH-011-REPORT.md").write_text("Revisão pendente", encoding="utf-8")
            (sibling / "ART-BATCH-012-REPORT.md").write_text("Private test marker", encoding="utf-8")
            (sibling / "OTHER.md").write_text("Another test marker", encoding="utf-8")
            self.assertFalse(parse_args(["--source-root", str(source)]).include_art_worktree)
            config = parse_args(["--source-root", str(source), "--include-art-worktree"])
            self.assertEqual(development_status(source, 3600)["art_reports"]["012"]["state"], "missing")
            result = development_status(config.source_root, 3600, config.include_art_worktree)
            self.assertEqual(result["batches"], [])
            self.assertEqual(set(result["art_reports"]), {"011", "012"})
            self.assertEqual(result["art_reports"]["011"]["location"], "source")
            self.assertEqual(result["art_reports"]["012"]["location"], "art-worktree")
            self.assertEqual(result["art_reports"]["012"]["state"], "available")
            self.assertNotIn("test marker", str(result))
            self.assertNotIn(str(studio), str(result))
            (own / "ART-BATCH-012-REPORT.md").write_bytes(b"\xff")
            result = development_status(source, 3600, True)
            self.assertEqual(result["art_reports"]["012"]["state"], "invalid")

    def test_linked_worktree_report_is_unavailable(self):
        with tempfile.TemporaryDirectory() as folder:
            studio = Path(folder)
            source = studio / "Video Craft"
            source.mkdir()
            sibling = studio / "Video Craft Art/docs/development/reports"
            sibling.mkdir(parents=True)
            private = studio / "private.txt"
            private.write_text("private fixture", encoding="utf-8")
            os.link(private, sibling / "ART-BATCH-012-REPORT.md")
            reports = development_status(source, 3600, True)["art_reports"]
            self.assertEqual(reports["012"]["state"], "unknown")
            self.assertNotIn("private fixture", str(reports))
