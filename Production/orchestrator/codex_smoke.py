"""Coordinator-only standalone Codex worker smoke test on synthetic evidence."""
import argparse
import tempfile
from pathlib import Path

from .agent_runner import BASE, provider_commands, run_stage
from .contracts import load
from .state_manager import save


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--execute-authorized-standalone", action="store_true", required=True)
    parser.parse_args()
    config = load(BASE / "templates/codex-provider.json")
    stage = "content-research"
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        save(root / "brief.json", load(BASE / "tests/fixtures/codex-smoke-brief.json"))
        result = run_stage(root, stage, provider_commands(config)[stage], timeout=210)
        findings = load(root / "research.json").get("deliverable", {}).get("findings", "")
        if result != "ready" or not all(word in findings.casefold() for word in ("círculo", "azul")):
            raise SystemExit("Codex smoke result did not match the synthetic evidence")
        print("Codex smoke passed: ready schema 0.2 and UTF-8 fixture terms")


if __name__ == "__main__":
    main()
