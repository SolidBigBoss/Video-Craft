"""Human-readable view of an episode's JSONL event stream."""
import argparse
import json
import re
import time
from datetime import datetime
from pathlib import Path
from .process_io import configure_stdio

BASE = Path(__file__).resolve().parents[1]
STAGES = {
    "content-research":"Pesquisa", "script-engine":"Roteiro",
    "art-direction":"Direcao artistica", "character-design":"Personagens",
    "audio-engine":"Audio", "storyboard-engine":"Storyboard",
    "rendering-engine":"Renderizacao", "quality-assurance":"Qualidade",
    "publishing":"Publicacao",
}
EVENTS = {"episode_created":"Episodio criado", "agent_started":"Agente iniciado",
    "agent_finished":"Agente finalizado", "agent_failed":"Falha do agente",
    "agent_retry":"Nova tentativa",
    "stage_submitted":"Entregavel recebido"}
STATUSES = {"ready":"Pronto", "blocked":"Bloqueado", "draft":"Rascunho",
    "needs-repair":"Requer correcao"}

def format_event(event):
    timestamp = datetime.fromisoformat(event["timestamp"]).astimezone().strftime("%d/%m/%Y %H:%M:%S")
    stage = STAGES.get(event.get("stage"),event.get("stage","Orquestrador"))
    label = EVENTS.get(event["event"],event["event"])
    details = []
    if "status" in event: details.append(STATUSES.get(event["status"],event["status"]))
    if "error" in event: details.append("Erro: "+str(event["error"]))
    if "attempt" in event: details.append("Tentativa "+str(event["attempt"]))
    if "reason" in event: details.append(str(event["reason"]))
    return f"[{timestamp}] {stage} | {label}" + (" | "+" | ".join(details) if details else "")

def refresh(root):
    source = root/"events.jsonl"
    lines = []
    with source.open("rb") as stream:
        while (line := stream.readline()).endswith(b"\n"):
            if line.strip():
                lines.append(format_event(json.loads(line)))
    target = root/"production.log"
    target.write_text("\n".join(lines)+"\n" if lines else "",encoding="utf-8")
    return target

def main():
    configure_stdio()
    p=argparse.ArgumentParser()
    p.add_argument("channel"); p.add_argument("episode"); p.add_argument("--follow",action="store_true")
    args=p.parse_args()
    if not all(re.fullmatch(r"[a-z0-9][a-z0-9-]*",x) for x in (args.channel,args.episode)): p.error("Invalid ID")
    root=BASE/"channels"/args.channel/"episodes"/args.episode
    target = refresh(root)
    if not args.follow:
        print(target.read_text(encoding="utf-8"), end="", flush=True)
        return
    with (root/"events.jsonl").open("rb") as stream:
        try:
            while True:
                offset = stream.tell()
                line = stream.readline()
                if line.endswith(b"\n"):
                    if line.strip():
                        print(format_event(json.loads(line)), flush=True)
                else:
                    stream.seek(offset)
                    time.sleep(0.5)
        except KeyboardInterrupt:
            pass
if __name__=="__main__": main()
