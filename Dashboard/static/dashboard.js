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
  art: ["Arte e assets", "", ""],
  render: ["Composição e renderização", "", ""],
  backend: ["Backend", "VC-001 a VC-004 · Estabilização da produção", "VC-003 e VC-004 · Prévia editorial de Guerra dos Emus"],
  audio: ["Áudio", "VC-006 · Áudio multilíngue", "VC-006 · Localização do piloto"],
  dashboard: ["Painel", "VC-005 · Clareza e observabilidade", "VC-005 · Acompanhamento contínuo dos lotes"],
};
const problems = new Set(["missing", "unknown", "invalid", "stale", "blocked", "needs-repair", "different process"]);
const editorialStates = {
  planned: "Planejado", in_progress: "Em andamento", demonstrated: "Demonstrado",
  documented: "Documentado", blocked: "Bloqueado", approved: "Aprovado", done: "Concluído",
};
const editorialLabel = state => Object.hasOwn(editorialStates, state) ? editorialStates[state] : state;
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
      ? {kind:"finished", symbol:"\u2713", label:"Execução concluída", detail:"Código 0. Aceite técnico e humano exige evidência própria."}
      : {kind:"failed", symbol:"\u00d7", label:"Falha de execução", detail:"Processo encerrado com código " + log.exit_code + "."};
  }
  if (run && (process === "observed" || process === "running")) {
    return {kind:"running", symbol:"", label:"Em andamento", detail:"Processo ativo observado."};
  }
  return {kind:"unknown", symbol:"\u25a0", label:"Execução não confirmada",
    detail:run ? states[process] ?? "Sem evidência de execução." : "Nenhuma execução válida registrada."};
}

function agentCardName(agent, batch, entry) {
  return agent === "dashboard" && batch === "003" && entry.run?.task_id === "VC-003"
    ? "Arte e rigging" : agentLabel(agent);
}

