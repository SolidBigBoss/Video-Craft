import json
import os
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from Dashboard.__main__ import parse_args
from Dashboard.planning import DECISIONS, LIMIT, ROADMAP, decisions, planning_snapshot, read_document
from Dashboard.status import BATCH_009_TASKS, development_status


class PlanningTests(unittest.TestCase):
    def setUp(self):
        fixture = TemporaryDirectory(dir=Path(__file__).resolve().parents[1])
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name)
        self.config = parse_args(["--source-root", str(self.root)])
        self.root.joinpath(*DECISIONS[:-1]).mkdir(parents=True)
        self.row = dict(id="DEC-001", date="2026-11-29", source="coordenação", request="Revisar áudio",
                        decision="<img src=x>", rationale="Revisão pública", status="planned",
                        evidence=["../not-a-link", "docs/development/README.md"], alternatives=[], next="Testar")

    def write(self, parts, data):
        self.root.joinpath(*parts).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8-sig")

    def test_missing_documents_are_not_backfilled_from_dashboard_worktree(self):
        data = planning_snapshot(self.config)
        self.assertEqual(data["decisions"], {"state": "missing", "path": "/".join(DECISIONS)})
        self.assertEqual(data["roadmap"]["state"], "missing")

    def test_utf8_staleness_and_text_stays_data(self):
        self.write(DECISIONS, {"schema_version": 1, "entries": [self.row]})
        for today, state in [(date(2026, 12, 6), "available"), (date(2026, 12, 7), "stale")]:
            result = read_document(self.root, DECISIONS, decisions, 7, today)
            self.assertEqual(result["state"], state)
            self.assertEqual(result["document"]["entries"], [self.row])

    def test_invalid_documents_hide_contents_independently(self):
        self.write(ROADMAP, {"schema_version": 1, "as_of": "2026-11-29", "milestones": [], "tasks": []})
        path = self.root.joinpath(*DECISIONS)
        for raw in (b"x" * (LIMIT + 1), b"\xff", b'{"schema_version":1,"schema_version":1,"entries":[]}',
                    b'{"schema_version":true,"entries":[]}', b'{"schema_version":1,"entries":[[1]]}'):
            with self.subTest(size=len(raw), head=raw[:40]):
                path.write_bytes(raw)
                self.assertEqual(planning_snapshot(self.config)["decisions"], {
                    "path": "/".join(DECISIONS), "state": "invalid"})
        self.write(DECISIONS, {"schema_version": 1, "entries": [self.row | {"raw_prompt": "hidden"}]})
        data = planning_snapshot(self.config)
        self.assertEqual(data["decisions"]["state"], "invalid")
        self.assertIn("document", data["roadmap"])

    def test_reject_hardlink_to_arbitrary_file(self):
        other = self.root / "other.json"
        other.write_text('{"schema_version":1,"entries":[]}', encoding="utf-8")
        os.link(other, self.root.joinpath(*DECISIONS))
        self.assertEqual(planning_snapshot(self.config)["decisions"]["state"], "invalid")

    def test_roadmap_dependencies_and_legacy_optional_fields(self):
        task = dict(id="VC-009-DASH", agent="dashboard", title="Painel", state="planned", acceptance="Testar")
        milestone = dict(id="M01", title="Visibilidade", tasks=[task["id"]], status="planned", depends_on=[])
        roadmap = dict(schema_version=1, as_of="2026-11-29", tasks=[task], milestones=[milestone])
        self.write(ROADMAP, roadmap)
        self.assertEqual(planning_snapshot(self.config)["roadmap"]["document"], roadmap)
        self.write(ROADMAP, roadmap | {"tasks": [task | {"depends_on": ["../secrets"]}]})
        self.assertEqual(planning_snapshot(self.config)["roadmap"]["state"], "invalid")
        self.write(ROADMAP, roadmap | {"tasks": []})
        self.assertEqual(planning_snapshot(self.config)["roadmap"]["state"], "invalid")

    def test_batch_009_and_legacy_launcher_mapping(self):
        production = self.root / "Production"
        production.mkdir()
        agents = [("dashboard", "codex-dashboard"), ("backend", "codex-development"), ("audio", "codex-audio")]
        records = [
            dict(agent=agent, batch=batch, branch="feature/dev", pid=123, started_at="2026-11-29T16:00:00Z",
                 log_name=f"{prefix}-{batch}.log") | ({"task_id": task} if task else {})
            for batch, tasks in (("009", ["VC-009-DASH", "VC-009", None]), ("006", ["VC-003", "VC-004", "VC-006"]))
            for (agent, prefix), task in zip(agents, tasks)
        ]
        (production / "development-runs.jsonl").write_text(
            "".join(json.dumps(record) + "\n" for record in records), encoding="utf-8")
        data = development_status(self.root, 60)
        current, legacy = data["batches"]
        self.assertEqual({key: entry["roadmap_task"] for key, entry in current["agents"].items()}, BATCH_009_TASKS)
        self.assertEqual(legacy["agents"]["dashboard"]["roadmap_task"], "VC-003")
        self.assertEqual(legacy["agents"]["backend"]["roadmap_task"], "VC-004")
        self.assertEqual(legacy["agents"]["audio"]["roadmap_task"], "VC-006")
