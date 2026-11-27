"use strict";

const states = {
  available: "Disponível", missing: "Ausente", unknown: "Desconhecido",
  stale: "Desatualizado", invalid: "Inválido", ready: "Pronto", draft: "Rascunho",
  blocked: "Bloqueado", waiting: "Em espera", "needs-repair": "Requer correção",
  running: "Ativo com executável confirmado", observed: "PID e início observados",
  "not running": "PID sem processo ativo", "different process": "Processo diferente",
  "not configured": "Não configurado",
  finished: "Processo finalizado · marcador no log", unavailable: "Indisponível",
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
  backend: ["Backend", "VC-001 a VC-004 · Estabilização da produção", "VC-003 e VC-004 · Prévia editorial de Guerra dos Emus"],
  audio: ["Áudio", "VC-006 · Áudio multilíngue", "VC-006 · Localização do piloto"],
  dashboard: ["Painel", "VC-005 · Clareza e observabilidade", "VC-005 · Acompanhamento contínuo dos lotes"],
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

// Execution status is independent from delivery and editorial approval.
function agentExecutionStatus(entry) {
  const {run, process, log = {}} = entry;
  if (run && process === "finished" && Number.isInteger(log.exit_code)) {
    return log.exit_code === 0
      ? {kind:"success", symbol:"\u2713", label:"Execução concluída", detail:"Código 0. Não significa entrega ou QA aprovado."}
      : {kind:"error", symbol:"\u00d7", label:"Erro", detail:"Processo encerrado com código " + log.exit_code + "."};
  }
  if (run && (process === "observed" || process === "running")) {
    return {kind:"running", symbol:"", label:"Em andamento", detail:"Processo ativo observado."};
  }
  if (run && process === "different process") {
    return {kind:"error", symbol:"\u00d7", label:"Erro", detail:"PID ou horário de início divergente."};
  }
  return {kind:"stopped", symbol:"\u25a0", label:run ? (process === "not running" ? "Parado" : "Não confirmado") : "Parado",
    detail:run ? "Sem execução ativa ou encerramento confirmado." : "Nenhuma execução registrada neste lote."};
}

function agentHeading(tag, name, entry) {
  const status = agentExecutionStatus(entry);
  const title = element(tag, undefined, "agent-title");
  title.append(element("span", name));
  const indicator = element("span", undefined, "agent-execution agent-execution-" + status.kind);
  indicator.dataset.state = status.kind;
  indicator.title = status.detail;
  const symbol = element("span", status.symbol, "agent-execution-symbol");
  symbol.setAttribute("aria-hidden", "true");
  indicator.append(symbol, element("span", status.label, "agent-execution-label"));
  title.append(indicator);
  return title;
}

function renderDevelopment(data, blockers) {
  const {registry, current_batch: current, batches} = data.development;
  replace("registry", element("span",
    "Registro de execuções · " + fileStatus(registry)
    + (registry.invalid_records ? " · registros rejeitados: " + registry.invalid_records : ""),
    problems.has(registry.state) ? "warning" : "muted"));
  if (problems.has(registry.state)) blockers.push("Registro de execuções · " + states[registry.state]);
  const batchCards = ({number, agents}, heading) => Object.entries(agents).map(([agent, entry]) => {
    const [defaultName, task002, task003] = agentInfo[agent];
    const name = agent === "dashboard" && entry.run?.task_id === "VC-003" ? "Arte e rigging" : defaultName;
    const {run, process, log} = entry;
    const task = run?.task_id ?? {"002": task002, "003": task003}[number] ?? "Descrição da tarefa indisponível";
    const {report} = entry;
    if (number === current) {
      if (problems.has(log.state)) blockers.push(name + " · log " + states[log.state].toLocaleLowerCase("pt-BR"));
      if (log.exit_code !== undefined && log.exit_code !== 0) blockers.push(name + " · saída do processo com código " + log.exit_code);
      if (process === "different process") blockers.push(name + " · PID e início divergentes do registro");
    }
    const card = element("article");
    card.append(agentHeading(heading, name, entry), pairs([
      ["Tarefa", task],
      ["Início", run ? time(run.started_at) + " · PID " + run.pid : "Registro inválido"],
      ["Fim aproximado", entry.finished_at ? time(entry.finished_at) : "Desconhecido"],
      ["Processo", states[process]],
      ["Log", logStatus(log)],
      ["Relatório", report.state === "available"
        ? report.name + " · arquivo verificado em leitura · " + time(report.modified) : fileStatus(report)],
      ["Resultado dos testes", report.state === "available" ? "Consulte o relatório local do lote" : "Sem evidência acessível"],
      ["Verificação da entrega", "Sem confirmação automática neste registro"],
    ]));
    if (number === current) {
      card.classList.add("agent-window");
      card.dataset.agent = agent;
      const previous = document.querySelector('#agents [data-agent="' + agent + '"] .agent-feed');
      const scroll = previous?.scrollTop ?? 0;
      const follow = !previous || previous.scrollHeight - previous.clientHeight - scroll < 24;
      const activity = Array.isArray(log.activity) ? log.activity : [];
      const recent = activity.slice(-1)[0];
      card.append(element("h4", "Última atividade"),
        element("p", recent?.text ?? "Nenhuma ação reconhecida no trecho disponível.", "agent-last"),
        element("h4", "Diário de execução"));
      const feed = element("ol", undefined, "agent-feed");
      feed.setAttribute("aria-label", "Atividade recente de " + name);
      feed.tabIndex = 0;
      const labels = {status:"Estado", action:"Ação", file:"Arquivo", result:"Output", test:"Teste", feedback:"Feedback", error:"Falha"};
      for (const item of activity) {
        const li = element("li", undefined, "feed-" + (Object.hasOwn(labels,item.kind) ? item.kind : "status"));
        li.append(element("span", labels[item.kind] ?? "Evento", "feed-label"), element("span", item.text));
        feed.append(li);
      }
      if (!activity.length) feed.append(element("li", "Aguardando eventos verificáveis."));
      card.append(feed);
      requestAnimationFrame(() => { feed.scrollTop = follow ? feed.scrollHeight : scroll; });
    }
    return card;
  });
  replace("current-batch", element("h3", current ? "Lote atual · " + current : "Lote atual indisponível"));
  replace("agents", ...(batches.length ? batchCards(batches[0], "h4") : []));
  const history = batches.slice(1).map(batch => {
    const section = element("section");
    const grid = element("div", undefined, "grid");
    grid.append(...batchCards(batch, "h5"));
    section.append(element("h4", "Lote " + batch.number), grid);
    return section;
  });
  replace("history", ...(history.length ? history : [element("p", "Sem lotes anteriores no registro consultado.")]));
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
  if (episode.pilot_target_seconds) {
    summary.push(element("p", "Meta editorial · " + episode.pilot_target_seconds + " s. "
      + (episode.stages["rendering-engine"] === "ready"
        ? "Entrega da etapa de renderização verificada pelo manifesto."
        : "Etapa de renderização sem entrega verificada pelo manifesto.")));
    if (episode.pilot_treatment.state === "available") {
      summary.push(element("p", "Corte editorial en-US em " + episode.pilot_treatment.name + " · "
        + fileStatus(episode.pilot_treatment)));
    }
  }
  if (episode.sample?.state === "available") {
    const {seconds, width, height, fps} = episode.sample;
    summary.push(element("p", "Prévia audiovisual do lote 003 · arquivo conferido por hash. Medição registrada de "
      + seconds + " s, " + width + " × " + height + ", " + fps + " fps."));
  }
  if (episode.pilot_review?.state === "verified") {
    const review = episode.pilot_review;
    summary.push(element("p", "Lote 004 · master visual conferido · "
      + review.seconds + " s, " + review.width + " × " + review.height + ", " + review.fps + " fps. "
      + review.localized_versions + " versões com legendas (" + review.locales.join(", ")
      + "). Revisão editorial do lote pendente."));
  } else {
    const reviewStatus = {
      partial: "Medição técnica parcial.",
      stale: "Arquivos alterados após a validação.",
      invalid: "Evidência técnica inválida.",
      unknown: "Evidência técnica indisponível.",
    }[episode.pilot_review?.state];
    if (reviewStatus) summary.push(element("p", "Lote 004 · " + reviewStatus, "warning"));
  }
  summary.push(element("p", episode.qa === "ready" ? "QA · revisão de reprodução registrada"
    : "QA pendente · revisão de reprodução sem confirmação"));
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
  replace("roadmap-status", element("span", "Arquivo do roadmap · " + fileStatus(data.roadmap)
    + (data.roadmap.revision ? " · revisão " + data.roadmap.revision : "")));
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