function executionCounts(agents) {
  const counts = {active: 0, finished: 0, unknown: 0};
  for (const entry of Object.values(agents)) {
    const {kind} = agentExecutionStatus(entry);
    counts[kind === "running" ? "active" : kind === "unknown" ? "unknown" : "finished"]++;
  }
  return counts;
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

let agentSignature;

function renderArtReports(reports) {
  replace("art-reports", ...["011", "012"].map(batch => {
    const report = reports?.[batch] ?? {state: "missing"};
    const label = "ART-BATCH-" + batch + "-REPORT.md";
    const location = report.location === "art-worktree" ? "Worktree de arte" : "Raiz de consulta";
    return pairs([[label, report.state === "available"
      ? location + " · disponível · " + time(report.modified) + " · aceite humano sem confirmação neste painel"
      : fileStatus(report)]]);
  }));
}
function renderDevelopment(data, blockers, roadmap) {
  const {registry, current_batch: current, batches, art_reports: artReports} = data.development;
  const tasks = new Map((roadmap?.document?.tasks ?? []).map(task => [task.id, task]));
  replace("registry", element("span",
    "Registro de execuções · " + fileStatus(registry)
    + (registry.invalid_records ? " · registros rejeitados: " + registry.invalid_records : ""),
    problems.has(registry.state) ? "warning" : "muted"));
  if (problems.has(registry.state)) blockers.push("Registro de execuções · " + states[registry.state]);
  const batchCards = ({number, agents}, heading) => Object.entries(agents).map(([agent, entry]) => {
    const [, task002, task003] = agentInfo[agent] ?? [];
    const name = agentCardName(agent, number, entry);
    const {run, process, log} = entry;
    const task = entry.roadmap_task ?? {"002": task002, "003": task003}[number] ?? "Descrição da tarefa indisponível";
    const editorial = tasks.get(task);
    const {report} = entry;
    const card = element("article");
    card.append(agentHeading(heading, name, entry), pairs([
      ["Tarefa", task],
      ["Estado editorial", editorial ? editorialLabel(editorial.state) +
        (roadmap.state === "stale" ? " · fonte desatualizada" : "") : "Sem registro no roadmap consultado"],
      ["Início", run ? time(run.started_at) + " · PID " + run.pid : "Registro inválido"],
      ["Fim aproximado", entry.finished_at ? time(entry.finished_at) : "Desconhecido"],
      ["Processo", states[process]],
      ["Log", logStatus(log)],
      ["Relatório", report.state === "available"
        ? report.name + " · arquivo verificado em leitura · " + time(report.modified) : fileStatus(report)],
      ["Resultado dos testes", report.state === "available" ? "Consulte o relatório local do lote" : "Sem evidência acessível"],
      ["Aceite técnico e humano", "Sem confirmação no registro do processo"],
    ]));
    if (number === current) {
      card.classList.add("agent-window");
      card.dataset.agent = agent;
      const previous = document.querySelector('#agents [data-agent="' + agent + '"] .agent-feed');
      const scroll = previous?.scrollTop ?? 0;
      const follow = !previous || previous.scrollHeight - previous.clientHeight - scroll < 24;
      const activity = Array.isArray(log.activity) ? log.activity : [];
      const recent = activity.slice(-1)[0];
      card.append(element("h4", "Última atividade pública registrada"),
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
  for (const [agent, {log, process}] of Object.entries(batches[0]?.agents ?? {})) {
    const name = agentInfo[agent]?.[0] ?? agent;
    if (problems.has(log.state)) blockers.push(name + " · log " + states[log.state].toLocaleLowerCase("pt-BR"));
    if (log.exit_code) blockers.push(name + " · saída do processo com código " + log.exit_code);
    if (process === "different process") blockers.push(name + " · PID e início divergentes do registro");
  }
  const signature = JSON.stringify([batches, artReports, roadmap?.state, [...tasks.values()].map(({id, state}) => [id, state])]);
  if (signature !== agentSignature) {
    agentSignature = signature;
    renderArtReports(artReports);
    const focusedAgent = document.activeElement?.closest("#agents [data-agent]")?.dataset.agent;
    const counts = executionCounts(batches[0]?.agents ?? {});
    replace("current-batch", element("h3", current ? "Lote atual · " + current : "Lote atual indisponível"),
      ...(current ? [element("p", "Ativos observados: " + counts.active + " · Finalizados: " + counts.finished
        + " · Sem confirmação: " + counts.unknown)] : []));
    replace("agents", ...(batches.length ? batchCards(batches[0], "h4") : []));
    const history = batches.slice(1).map(batch => {
      const section = element("section");
      const grid = element("div", undefined, "grid");
      grid.append(...batchCards(batch, "h5"));
      section.append(element("h4", "Lote " + batch.number), grid);
      return section;
    });
    replace("history", ...(history.length ? history : [element("p", "Sem lotes anteriores no registro consultado.")]));
    if (focusedAgent) document.querySelector('#agents [data-agent="' + focusedAgent + '"] .agent-feed')?.focus();
  }
  renderGit("source-git", data.git);
  renderGit("dashboard-git", data.dashboard_git);
  replace("process", pairs([
    ["Identidade", states[data.process.state]],
    ...(data.process.started ? [["Início", time(data.process.started)]] : []),
  ]));
}

const gateDomains = {
  technical: "Técnica", factual: "Fatos", rights: "Direitos e políticas",
  editorial: "Editorial", authorization: "Autorização humana",
};
const gateStates = {
  approved: "Aprovação humana registrada", blocked: "Bloqueado", pending: "Pendente",
  pass: "Conferido", fail: "Reprovado", invalid: "Evidência inválida",
};
const gateBlockers = {
  "manifest-missing": "Manifesto comercial ausente.",
  "manifest-invalid": "Manifesto comercial inválido.",
  "pipeline-not-ready": "Há etapas de produção sem entrega pronta e atual.",
  "pipeline-revision-mismatch": "O manifesto comercial pertence a outra revisão da produção.",
  "editorial-rubric": "A nota ponderada ou uma dimensão ficou abaixo do mínimo.",
  "authorization-pending": "Aguardando autorização humana para esta revisão.",
  "authorization-rejected": "O revisor humano rejeitou esta revisão.",
  "authorization-invalid": "A autorização humana é inválida ou pertence a outra revisão.",
};
const gateChecks = {
  full_decode: "decodificação integral", export_profile: "perfil de exportação",
  audio_and_silence: "áudio e silêncio", assets_and_bounds: "assets e limites de quadro",
  captions_and_timing: "legendas e sincronização", critical_tests: "testes críticos",
  source_per_claim: "fontes por afirmação", source_per_beat: "fontes por trecho narrativo",
  certainty_and_reconstructions: "nível de certeza e reconstituições",
  asset_and_voice_inventory: "inventário de assets e vozes",
  commercial_licenses_and_attribution: "licenças comerciais e atribuição",
  audience_and_platform_disclosures: "público e declarações exigidas pelas plataformas",
  hook_and_payoff: "abertura e desfecho", locale_adaptation: "adaptação por idioma",
  storyboard_and_safe_zones: "storyboard e áreas seguras",
  independent_mobile_playback: "revisão independente em celular",
  two_complete_versions: "duas versões completas", human_listening: "escuta humana",
};

function renderCommercialGate(gate, blockers) {
  const card = element("section");
  const messages = gate.blockers.map(code => {
    if (Object.hasOwn(gateBlockers, code)) return gateBlockers[code];
    const [domain, ...reason] = code.split("-");
    const label = Object.hasOwn(gateDomains, domain) ? gateDomains[domain] : "Evidência";
    const key = reason.join("-");
    const issue = {
      "hash-mismatch": "hash divergente", "evidence-missing": "arquivo ausente",
      "evidence-invalid": "arquivo inválido",
    }[key] ?? "verificação pendente ou reprovada"
      + (Object.hasOwn(gateChecks, key) ? " (" + gateChecks[key] + ")" : "");
    return label + " · " + issue;
  });
  card.append(element("h3", "Gate comercial v" + gate.schema_version),
    element("p", gateStates[gate.state]),
    pairs(Object.entries(gateDomains).map(([key, title]) => [title, gateStates[gate.domains[key]]])));
  if (gate.manifest_sha256) {
    card.append(pairs([["Revisão comercial", gate.revision], ["SHA-256 do manifesto", gate.manifest_sha256]]));
  }
  if (gate.score !== null) {
    card.append(element("p", "Nota editorial ponderada · " + gate.score.toLocaleString("pt-BR", {
      maximumFractionDigits: 4,
    }) + " / 10"));
  }
  if (messages.length) card.append(bullets(messages));
  blockers.push(...messages.map(message => "Gate comercial · " + message));
  return card;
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
  if (episode.commercial_gate) summary.push(renderCommercialGate(episode.commercial_gate, blockers));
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
    const dependencies = episode.dependencies[stage];
    card.append(element("p", "Depende de · " +
      (dependencies.map(dep => stageInfo[dep][0]).join(", ") || "Briefing do episódio"), "muted"));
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

function localPath(value) {
  const parts = value.replace(/\/$/, "").split("/");
  return parts.every(part => /^[\p{L}\p{N}_][\p{L}\p{N}_. -]{0,127}$/u.test(part)
    && !/[ .]$/.test(part) && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part))
    && (parts.length > 1 || value === "Dashboard" || parts[0].includes("."));
}

function copyPath(path) {
  const row = element("span", undefined, "copy-path");
  const label = element("code", path);
  const button = element("button", "Copiar caminho");
  button.type = "button";
  button.setAttribute("aria-label", "Copiar caminho " + path);
  const notice = element("span", undefined, "muted");
  notice.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(path);
      notice.textContent = "Caminho copiado.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(label);
      selection.removeAllRanges();
      selection.addRange(range);
      notice.textContent = "Caminho selecionado para cópia manual.";
    }
  });
  row.append(label, button, notice);
  return row;
}

function references(label, values, paths = false) {
  const group = element("div", undefined, "references");
  group.append(element("strong", label));
  if (!values?.length) {
    group.append(element("p", "Sem registro na fonte.", "muted"));
    return group;
  }
  const list = element("ul");
  for (const value of values) {
    const item = element("li");
    item.append(paths && localPath(value) ? copyPath(value) : element("span", value));
    list.append(item);
  }
  group.append(list);
  return group;
}

function planningSource(file, days) {
  const state = fileStatus(file) + (file.state === "stale" ? " · revisão há mais de " + days + " dias" : "");
  return [element("p", "Fonte local · " + state, problems.has(file.state) ? "warning" : "muted"), copyPath(file.path)];
}

function renderDecisions(file, days) {
  const grid = element("div", undefined, "grid records");
  const entries = [...(file.document?.entries ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  for (const row of entries) {
    const card = element("article");
    card.append(element("h3", row.id + " · " + row.decision), pairs([
      ["Data", row.date], ["Origem", row.source], ["Pedido resumido", row.request],
      ["Justificativa pública", row.rationale], ["Estado editorial", editorialLabel(row.status)],
      ["Próximo passo", row.next],
    ]), references("Alternativas", row.alternatives), references("Evidências", row.evidence, true));
    grid.append(card);
  }
  replace("decisions", ...planningSource(file, days),
    entries.length ? grid : element("p", "Sem decisões disponíveis."));
}

function executionRows(development) {
  const runs = new Map();
  for (const batch of development?.batches ?? []) {
    for (const [agent, entry] of Object.entries(batch.agents)) {
      const id = entry.roadmap_task;
      if (id && !runs.has(id + "/" + agent)) {
        runs.set(id + "/" + agent, {id, agent, batch: batch.number, ...agentExecutionStatus(entry)});
      }
    }
  }
  return [...runs.values()];
}

function agentLabel(agent) {
  return agentInfo[agent]?.[0] ?? "Sem responsável definido";
}

function executionLabel(run) {
  return run ? run.label + " · lote " + run.batch : "Execução não confirmada · sem registro correspondente";
}

function renderRoadmap(file, days, runs, registry) {
  const milestones = element("div", undefined, "grid records");
  const tasks = element("div", undefined, "grid records");
  const roadmap = file.document;
  for (const row of roadmap?.milestones ?? []) {
    const card = element("article");
    card.append(element("h4", row.id + " · " + row.title), pairs([
      ["Estado editorial", editorialLabel(row.status)], ["Dependências", row.depends_on.join(", ") || "Nenhuma"],
      ["Tarefas", row.tasks.join(", ") || "Nenhuma"],
    ]));
    milestones.append(card);
  }
  for (const row of roadmap?.tasks ?? []) {
    const card = element("article");
    // Cycle 009 is keyed by task and launcher agent, even if the editorial owner changes.
    const matches = runs.filter(run => run.id === row.id);
    const live = matches.map(run => agentLabel(run.agent) + " · " + executionLabel(run));
    card.append(element("h4", row.id + " · " + row.title), pairs([
      ["Responsável editorial", agentLabel(row.agent)], ["Estado editorial", editorialLabel(row.state)],
      ["Execução observada", live.join(" / ") || executionLabel()],
      ["Dependências diretas", row.depends_on?.join(", ") || (row.depends_on ? "Nenhuma" : "Sem registro na fonte")],
      ["Marcos", (roadmap.milestones.filter(milestone => milestone.tasks.includes(row.id))
        .map(milestone => milestone.id).join(", ")) || "Sem registro na fonte"],
      ["Critério de aceite", row.acceptance],
    ]), references("Insumos", row.inputs, true), references("Entregas previstas", row.outputs, true),
    references("Bloqueios", row.blockers));
    tasks.append(card);
  }
  const legacy = runs.filter(run => ["VC-003", "VC-004", "VC-006"].includes(run.id)
    && !roadmap?.tasks.some(task => task.id === run.id));
  const agentLink = element("a", "Consultar registros na página Agentes");
  agentLink.href = "#desenvolvimento";
  replace("planning", ...planningSource(file, days),
    ...(roadmap ? [element("p", "Revisão editorial · " + roadmap.as_of)] : []),
    element("p", "Registro de execuções · " + (registry ? fileStatus(registry) : "Indisponível")),
    agentLink, element("h3", "Marcos"),
    milestones.childElementCount ? milestones : element("p", "Sem marcos disponíveis."),
    element("h3", "Tarefas"), tasks.childElementCount ? tasks : element("p", "Sem tarefas disponíveis."),
    ...(legacy.length ? [element("h3", "Execuções de tarefas legadas"), bullets(legacy.map(run =>
      run.id + " · " + agentLabel(run.agent) + " · " + executionLabel(run)))] : []));
}

function showView(focus = false) {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.id === "conteudo") return; // Keep the skip link's destination and focus.
  const view = target?.dataset.view ?? "producao";
  for (const panel of document.querySelectorAll("[data-view]")) panel.hidden = panel.dataset.view !== view;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (focus && target?.dataset.view) target.focus();
}

let decisionSignature, roadmapSignature;
function renderPlanning(planning, development) {
  const {decisions, roadmap, stale_days: days} = planning;
  const runs = executionRows(development);
  const decisionsKey = JSON.stringify([decisions, days]);
  const roadmapKey = JSON.stringify([roadmap, days, runs, development?.registry]);
  if (decisionsKey !== decisionSignature) {
    renderDecisions(decisions, days);
    decisionSignature = decisionsKey;
  }
  if (roadmapKey !== roadmapSignature) {
    renderRoadmap(roadmap, days, runs, development?.registry);
    roadmapSignature = roadmapKey;
  }
}

let deliveriesSignature;
function renderDeliveries(rows) {
  const signature = JSON.stringify(rows);
  if (signature === deliveriesSignature) return;
  const cycles = new Map();
  for (const row of rows) {
    if (!cycles.has(row.cycle)) cycles.set(row.cycle, element("ul"));
    const item = element("li", row.task + " · " + row.label + " · " + (states[row.state] ?? states.unknown));
    item.append(element("br"), localPath(row.path) ? copyPath(row.path) : element("code", row.path));
    cycles.get(row.cycle).append(item);
  }
  replace("deliveries", ...(cycles.size
    ? [...cycles].flatMap(([cycle, list]) => [element("h3", "Ciclo " + cycle), list])
    : [element("p", "Sem entregas registradas.")]));
  deliveriesSignature = signature;
}

function render(data, planning) {
  const blockers = [...(data.delivery_blockers ?? [])];
  renderDevelopment(data, blockers, planning?.roadmap);
  renderEpisode(data, blockers);
  renderDeliveries(data.deliveries ?? []);
  replace("blockers", blockers.length ? bullets(blockers) : element("p", "Sem impedimentos detectados nas fontes consultadas."));
}

const refresh = document.getElementById("refresh");
let statusData, planningData;
async function readAPI(path) {
  const response = await fetch(path, {cache: "no-store", signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error("Falha na consulta");
  return response.json();
}
async function poll() {
  try {
    const [status, planning] = await Promise.allSettled([readAPI("/api/status"), readAPI("/api/planning")]);
    if (status.status === "fulfilled") statusData = status.value;
    if (planning.status === "fulfilled") planningData = planning.value;
    if (statusData) render(statusData, planningData);
    if (planningData) renderPlanning(planningData, statusData?.development);
    const failures = [];
    if (status.status === "rejected") failures.push("monitoramento");
    if (planning.status === "rejected") failures.push("planejamento");
    refresh.textContent = failures.length ? "Falha na atualização de " + failures.join(" e ")
      + ". Dados anteriores permanecem visíveis quando disponíveis."
      : "Última consulta em " + time(statusData.updated);
    refresh.className = failures.length ? "warning" : "";
  } catch {
    refresh.textContent = "Falha na atualização. Nova tentativa em breve.";
    refresh.className = "warning";
  } finally {
    setTimeout(poll, 5000);
  }
}

if (typeof window !== "undefined") {
  showView();
  window.addEventListener("hashchange", () => showView(true));
}
poll();
