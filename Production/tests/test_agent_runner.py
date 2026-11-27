import tempfile, unittest, sys
from pathlib import Path
from orchestrator.agent_runner import run_stage,context
from orchestrator.pipeline import status
from orchestrator.state_manager import save
class RunnerTest(unittest.TestCase):
    def test_worker(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);save(root/"brief.json",{"episode_id":"fixture"})
            worker="import json,sys; c=json.load(sys.stdin); print(json.dumps(dict(schema_version='0.1',episode_id=c['inputs']['brief.json']['episode_id'],stage=c['stage'],status='blocked',inputs=[],outputs=[],blockers=['fixture only'],notes=[])))"
            self.assertEqual(run_stage(root,"content-research",[sys.executable,"-c",worker], retries=3),"blocked")
            self.assertEqual(status(root)["script-engine"],"waiting")
            self.assertIn("agent_finished",(root/"events.jsonl").read_text())
            self.assertNotIn("agent_retry",(root/"events.jsonl").read_text())
    def test_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);save(root/"brief.json",{"episode_id":"fixture"})
            with self.assertRaises(Exception):run_stage(root,"content-research",[sys.executable,"-c","print('invalid')"])
            self.assertEqual(status(root)["content-research"],"available")
            self.assertIn("agent_failed",(root/"events.jsonl").read_text())
if __name__=="__main__":unittest.main()
