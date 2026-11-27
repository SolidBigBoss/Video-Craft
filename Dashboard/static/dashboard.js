"use strict";

const states = {
  available: "Disponível", missing: "Ausente", unknown: "Desconhecido",
  stale: "Desatualizado", invalid: "Inválido", ready: "Pronto", draft: "Rascunho",
  blocked: "Bloqueado", waiting: "Em espera", "needs-repair": "Requer correção",
  running: "Ativo com executável confirmado", observed: "PID e início observados",
  "not running": "PID sem processo ativo", "different process": "Processo diferente",
  "not configured": "Não configurado",
};
const events = {
  episode_created: "Episódio criado", agent_started: "Agente iniciado",
  agent_finished: "Agente finalizado", agent_failed: "Falha do agente",
  stage_submitted: "Manifesto enviado",
};
const stageInfo = {
  "content-research": ["Pesquisa", "Registra fatos, contexto e fontes do episódio."],
  "script-engine": ["Roteiro", "Define a narrativa e o texto para locução."],
  "art-direction": ["Direção de arte", "Define o estilo visual do episódio."],
  "character-design": ["Personagens", "Reúne o guia e os arquivos visuais."],
  "audio-engine": ["Áudio", "Entrega a locução WAV com duração conferida."],
  "storyboard-engine": ["Storyboard", "Organiza as cenas e sua sequência visual."],
  "rendering-engine": ["Renderização", "Entrega o arquivo de vídeo MP4."],
  "quality-assurance": ["Controle de qualidade", "Registra a revisão da reprodução do vídeo atual."],
  publishing: ["Preparação editorial", "Reúne título, descrição e orientação para a miniatura."],
};
const agentInfo = {
  backend: ["Backend", "VC-001 a VC-004 · Estabilização da produção", "Contrato 0.2, execução resiliente e evidências dos estágios."],
  audio: ["Áudio", "VC-006 · Áudio multilíngue", "Preparação e validação de faixas locais para internacionalização."],
  dashboard: ["Painel", "VC-005 · Clareza e observabilidade", "Interface, observação de execuções e verificação local."],
};
const problems = new Set(["missing", "unknown", "invalid", "stale", "blocked", "needs-repair", "different process"]);
const clock = new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeStyle: "medium"});
const time = value => value ? clock.format(new Date(value)) : "Desconhecido";

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function pairs(values) {
  const list = element("dl");
  for (const [label, value] of values) {
    list.append(element("dt", label), element("dd", value ?? "Desconhecido"));
  }
  return list;
}

function bullets(items) {
  const list = element("ul");
  list.append(...items.map(item => element("li", item)));
  return list;
}

function replace(id, ...nodes) {
  document.getElementById(id).replaceChildren(...nodes);
}

function fileStatus(file) {
  return [states[file.state], file.modified && "alterado em " + time(file.modified)].filter(Boolean).join(" · ");
}

function logStatus(log) {
  const levels = log.items.filter(item => item !== "Log entry (message hidden)");
  const lines = log.items.length;
  return [
    fileStatus(log),
    "Entradas na amostra: " + lines + (levels.length ? " · níveis: " + [...new Set(levels)].join(", ") : ""),
    log.exit_code === undefined ? "Sem marcador final visível" : "Encerramento registrado · código " + log.exit_code,
  ].join(". ");
}

function renderGit(id, git) {
  const details = git.changes ? [
    ["Branch observada", git.branch === "Detached HEAD" ? "HEAD destacado" : git.branch],
    ["Commit observado", git.commit],
    ["Alterações no índice", git.changes.staged],
    ["Alterações fora do índice", git.changes.unstaged],
    ["Arquivos não rastreados", git.changes.untracked],
    ["Conflitos", git.changes.conflicts],
  ] : [];
  replace(id, pairs([["Leitura", states[git.state]], ...details]));
}

