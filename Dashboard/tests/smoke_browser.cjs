"use strict";

// Run with an installed Node.js 24+, Python and Chromium browser.
// The dashboard and the browser's debugging endpoint both use temporary loopback ports.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

async function waitFor(check) {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await delay(150);
  }
  throw new Error("Tempo esgotado na verificação");
}

async function connect(url) {
  const socket = new WebSocket(url);
  await once(socket, "open");
  let id = 0;
  const requests = new Map();
  socket.addEventListener("message", ({data}) => {
    const message = JSON.parse(data);
    const complete = requests.get(message.id);
    if (complete) complete(message);
  });
  return {
    close: () => socket.close(),
    send(method, params) {
      return new Promise((resolve, reject) => {
        const request = ++id;
        const timer = setTimeout(() => {
          requests.delete(request);
          reject(new Error("Sem resposta do navegador: " + method));
        }, 10000);
        requests.set(request, message => {
          requests.delete(request);
          clearTimeout(timer);
          if (message.error) reject(new Error(message.error.message));
          else resolve(message.result);
        });
        socket.send(JSON.stringify({id: request, method, params}));
      });
    },
  };
}

async function stop(child) {
  if (child?.pid && child.exitCode === null && child.signalCode === null) {
    const closed = once(child, "exit");
    child.kill();
    await closed;
  }
}

