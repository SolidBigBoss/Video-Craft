"""Bounded read-only projection of public agent activity.
Never expose reasoning, raw prompts, commands or arbitrary subprocess output.
"""
import json
import re

MAX_ITEMS = 28
SECRET = re.compile(r"(?i)(password|passwd|secret|credential|api[_ -]?key|authorization|bearer|token|private[_ -]?key|\.env\b|gh[pousr]_|github_pat_|sk-[A-Za-z0-9_-]{12,}|AIza[A-Za-z0-9_-]{20,}|https?://[^/\s]*@)")
CODE = re.compile(r"(?i)(^[-+@]{2,}|^ *[{\[<]|-----BEGIN|powershell\.exe|cmd\.exe|(?:^|\s)(?:set-content|invoke-webrequest|curl|subprocess|function|import|def|class)\s)")
SAFE_PATH = re.compile(r"^(?:[A-Za-z0-9_.-]+/){0,8}[A-Za-z0-9_.-]+\.(?:py|md|json|js|mjs|cjs|html|css|srt|vtt|wav|mp4|png|jpg)$", re.I)
RAN = re.compile(r"^Ran ([0-9]{1,5}) tests? in ([0-9.]{1,12})s$")
RESULT = re.compile(r"^(?:OK(?: \(skipped=[0-9]{1,5}\))?|FAILED \((?:failures|errors|skipped)=[0-9]{1,5}(?:, (?:failures|errors|skipped)=[0-9]{1,5})*\))$")
EXIT = re.compile(r"^CODEX_EXIT=(-?[0-9]{1,10})$")
DURATION = re.compile(r"^(succeeded|failed|exited with code [0-9-]{1,10}) in ([0-9]{1,10})ms:?$", re.I)

def clean_public_message(value):
    if not isinstance(value, str):
        return ""
    lines = []
    inside = False
    for line in value.splitlines()[:20]:
        if line.lstrip().startswith(chr(96)*3):
            inside = not inside
            continue
        line = line.strip()
        if not line or inside or SECRET.search(line) or CODE.search(line):
            continue
        if any(ord(c) < 32 for c in line):
            continue
        lines.append(line[:240])
    return " ".join(lines)[:420]

def action_name(command):
    if not isinstance(command, str):
        return "Execução de comando"
    low = command.lower()
    if re.search(r"\b(unittest|pytest|test_dashboard|smoke_browser|node --check)\b", low):
        return "Execução de testes"
    if re.search(r"\b(ffmpeg|ffprobe|piper|render|preview)\b", low):
        return "Processamento ou inspeção audiovisual"
    if re.search(r"\b(git diff|git status|git log|git grep|git show|git\.exe)\b", low):
        return "Inspeção do repositório"
    if re.search(r"\b(get-content|select-string|read_text|type |cat |rg |get-childitem)\b", low):
        return "Leitura de arquivos"
    if re.search(r"\b(set-content|write_text|writealltext|apply.patch|new-item)\b", low):
        return "Alteração de arquivos"
    if re.search(r"\b(pip|npm|download|invoke-webrequest|curl)\b", low):
        return "Verificação ou obtenção de dependências"
    return "Execução de comando"

def safe_file_names(changes):
    if not isinstance(changes, list):
        return []
    names = []
    for c in changes[:40]:
        if not isinstance(c, dict) or not isinstance(c.get("path"), str):
            continue
        p = c["path"].replace("\\", "/")
        if (len(p) <= 160 and SAFE_PATH.fullmatch(p) and ".." not in p.split("/")
                and not SECRET.search(p) and not any(part.startswith(".") for part in p.split("/"))):
            names.append(p)
    return names[:6]

def output_rows(text):
    if not isinstance(text, str):
        return []
    out = []
    for line in text[-65536:].splitlines():
        line = line.strip()
        m = RAN.fullmatch(line)
        if m:
            out.append(("test", f"Suíte executada: {m[1]} testes em {m[2]} s."))
        elif RESULT.fullmatch(line):
            out.append(("test", "Resultado: " + line))
    return out[-4:]

def project_activity(raw):
    rows = []
    pending = False
    for line in raw.decode("utf-8-sig", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        if line.startswith("{") and len(line) <= 65536:
            try:
                obj = json.loads(line)
            except (ValueError, RecursionError):
                continue
            if not isinstance(obj, dict):
                continue
            kind = obj.get("type")
            item = obj.get("item")
            if kind == "video_craft.activity":
                typ = obj.get("kind")
                msg = clean_public_message(obj.get("text"))
                if typ in ("status", "action", "file", "result", "test", "feedback", "error") and msg:
                    rows.append((typ, msg))
            elif kind == "turn.started":
                rows.append(("status", "Turno de trabalho iniciado."))
            elif kind == "turn.completed":
                rows.append(("status", "Turno de trabalho encerrado."))
            elif kind in ("turn.failed", "error"):
                rows.append(("error", "Falha registrada pelo Codex; consulte o log técnico."))
            elif kind in ("item.started", "item.updated", "item.completed") and isinstance(item, dict):
                typ = item.get("type")
                if typ == "agent_message" and kind == "item.completed":
                    msg = clean_public_message(item.get("text"))
                    if msg:
                        rows.append(("feedback", msg))
                elif typ == "command_execution" and kind in ("item.started", "item.completed"):
                    label = action_name(item.get("command"))
                    code = item.get("exit_code")
                    if kind == "item.started":
                        rows.append(("action", label + " — iniciada."))
                    elif type(code) is int and -2147483648 <= code <= 2147483647:
                        rows.append(("result" if code == 0 else "error", f"{label} — saída {code}."))
                        rows.extend(output_rows(item.get("aggregated_output")))
                    else:
                        rows.append(("result", label + " — encerrada; código indisponível."))
                elif typ == "file_change" and kind == "item.completed":
                    names = safe_file_names(item.get("changes"))
                    rows.append(("file", "Alterações registradas" + (": " + ", ".join(names) if names else ".")))
            continue
        if line == "exec":
            pending = True
            continue
        if pending:
            pending = False
            rows.append(("action", action_name(line) + " — iniciada."))
        if line == "apply patch":
            rows.append(("action", "Aplicação de alteração iniciada."))
        elif line == "patch: completed":
            rows.append(("file", "Alteração aplicada."))
        elif (m := DURATION.fullmatch(line)):
            rows.append(("result" if m[1].lower() == "succeeded" else "error",
                         f"Comando encerrado ({m[1]}) em {m[2]} ms."))
        elif (m := EXIT.fullmatch(line)):
            rows.append(("status" if m[1] == "0" else "error",
                         f"Processo Codex encerrou com código {m[1]}."))
        elif line == "Agent started":
            rows.append(("status", "Processo iniciado pelo coordenador."))
        else:
            rows.extend(output_rows(line))
    return [{"kind": k, "text": t} for k,t in rows[-MAX_ITEMS:]]
