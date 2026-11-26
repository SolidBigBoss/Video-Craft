"""Human-readable view of an episode's JSONL event stream."""
import argparse
import json
import re
import time
from datetime import datetime
from pathlib import Path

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
    return f"[{timestamp}] {stage} | {label}" + (" | "+" | ".join(details) if details else "")

def refresh(root):
    source = root/"events.jsonl"
    lines = [format_event(json.loads(line)) for line in source.read_text(encoding="utf-8").splitlines() if line.strip()]
    target = root/"production.log"
    target.write_text("\n".join(lines)+"\n" if lines else "",encoding="utf-8")
    return target

def main():
    p=argparse.ArgumentParser()
    p.add_argument("channel"); p.add_argument("episode"); p.add_argument("--follow",action="store_true")
    args=p.parse_args()
    if not all(re.fullmatch(r"[a-z0-9][a-z0-9-]*",x) for x in (args.channel,args.episode)): p.error("Invalid ID")
    root=BASE/"channels"/args.channel/"episodes"/args.episode
    print(refresh(root).read_text(encoding="utf-8"),end="",flush=True)
    if args.follow:
        print("Aguardando eventos (Ctrl+C para sair)...",flush=True)
        with (root/"events.jsonl").open("r",encoding="utf-8") as f:
            f.seek(0,2)
            try:
                while True:
                    line=f.readline()
                    if line and line.endswith("\n"):
                        print(format_event(json.loads(line)),flush=True)
                    elif line:
                        f.seek(f.tell()-len(line.encode("utf-8")))
                        time.sleep(0.5)
                    else: time.sleep(0.5)
            except KeyboardInterrupt: pass
if __name__=="__main__": main()
