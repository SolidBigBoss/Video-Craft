import json
from datetime import datetime, timezone
def emit(root, event, **payload):
    with (root / "events.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps({"timestamp":datetime.now(timezone.utc).isoformat(),"event":event,**payload},ensure_ascii=False)+"\n")
    from .monitor import refresh
    try:
        refresh(root)
    except (OSError, ValueError, KeyError):
        pass
