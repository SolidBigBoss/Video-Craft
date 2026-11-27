import tempfile, unittest
from pathlib import Path
from orchestrator.pipeline import status,submit
from orchestrator.state_manager import save
class PipelineTest(unittest.TestCase):
    def test_flow(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            save(root/"brief.json",{"episode_id":"test"})
            self.assertEqual(status(root)["content-research"],"available")
            self.assertEqual(status(root)["script-engine"],"waiting")
            data={"schema_version":"0.2","episode_id":"test","stage":"content-research","status":"ready","inputs":[],"outputs":["fixture"],"blockers":[],"notes":[],"deliverable":{"findings":"fixture"}}
            source=root/"draft.json"; save(source,data)
            submit(root,"content-research",source)
            self.assertEqual(status(root)["script-engine"],"available")
            save(root/"brief.json",{"episode_id":"test","topic":"changed"})
            self.assertEqual(status(root)["content-research"],"stale")
            self.assertEqual(status(root)["script-engine"],"waiting")
if __name__=="__main__": unittest.main()
