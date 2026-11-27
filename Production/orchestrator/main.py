import argparse, json, re
from pathlib import Path
from .agent_registry import ACTIONABLE, STAGES
from .pipeline import migrate_research, ready_tasks, status, submit
from .process_io import configure_stdio
from .contracts import load
from .state_manager import save
from .event_bus import emit
BASE=Path(__file__).resolve().parents[1]
def main():
    configure_stdio()
    p=argparse.ArgumentParser()
    p.add_argument("command",choices=["init","status","plan","task","submit","migrate-research","render-rubber-hose"])
    p.add_argument("channel")
    p.add_argument("episode")
    p.add_argument("--topic")
    p.add_argument("--stage",choices=STAGES)
    p.add_argument("--file",type=Path)
    p.add_argument("--backend", choices=("windows", "huashu"), default="windows")
    a=p.parse_args()
    if not all(re.fullmatch(r"[a-z0-9][a-z0-9-]*",x) for x in (a.channel,a.episode)): p.error("Use lowercase slug IDs")
    root=BASE/"channels"/a.channel/"episodes"/a.episode
    if a.command=="init":
        if not a.topic: p.error("--topic required")
        if (root/"brief.json").exists(): p.error("Episode already exists")
        data=load(BASE/"templates"/"episode-brief.json")
        data.update(channel_id=a.channel,episode_id=a.episode,topic=a.topic)
        save(root/"brief.json",data)
        emit(root,"episode_created",episode_id=a.episode)
    elif a.command=="submit":
        if not a.stage or not a.file: p.error("--stage and --file required")
        submit(root,a.stage,a.file)
    elif a.command=="render-rubber-hose":
        from .rubber_hose import render_visual_draft
        print(json.dumps({"output": str(render_visual_draft(root, a.backend)), "status": "draft"}, ensure_ascii=False))
        return
    elif a.command=="migrate-research":
        migrate_research(root)
    elif a.command=="plan":
        print(json.dumps(ready_tasks(root), ensure_ascii=False))
        return
    elif a.command=="task":
        s=status(root)
        if not a.stage or s[a.stage] not in ACTIONABLE: p.error("Stage not actionable")
        name,deps=STAGES[a.stage]
        print(json.dumps({"stage":a.stage,"skill":str(BASE/"skills"/a.stage/"SKILL.md"),"inputs":[str(root/"brief.json")]+[str(root/STAGES[d][0]) for d in deps],"output":str(root/name)},ensure_ascii=False,indent=2))
        return
    print(json.dumps(status(root),indent=2))
if __name__=="__main__": main()
