from .agent_registry import STAGES
from .contracts import load, digest, validate
from .state_manager import save
from .event_bus import emit

def status(root):
    result = {}
    brief = load(root/"brief.json")
    for stage,(name,deps) in STAGES.items():
        path = root/name
        if any(result[d] != "ready" for d in deps):
            result[stage] = "waiting"
        elif not path.exists():
            result[stage] = "available"
        else:
            try:
                data=load(path)
                validate(data,stage,brief["episode_id"])
                expected={"brief.json":digest(root/"brief.json"),**{STAGES[d][0]:digest(root/STAGES[d][0]) for d in deps}}
                result[stage]=data["status"] if data.get("dependency_hashes")==expected else "stale"
            except (ValueError,OSError,KeyError,TypeError):
                result[stage]="invalid"
    return result

def submit(root, stage, source):
    name,deps=STAGES[stage]
    current=status(root)
    if any(current[d]!="ready" for d in deps): raise ValueError("Dependencies not ready")
    data=load(source)
    validate(data,stage,load(root/"brief.json")["episode_id"])
    data["dependency_hashes"]={"brief.json":digest(root/"brief.json"),**{STAGES[d][0]:digest(root/STAGES[d][0]) for d in deps}}
    save(root/name,data)
    emit(root,"stage_submitted",stage=stage,status=data["status"])
