import unittest
from orchestrator.monitor import format_event
class MonitorTest(unittest.TestCase):
    def test_format(self):
        line=format_event({"timestamp":"2026-11-26T20:10:29+00:00","event":"agent_finished","stage":"content-research","status":"ready"})
        self.assertIn("Pesquisa | Agente finalizado | Pronto",line)
