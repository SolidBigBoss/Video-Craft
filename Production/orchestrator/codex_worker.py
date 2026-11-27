"""Adapter for an explicitly authorized standalone Codex CLI invocation."""
import json
import sys
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
from orchestrator.process_io import MAX_RESPONSE, WorkerFailure, configure_stdio, invoke

NODE = BASE.parent / "tools" / "node-v26.13.1-win-x64" / "node.exe"
CODEX = BASE.parent / "tools" / "codex-cli" / "node_modules" / "@openai" / "codex" / "bin" / "codex.js"


def main():
    configure_stdio()
    ctx = json.load(sys.stdin)
    if ctx.get("media_role") or ctx["stage"] == "quality-assurance":
        print(json.dumps({
            "schema_version": "0.2", "episode_id": ctx["inputs"]["brief.json"]["episode_id"],
            "stage": ctx["stage"], "status": "blocked", "inputs": [], "outputs": [],
            "blockers": ["Stage requires a media worker or independent playback review"], "notes": [],
        }))
        return 0
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "result.json"
        schema = json.loads((BASE / "templates" / "codex-output-schema.json").read_text(encoding="utf-8"))
        schema["properties"]["deliverable"]["properties"] = {
            field: {"type": "string"} for field in ctx["deliverable_fields"]
        }
        schema["properties"]["deliverable"]["required"] = ctx["deliverable_fields"]
        schema_path = Path(tmp) / "schema.json"
        schema_path.write_text(json.dumps(schema), encoding="utf-8")
        prompt = (
            "Execute the assigned role using supplied context only. Return one schema 0.2 "
            "manifest with the exact stage and episode_id. Put substantive text in deliverable. "
            "Use empty deliverable strings when blocked. Do not invent evidence or perform "
            "external actions. Context:\n" + json.dumps(ctx, ensure_ascii=False)
        )
        command = [str(NODE), str(CODEX), "exec", "--sandbox", "read-only",
                   "--skip-git-repo-check", "--ephemeral", "--ignore-user-config",
                   "--output-schema", str(schema_path), "--color", "never", "-C", tmp, "-o", str(out), "-"]
        try:
            invoke(command, payload=prompt, cwd=tmp, timeout=180)
            with out.open("rb") as source:
                raw = source.read(MAX_RESPONSE + 1)
            if len(raw) > MAX_RESPONSE:
                raise ValueError("Response too large")
            print(json.dumps(json.loads(raw.decode("utf-8-sig")), ensure_ascii=False))
        except (WorkerFailure, OSError, ValueError, RecursionError) as exc:
            # Codex exit codes are ambiguous. Never classify them as retryable.
            print(f"Codex execution failed ({type(exc).__name__})", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
