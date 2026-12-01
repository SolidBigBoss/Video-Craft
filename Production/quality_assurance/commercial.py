"""Read-only commercial gate over the current episode's validated pipeline."""
import hashlib
import json
import re
from decimal import Decimal

from Production.orchestrator.agent_registry import STAGES
from .package import HASH, MAX_TEXT, safe_path, unique_fields

DIRECTORY = "commercial-qa"
WEIGHTS = {
    "story": 25, "art": 25, "editing": 20, "sound": 15, "clarity": 10, "originality": 5,
}
CHECKS = {
    "technical": ("full_decode", "export_profile", "audio_and_silence", "assets_and_bounds",
                  "captions_and_timing", "critical_tests"),
    "factual": ("source_per_claim", "source_per_beat", "certainty_and_reconstructions"),
    "rights": ("asset_and_voice_inventory", "commercial_licenses_and_attribution",
               "audience_and_platform_disclosures"),
    "editorial": ("hook_and_payoff", "locale_adaptation", "storyboard_and_safe_zones",
                  "independent_mobile_playback", "two_complete_versions", "human_listening"),
}
FILES = {domain: f"{DIRECTORY}/evidence/{domain}.json" for domain in CHECKS}
REVISION = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}", re.ASCII)


def _read(root, relative):
    with safe_path(root, relative).open("rb") as stream:
        raw = stream.read(MAX_TEXT + 1)
    if len(raw) > MAX_TEXT:
        raise ValueError("oversized gate input")
    return json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_fields), hashlib.sha256(raw).hexdigest()


def _text(value):
    return isinstance(value, str) and 0 < len(value.strip()) <= 1000 and len(value) <= 1000


def _hash(value):
    return isinstance(value, str) and HASH.fullmatch(value) is not None


def _rubric(scores):
    if (not isinstance(scores, dict) or scores.keys() != WEIGHTS.keys()
            or any(type(value) not in (int, float) or not 0 <= value <= 10 for value in scores.values())):
        raise ValueError("invalid rubric")
    weighted = sum(Decimal(str(scores[key])) * weight for key, weight in WEIGHTS.items()) / 100
    return float(weighted), weighted >= Decimal("8.5") and min(scores.values()) >= 7


def evaluate(root, episode, stages, current_hashes):
    """Project a safe result from validated stage states and exact manifest hashes."""
    domains = dict.fromkeys((*CHECKS, "authorization"), "pending")
    result = {"schema_version": 1, "state": "blocked", "domains": domains, "score": None,
              "revision": None, "manifest_sha256": None, "blockers": []}
    blockers = result["blockers"]
    try:
        manifest, manifest_hash = _read(root, f"{DIRECTORY}/manifest.json")
        revision = manifest["revision"]
        required = {"brief.json", *(filename for filename, _ in STAGES.values())}
        inputs = manifest["inputs"]
        evidence = manifest["evidence"]
        if (type(manifest["schema_version"]) is not int or manifest["schema_version"] != 1
                or manifest["episode_id"] != episode or not isinstance(revision, str)
                or not REVISION.fullmatch(revision) or not isinstance(inputs, dict) or inputs.keys() != required
                or not isinstance(evidence, dict) or evidence.keys() != CHECKS.keys()
                or not all(_hash(value) for value in (*inputs.values(), *evidence.values()))):
            raise ValueError("invalid manifest")
    except FileNotFoundError:
        result["state"] = "pending"
        blockers.append("manifest-missing")
        return result
    except (OSError, ValueError, TypeError, LookupError, RecursionError):
        blockers.append("manifest-invalid")
        return result

    result.update(revision=revision, manifest_sha256=manifest_hash)
    if any(stages.get(stage) != "ready" for stage in STAGES):
        blockers.append("pipeline-not-ready")
    elif inputs != current_hashes:
        blockers.append("pipeline-revision-mismatch")
    if blockers:
        return result

    for domain, checks in CHECKS.items():
        try:
            proof, digest = _read(root, FILES[domain])
            if digest != evidence[domain]:
                domains[domain] = "invalid"
                blockers.append(f"{domain}-hash-mismatch")
                continue
            records = proof["checks"]
            if (type(proof["schema_version"]) is not int or proof["schema_version"] != 1
                    or proof["episode_id"] != episode or proof["revision"] != revision
                    or proof["inputs"] != inputs or not _text(proof["reviewer"])
                    or not isinstance(records, dict) or records.keys() != set(checks)):
                raise ValueError("invalid proof")
            for record in records.values():
                if record["status"] not in ("pass", "fail", "pending") or not _text(record["finding"]):
                    raise ValueError("invalid check")
            statuses = {record["status"] for record in records.values()}
            state = "fail" if "fail" in statuses else "pending" if "pending" in statuses else "pass"
            if domain == "editorial" and ("scores" in proof or state == "pass"):
                result["score"], meets_target = _rubric(proof["scores"])
                if state == "pass" and not meets_target:
                    state = "fail"
            domains[domain] = state
            if state != "pass":
                blockers.extend(f"{domain}-{check}" for check in checks if records[check]["status"] != "pass")
                if state == "fail" and statuses == {"pass"}:
                    blockers.append("editorial-rubric")
        except FileNotFoundError:
            blockers.append(f"{domain}-evidence-missing")
        except (OSError, ValueError, TypeError, LookupError, RecursionError):
            domains[domain] = "invalid"
            blockers.append(f"{domain}-evidence-invalid")

    try:
        approval, _ = _read(root, f"{DIRECTORY}/authorization.json")
        if (type(approval["schema_version"]) is not int or approval["schema_version"] != 1
                or approval["episode_id"] != episode or approval["revision"] != revision
                or approval["manifest_sha256"] != manifest_hash or not _text(approval["human_reviewer"])
                or not _text(approval["finding"]) or approval["decision"] not in ("approve", "reject")):
            raise ValueError("invalid authorization")
        domains["authorization"] = "pass" if approval["decision"] == "approve" else "fail"
        if domains["authorization"] == "fail":
            blockers.append("authorization-rejected")
    except FileNotFoundError:
        blockers.append("authorization-pending")
    except (OSError, ValueError, TypeError, LookupError, RecursionError):
        domains["authorization"] = "invalid"
        blockers.append("authorization-invalid")
    if not blockers:
        result["state"] = "approved"
    return result
