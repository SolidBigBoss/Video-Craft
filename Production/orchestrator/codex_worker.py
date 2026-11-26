import json, sys, subprocess, tempfile
from pathlib import Path
BASE=Path(__file__).resolve().parents[2]
CODEX=BASE/"tools"/"codex-cli"/"node_modules"/".bin"/"codex.cmd"
def main():
    ctx=json.load(sys.stdin)
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)/"result.json"
        prompt="Execute the assigned role using only the supplied context. Return a single JSON manifest matching the role contract. Include the exact stage and episode_id from context; schema_version is 0.1. Put the actual substantive deliverable in content. Outputs must describe deliverables actually present in content, never imaginary files. Do not invent evidence, use paid services, or perform external actions. If evidence or tools are missing, return blocked. Context:\n"+json.dumps(ctx,ensure_ascii=False)
        cmd=[str(CODEX),"exec","--sandbox","read-only","--skip-git-repo-check","--ephemeral","--ignore-user-config","--output-schema",str(BASE/"Production"/"templates"/"codex-output-schema.json"),"--color","never","-C",tmp,"-o",str(out),"-"]
        result=subprocess.run(cmd,input=prompt,encoding="utf-8",capture_output=True,timeout=180)
        if result.returncode or not out.exists():
            print("Codex execution failed: "+str(result.returncode),file=sys.stderr)
            return 1
        data=json.loads(out.read_text(encoding="utf-8-sig"))
        print(json.dumps(data,ensure_ascii=True))
    return 0
if __name__=="__main__":sys.exit(main())
