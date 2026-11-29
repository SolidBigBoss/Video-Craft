import io
import json
from pathlib import Path
import tempfile
import unittest
from Production.orchestrator.development_launch import log_paths, stream_stdout, append_record
from Dashboard.activity import project_activity

class DevelopmentLaunchTests(unittest.TestCase):
    def test_paths(self):
        root=Path("project")
        log,diag,registry=log_paths(root,"audio","004")
        self.assertEqual(log,root/"Production/logs/development/audio/codex-audio-004.log")
        self.assertEqual(diag.parent,root/"Production/logs/diagnostics")
        self.assertEqual(registry.name,"development-runs.jsonl")
        for agent,batch in [("other","004"),("audio","../004"),("audio","000"),("audio","0004")]:
            with self.assertRaises(ValueError):
                log_paths(root,agent,batch)
    def test_five_roles_share_registry(self):
        from Production.orchestrator.development_roles import ROLES, TASK_ID
        from Dashboard.status import LOG_PREFIXES, REPORT_PREFIXES
        self.assertIs(LOG_PREFIXES, ROLES)
        self.assertEqual(set(ROLES), {"backend", "audio", "dashboard", "art", "render"})
        self.assertEqual(set(ROLES), set(REPORT_PREFIXES))
        for agent, prefix in ROLES.items():
            log, _, _ = log_paths(Path("project"), agent, "010")
            self.assertEqual(log.name, f"{prefix}-010.log")
        self.assertTrue(TASK_ID.fullmatch("VC-010-ART"))
        self.assertFalse(TASK_ID.fullmatch("../VC-010"))
    def test_stream(self):
        events=[
            {"type":"item.completed","item":{"type":"reasoning","text":"do not store"}},
            {"type":"item.completed","item":{"type":"agent_message","text":"Validação em progresso.\nToken: secret123"}},
            {"type":"item.completed","item":{"type":"command_execution","command":"python -m unittest","exit_code":0,"aggregated_output":"Ran 8 tests in 1.0s\nOK\nprivate raw output"}},
        ]
        data=("\n".join(json.dumps(e) for e in events)+"\n").encode()
        log=io.BytesIO()
        stream_stdout(io.BytesIO(data),log)
        raw=log.getvalue()
        for text in (b"do not store",b"secret123",b"private raw output",b"python -m"):
            self.assertNotIn(text,raw)
        self.assertIn("8 testes",str(project_activity(raw)))
        self.assertIn("progresso",str(project_activity(raw)))
    def test_registry_duplicate_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            registry=Path(tmp)/"runs.jsonl"
            row={"batch":"004","agent":"audio"}
            append_record(registry,row)
            with self.assertRaises(ValueError):
                append_record(registry,row)
            self.assertEqual(len(registry.read_text().splitlines()),1)
