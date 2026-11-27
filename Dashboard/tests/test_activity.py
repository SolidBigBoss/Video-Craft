import json
import unittest
from Dashboard.activity import project_activity, clean_public_message

class AgentActivityTests(unittest.TestCase):
    def test_structured_events_and_no_reasoning(self):
        events = [
            {"type":"turn.started"},
            {"type":"item.completed","item":{"type":"reasoning","text":"PRIVATE_REASONING"}},
            {"type":"item.completed","item":{"type":"agent_message","text":"Estou verificando a timeline.\nAPI key: secret123"}},
            {"type":"item.started","item":{"type":"command_execution","command":"python -m unittest discover -s tests"}},
            {"type":"item.completed","item":{"type":"command_execution","command":"python -m unittest", "exit_code":0, "aggregated_output":"private text\nRan 12 tests in 2.1s\nOK"}},
            {"type":"item.completed","item":{"type":"file_change","changes":[{"path":"Production/tests/test_x.py"},{"path":"../private.json"},{"path":".env.json"}]}}
        ]
        projected = project_activity(("\n".join(json.dumps(e) for e in events)+"\nCODEX_EXIT=0\n").encode())
        data = json.dumps(projected, ensure_ascii=False)
        self.assertIn("timeline", data)
        self.assertIn("12 testes", data)
        self.assertIn("Production/tests/test_x.py", data)
        for secret in ("PRIVATE_REASONING", "secret123", "private text", "../private.json", ".env.json", "python -m"):
            self.assertNotIn(secret, data)
    def test_legacy_markers_only(self):
        raw = b'Agent started\nuser\nprompt private\nexec\nGet-Content private.json\n succeeded in 231ms:\nRan 5 tests in 1.0s\nOK\nCODEX_EXIT=0\n'
        data = str(project_activity(raw))
        self.assertIn("5 testes", data)
        self.assertIn("231 ms", data)
        self.assertNotIn("private", data)
    def test_bounds(self):
        self.assertLessEqual(len(project_activity(b"apply patch\n"*200)),28)
        self.assertFalse(clean_public_message("Authorization: Bearer abc"))