async function fixtureServer() {
  const entries = JSON.parse(await fs.readFile("docs/development/decisions.json", "utf8"));
  const roadmap = JSON.parse(await fs.readFile("docs/development/roadmap.json", "utf8"));
  entries.entries[0].request = '<img src="data:," onerror="window.executed=true">';
  entries.entries[0].evidence.push("javascript:alert(1)", "../private");
  const now = new Date().toISOString();
  const file = {state: "available", modified: now};
  const stages = Object.fromEntries(["content-research", "script-engine", "art-direction", "character-design",
    "audio-engine", "storyboard-engine", "rendering-engine", "quality-assurance", "publishing"].map(id => [id, "waiting"]));
  const development = {registry: file, current_batch: "010",
    art_reports: {"011": {...file, location: "source"}, "012": {state: "missing"}},
    batches: [{number: "010", agents: Object.fromEntries(
      ["backend", "audio", "dashboard", "art", "render"].map(agent => [agent, {
        run: {pid: 123, started_at: now}, process: "finished",
        log: {...file, items: [], exit_code: agent === "audio" ? 1 : 0},
        report: {state: "missing"},
      }]))}, {number: "009", agents: {
    dashboard: {roadmap_task: "VC-009-DASH", run: {pid: 123, started_at: now}, process: "finished",
      log: {...file, items: [], exit_code: 0, activity: [{kind: "feedback", text: "Verificação pública"}]},
      report: {state: "missing"}},
  }}]};
  const status = {
    deliveries: [{cycle: "013", task: "RENDER", label: "Prévia PT-BR", state: "missing",
      path: "Video Craft Render/tools/render-batch-013/preview-pt-BR.mp4"}],
    updated: now, development, git: {state: "missing"}, dashboard_git: {state: "missing"},
    process: {state: "not configured"}, events: {...file, items: []},
    episode: {channel: "canal-historia", id: "guerra-dos-emus", ...file, stages,
      dependencies: Object.fromEntries(Object.keys(stages).map(id => [id, []])),
      qa: "pending", pilot_target_seconds: 42, pilot_treatment: {state: "missing"}, sample: {state: "missing"},
      commercial_gate: {schema_version: 1, state: "blocked", revision: "fixture",
        manifest_sha256: "a".repeat(64), score: null, blockers: ["authorization-pending"],
        domains: {technical: "pass", factual: "pending", rights: "pending", editorial: "pending", authorization: "pending"}}},
  };
  const data = {stale_days: 7,
    decisions: {...file, state: "stale", path: "docs/development/decisions.json", document: entries},
    roadmap: {...file, path: "docs/development/roadmap.json", document: roadmap}};
  const files = new Map([
    ["/", ["text/html", await fs.readFile("Dashboard/static/index.html")]],
    ["/dashboard.js", ["text/javascript", await fs.readFile("Dashboard/static/dashboard.js")]],
    ["/dashboard.css", ["text/css", await fs.readFile("Dashboard/static/dashboard.css")]],
    ["/api/status", ["application/json", JSON.stringify(status)]],
    ["/api/planning", ["application/json", JSON.stringify(data)]],
  ]);
  const server = http.createServer((req, res) => {
    const response = files.get(req.url);
    if (!response) return res.writeHead(404).end();
    res.writeHead(200, {"Content-Type": response[0] + "; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'"});
    res.end(response[1]);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
}

async function smoke(python, chromium, sourceRoot) {
  assert.ok(python && chromium, "Informe o Python nativo (ou --fixture) e o navegador.");
  const fixture = python === "--fixture" ? await fixtureServer() : null;
  const tempRoot = await fs.realpath(os.tmpdir());
  const profile = await fs.mkdtemp(path.join(tempRoot, "video-craft-browser-"));
  let server, browser, cdp, url;
  try {
    if (fixture) {
      url = "http://127.0.0.1:" + fixture.address().port;
      console.log("Modo fixture HTTP do frontend");
    } else {
      server = spawn(python, ["-B", "-m", "Dashboard", "--port", "0", ...(sourceRoot ? ["--source-root", sourceRoot] : [])]);
      server.stderr.pipe(process.stderr);
      let output = "", launchError;
      server.on("error", error => { launchError = error; });
      server.stdout.on("data", chunk => { output += chunk.toString(); });
      url = await waitFor(() => {
        if (launchError) throw launchError;
        if (server.exitCode !== null) throw new Error("Dashboard encerrou com código " + server.exitCode);
        return output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      });
    }
    const response = await fetch(url + "/api/status");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-security-policy"), /default-src 'none'/);
    const status = await response.json();
    assert.equal(status.episode.id, "guerra-dos-emus");
    assert.notEqual(new URL(url).port, "8765");
    const {registry, current_batch: current, batches} = status.development;
    assert.equal(current, batches[0]?.number ?? null);
    assert.equal(status.episode.pilot_target_seconds, 42);
    const planning = await (await fetch(url + "/api/planning")).json();
    console.log("HTTP 200", url, "registro:", registry.state, "lotes:", batches.map(batch => batch.number),
      "QA:", status.episode.qa, "amostra:", status.episode.sample.state);

    browser = spawn(chromium, [
      "--headless=new", "--disable-background-networking", "--disable-component-update",
      "--disable-sync", "--no-first-run", "--no-default-browser-check", "--no-proxy-server",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
      "--user-data-dir=" + profile, "about:blank",
    ], {stdio: ["ignore", "ignore", "pipe"]});
    browser.stderr.setEncoding("utf8");
    const diagnostics = new Set();
    browser.stderr.on("data", chunk => {
      for (const [pattern, label] of [
        [/sandbox|access is denied|access denied/i, "restrição de acesso ou sandbox"],
        [/renderer process|child process/i, "falha de processo filho ou renderizador"],
        [/gpu process/i, "falha de processo GPU"],
      ]) {
        if (pattern.test(chunk) && !diagnostics.has(label)) {
          diagnostics.add(label);
          console.log("Diagnóstico Chromium · " + label);
        }
      }
    });
    const debugPort = await waitFor(async () => {
      try {
        return (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
      } catch (error) {
        if (!["ENOENT", "EBUSY"].includes(error.code)) throw error;
      }
    });
    const tabs = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
    cdp = await connect(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
    const navigation = await cdp.send("Page.navigate", {url});
    assert.equal(navigation.errorText, undefined);
    console.log("Navegação iniciada no Chromium.");
    async function evaluate(expression) {
      const result = await cdp.send("Runtime.evaluate", {expression, returnByValue: true});
      assert.ok(!result.exceptionDetails, "Avaliação de interface falhou");
      return result.result.value;
    }
    await waitFor(() => evaluate('document.querySelector("#refresh")?.textContent.startsWith("Última consulta em")'));
    console.log("Interface carregada e APIs consultadas.");
    assert.deepEqual(await evaluate('[...document.querySelectorAll("nav a")].map(node => node.textContent)'),
      ["Visão geral", "Agentes", "Conversas e decisões", "Backlog e roadmap", "Entregas"]);
    assert.equal(await evaluate('document.querySelectorAll("#deliveries a").length'), 0);
    if (fixture) assert.match(await evaluate('document.querySelector("#deliveries").textContent'), /Ciclo 013.*RENDER.*Ausente.*preview-pt-BR\.mp4/s);
    assert.equal(await evaluate("document.documentElement.lang"), "pt-BR");
    const agents = Object.values(batches[0]?.agents ?? {});
    assert.equal(await evaluate('document.querySelector("#current-batch").textContent'),
      current ? "Lote atual · " + current : "Lote atual indisponível");
    assert.equal(await evaluate('document.querySelectorAll("#agents article").length'), agents.length);
    assert.equal(await evaluate('document.querySelectorAll("#agents .agent-feed").length'), agents.length);
    assert.deepEqual(await evaluate('[...document.querySelectorAll("#agents .agent-execution")].map(n => n.dataset.state)'),
      agents.map(a => a.run && a.process === "finished" && Number.isInteger(a.log.exit_code)
        ? (a.log.exit_code === 0 ? "finished" : "failed")
        : a.run && ["observed","running"].includes(a.process) ? "running" : "unknown"));
    assert.equal(await evaluate('document.querySelectorAll("#history section").length'), Math.max(0, batches.length - 1));
    assert.match(await evaluate('document.querySelector("#art-reports").textContent'),
      /ART-BATCH-011-REPORT\.md.*ART-BATCH-012-REPORT\.md/s);
    assert.equal(await evaluate('document.querySelectorAll("#episode article").length'), 9);
    assert.equal(await evaluate('document.querySelectorAll("#planning article").length'),
      (planning.roadmap.document?.tasks.length ?? 0) + (planning.roadmap.document?.milestones.length ?? 0));
    assert.equal(await evaluate('document.querySelectorAll("#decisions article").length'),
      planning.decisions.document?.entries.length ?? 0);
    assert.equal(await evaluate('document.querySelector("#impedimentos").textContent.includes("aguardam dependências")'),
      Object.values(status.episode.stages).includes("waiting"));
    assert.equal(await evaluate('document.querySelector("#episode").textContent.includes("QA pendente")'),
      status.episode.qa === "pending");
    assert.match(await evaluate('document.querySelector("#episode").textContent'), /Meta editorial · 42 s/);
    assert.equal(await evaluate('document.querySelector("#episode").textContent.includes("Corte editorial en-US")'),
      status.episode.pilot_treatment.state === "available");
    assert.equal(await evaluate('document.querySelector("#episode").textContent.includes("Prévia audiovisual do lote 003")'),
      status.episode.sample.state === "available");
    assert.match(await evaluate('document.querySelector("#planning").textContent'), /docs\/development\/roadmap.json/);
    assert.equal(await evaluate('document.querySelector("#desenvolvimento").textContent.includes("Consulte o relatório local do lote")'),
      batches.some(batch => Object.values(batch.agents).some(agent => agent.report.state === "available")));
    const widthFits = "document.documentElement.scrollWidth <= innerWidth";
    assert.equal(await evaluate('document.querySelector("#refresh").getAttribute("role")'), "status");
    await cdp.send("Input.dispatchKeyEvent", {type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9});
    await cdp.send("Input.dispatchKeyEvent", {type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9});
    assert.equal(await evaluate('document.activeElement.getAttribute("href")'), "#conteudo");
    await cdp.send("Input.dispatchKeyEvent", {type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13});
    await cdp.send("Input.dispatchKeyEvent", {type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13});
    assert.equal(await evaluate("document.activeElement.id"), "conteudo");
    if (fixture) {
      assert.equal(agents.length, 5);
      assert.match(await evaluate('document.querySelector("#episode").textContent'), /SHA-256 do manifestoa{64}/);
      assert.match(await evaluate('document.querySelector("#art-reports").textContent'), /aceite humano sem confirmação/);
      assert.equal(await evaluate('document.querySelector("#decisions img") === null'), true);
      assert.equal(await evaluate('document.querySelector("#decisions").textContent.includes("<img")'), true);
      assert.equal(await evaluate('document.querySelectorAll(\'#decisions a[href^="javascript:"]\').length'), 0);
      assert.equal(await evaluate('document.querySelector("#decisions").textContent.includes("Desatualizado")'), true);
      assert.match(await evaluate('document.querySelector("#planning").textContent'), /Planejado.*Execução concluída · lote 009/s);
    }
    for (const view of ["entregas", "desenvolvimento", "decisoes", "planejamento", "producao"]) {
      await evaluate('document.querySelector(\'nav a[href="#' + view + '"]\').click()');
      await waitFor(() => evaluate('document.activeElement.id === ' + JSON.stringify(view)));
      assert.equal(await evaluate('document.querySelector("nav [aria-current=page]").hash'), "#" + view);
      for (const width of [1280, 360]) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {width, height: 800, deviceScaleFactor: 1, mobile: false});
        assert.equal(await evaluate(widthFits), true, "Rolagem horizontal em " + width + " px · " + view);
      }
    }
    await evaluate('document.querySelector("#ajuda summary").click()');
    assert.equal(await evaluate('document.querySelector("#ajuda").open'), true);
    if (fixture) await new Promise(resolve => fixture.close(resolve));
    else await stop(server);
    await assert.rejects(fetch(url + "/api/status"));
    await waitFor(() => evaluate('document.querySelector("#refresh").textContent.includes("Falha na atualização")'));
    assert.equal(await evaluate('document.querySelector("#ajuda").open'), true);
    console.log("Interface real validada em 1280 e 360 px, com teclado, glossário e falha de atualização.");
    console.log("Servidor temporário encerrado.");
  } finally {
    if (cdp) {
      try { await cdp.send("Browser.close"); } catch { /* The connection may close before the reply. */ }
      cdp.close();
    }
    await stop(browser);
    await stop(server);
    fixture?.close();
    const resolved = await fs.realpath(profile);
    assert.equal(path.dirname(resolved), tempRoot);
    assert.match(path.basename(resolved), /^video-craft-browser-[a-z0-9]+$/i);
    await fs.rm(resolved, {recursive: true, force: true, maxRetries: 5, retryDelay: 300});
  }
}

smoke(process.argv[2], process.argv[3], process.argv[4]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