function renderDevelopment(data, blockers) {
  const registry = data.registry;
  replace("registry", element("span",
    "Registro de execuções · " + fileStatus(registry)
    + (registry.invalid_records ? " · registros rejeitados: " + registry.invalid_records : ""),
    problems.has(registry.state) ? "warning" : "muted"));
  if (problems.has(registry.state)) blockers.push("Registro de execuções · " + states[registry.state]);
  replace("agents", ...Object.entries(data.agents).map(([agent, entry]) => {
    const [name, task, delivery] = agentInfo[agent];
    const {run, process, log} = entry;
    if (problems.has(log.state)) blockers.push(name + " · log " + states[log.state].toLocaleLowerCase("pt-BR"));
    if (log.exit_code !== undefined && log.exit_code !== 0) blockers.push(name + " · saída do processo com código " + log.exit_code);
    if (run && process.state === "different process") blockers.push(name + " · PID e início divergentes do registro");
    const report = data.reports[agent];
    const metadata = [
      ["Branch do lote 002", entry.branch],
      ["Registro do agente", run ? "PID " + run.pid + " · início " + time(run.started_at) : "Ausente ou inválido"],
      ["Processo", states[process.state]],
      [entry.log_name, logStatus(log)],
      ["Relatório", report ? fileStatus(report) : "Desconhecido"],
      ["Testes da entrega", report?.state === "available" ? "Consulte o relatório local do lote" : "Desconhecido"],
    ];
    if (entry.previous_log?.state !== "missing" && entry.previous_log) {
      metadata.push(["Log anterior", logStatus(entry.previous_log)]);
    }
    const card = element("article");
    card.append(element("h3", name), element("p", task), element("p", delivery, "muted"), pairs(metadata));
    return card;
  }));
  renderGit("source-git", data.git);
  renderGit("dashboard-git", data.dashboard_git);
  replace("process", pairs([
    ["Identidade", states[data.process.state]],
    ...(data.process.started ? [["Início", time(data.process.started)]] : []),
  ]));
}

function renderEpisode(data, blockers) {
  const episode = data.episode;
  const stages = Object.entries(episode.stages);
  const ready = stages.filter(([, state]) => state === "ready").length;
  const waiting = stages.filter(([, state]) => state === "waiting").length;
  const summary = [element("p", episode.channel + " / " + episode.id), element("p", "Briefing · " + fileStatus(episode))];
  if (stages.length) summary.push(element("p", ready + " de " + stages.length + " etapas com entrega pronta verificada."));
  else blockers.push("Briefing do episódio · " + states[episode.state]);
  if (waiting) blockers.push(waiting + " de " + stages.length + " etapas aguardam dependências prontas.");
  const cards = Object.entries(stageInfo).map(([stage, [name, description]]) => {
    const state = episode.stages[stage] ?? "unknown";
    const updated = episode.stage_times?.[stage];
    if (stages.length && (problems.has(state) || (waiting && ["draft", "available"].includes(state)))) {
      blockers.push(name + " · " + (state === "available" ? "Manifesto ausente" : states[state]));
    }
    const card = element("article");
    card.append(element("h3", name), element("p", description, "muted"),
      element("p", state === "available" ? "Disponível para iniciar · manifesto ausente" : states[state],
        problems.has(state) ? "warning" : ""));
    if (updated) card.append(element("p", "Manifesto alterado em " + time(updated), "muted"));
    return card;
  });
  const grid = element("div", undefined, "grid stages");
  grid.append(...cards);
  replace("episode", ...summary, grid);

  const feed = data.events;
  const rows = feed.items.map(item =>
    [time(item.time), events[item.event], stageInfo[item.stage]?.[0], states[item.status]].filter(Boolean).join(" · "));
  replace("events", element("p", fileStatus(feed), problems.has(feed.state) ? "warning" : "muted"),
    rows.length ? bullets(rows) : element("p", "Sem eventos verificáveis na amostra."));
  if (feed.items[0]?.event === "agent_failed") blockers.push("O evento mais recente do episódio registra falha de agente.");
}

function render(data) {
  const blockers = [];
  renderDevelopment(data, blockers);
  renderEpisode(data, blockers);
  replace("blockers", blockers.length ? bullets(blockers) : element("p", "Sem impedimentos detectados nas fontes consultadas."));
}

const refresh = document.getElementById("refresh");
let lastUpdated;

async function poll() {
  try {
    const response = await fetch("/api/status", {cache: "no-store", signal: AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error("Falha na consulta");
    const data = await response.json();
    render(data);
    lastUpdated = time(data.updated);
    refresh.textContent = "Última consulta em " + lastUpdated;
    refresh.className = "";
  } catch {
    refresh.textContent = lastUpdated
      ? "Falha na atualização. Exibindo a consulta de " + lastUpdated + ". Nova tentativa em breve."
      : "Dados indisponíveis. Nova tentativa em breve.";
    refresh.className = "warning";
  } finally {
    setTimeout(poll, 5000);
  }
}

poll();
