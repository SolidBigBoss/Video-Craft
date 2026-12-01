import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from Production.orchestrator.agent_registry import STAGES
from Production.quality_assurance import commercial


class CommercialGateTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.folder = self.root / commercial.DIRECTORY
        (self.folder / "evidence").mkdir(parents=True)
        self.inputs = {name: "a" * 64 for name, _ in STAGES.values()} | {"brief.json": "b" * 64}
        self.stages = dict.fromkeys(STAGES, "ready")
        self.identity = {"schema_version": 1, "episode_id": "fixture", "revision": "r1"}
        self.proofs = {
            domain: self.identity | {"inputs": self.inputs, "reviewer": "Test reviewer",
                                    "checks": {key: {"status": "pass", "finding": "Synthetic fixture"}
                                               for key in checks}}
            for domain, checks in commercial.CHECKS.items()
        }
        self.proofs["editorial"]["scores"] = dict.fromkeys(commercial.WEIGHTS, 8.5)

    def write(self, path, data):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        (self.root / path).write_bytes(raw)
        return hashlib.sha256(raw).hexdigest()

    def prepare(self, decision=None):
        evidence = {domain: self.write(commercial.FILES[domain], proof)
                    for domain, proof in self.proofs.items()}
        checksum = self.write("commercial-qa/manifest.json",
                              self.identity | {"inputs": self.inputs, "evidence": evidence})
        if decision:
            self.write("commercial-qa/authorization.json", self.identity | {
                "decision": decision, "human_reviewer": "Revisão humana",
                "finding": "Fixture privada", "manifest_sha256": checksum,
            })
        return checksum

    def gate(self):
        return commercial.evaluate(self.root, "fixture", self.stages, self.inputs)

    def test_absent_pending_approved_and_rejected(self):
        self.assertEqual(self.gate()["state"], "pending")
        self.prepare()
        result = self.gate()
        self.assertEqual(result["score"], 8.5)
        self.assertEqual(result["blockers"], ["authorization-pending"])
        checksum = self.prepare("approve")
        result = self.gate()
        self.assertEqual(result["state"], "approved")
        self.assertEqual(result["revision"], "r1")
        self.assertEqual(result["manifest_sha256"], checksum)
        self.assertNotIn("Fixture privada", str(result))
        self.prepare("reject")
        self.assertEqual(self.gate()["blockers"], ["authorization-rejected"])

    def test_technical_factual_rights_and_editorial_checks_block_independently(self):
        for domain, checks in commercial.CHECKS.items():
            with self.subTest(domain=domain):
                record = self.proofs[domain]["checks"][checks[0]]
                record["status"] = "fail"
                self.prepare("approve")
                self.assertEqual(self.gate()["blockers"], [f"{domain}-{checks[0]}"])
                record["status"] = "pass"

    def test_rubric_floor_threshold_and_invalid_numbers(self):
        for scores, blocker in [
            (dict.fromkeys(commercial.WEIGHTS, 8.49), "editorial-rubric"),
            (dict.fromkeys(commercial.WEIGHTS, 10) | {"originality": 6.99}, "editorial-rubric"),
            (dict.fromkeys(commercial.WEIGHTS, 10) | {"originality": float("nan")}, "editorial-evidence-invalid"),
            (dict.fromkeys(commercial.WEIGHTS, 10) | {"originality": True}, "editorial-evidence-invalid"),
        ]:
            self.proofs["editorial"]["scores"] = scores
            self.prepare("approve")
            self.assertEqual(self.gate()["blockers"], [blocker])
        self.proofs["editorial"]["scores"] = dict.fromkeys(commercial.WEIGHTS, 10) | {"originality": 7}
        self.prepare("approve")
        self.assertEqual(self.gate()["score"], 9.85)
        self.assertEqual(self.gate()["state"], "approved")

    def test_changed_evidence_pipeline_or_authorization_binding(self):
        self.prepare("approve")
        self.stages["quality-assurance"] = "waiting"
        self.assertEqual(self.gate()["blockers"], ["pipeline-not-ready"])
        self.stages["quality-assurance"] = "ready"
        self.inputs["qa.json"] = "c" * 64
        self.assertEqual(self.gate()["blockers"], ["pipeline-revision-mismatch"])
        self.inputs["qa.json"] = "a" * 64
        self.proofs["rights"]["checks"]["asset_and_voice_inventory"]["finding"] = "Updated"
        self.write(commercial.FILES["rights"], self.proofs["rights"])
        self.assertEqual(self.gate()["blockers"], ["rights-hash-mismatch"])
        changed = self.prepare()
        result = self.gate()
        self.assertEqual(result["blockers"], ["authorization-invalid"])
        self.assertEqual(result["manifest_sha256"], changed)

    def test_invalid_manifest_and_evidence(self):
        self.prepare("approve")
        path = self.folder / "manifest.json"
        manifest = json.loads(path.read_bytes())
        manifest["evidence"]["../../private.json"] = "a" * 64
        self.write("commercial-qa/manifest.json", manifest)
        self.assertEqual(self.gate()["blockers"], ["manifest-invalid"])
        path.write_bytes(b'{"schema_version":1,"schema_version":1}')
        self.assertEqual(self.gate()["blockers"], ["manifest-invalid"])
        self.proofs["technical"]["revision"] = "other"
        self.prepare("approve")
        self.assertEqual(self.gate()["blockers"], ["technical-evidence-invalid"])
        (self.root / commercial.FILES["technical"]).unlink()
        self.assertEqual(self.gate()["blockers"], ["technical-evidence-missing"])
