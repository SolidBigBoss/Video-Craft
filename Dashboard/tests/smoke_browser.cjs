"use strict";

// Run with an installed Node.js 24+, Python and Chromium browser.
// The dashboard and the browser's debugging endpoint both use temporary loopback ports.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs/promises");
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

async function smoke(python, chromium) {
  assert.ok(python && chromium, "Informe os caminhos do Python nativo e do navegador.");
  const tempRoot = await fs.realpath(os.tmpdir());
  const profile = await fs.mkdtemp(path.join(tempRoot, "video-craft-browser-"));
  let server, browser, cdp, url;
  try {
    server = spawn(python, ["-B", "-m", "Dashboard", "--port", "0"]);
    let output = "";
    server.stdout.on("data", chunk => { output += chunk.toString(); });
    server.stderr.pipe(process.stderr);
    url = await waitFor(() => output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]);
    const response = await fetch(url + "/api/status");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-security-policy"), /default-src 'none'/);
    const status = await response.json();
    assert.equal(status.episode.id, "guerra-dos-emus");
    assert.deepEqual(Object.keys(status.agents), ["backend", "audio", "dashboard"]);
    console.log("HTTP 200", url, "registro:", status.registry.state, "estágios:", status.episode.stages);
    console.log("Logs do lote:", Object.fromEntries(Object.entries(status.agents)
      .map(([agent, data]) => [agent, {state: data.log.state, exit: data.log.exit_code, process: data.process.state}])));

    browser = spawn(chromium, [
      "--headless=new", "--disable-background-networking", "--disable-component-update",
      "--disable-sync", "--no-first-run", "--no-default-browser-check", "--no-proxy-server",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
      "--user-data-dir=" + profile, "about:blank",
    ], {stdio: "ignore"});
    const debugPort = await waitFor(async () => {
      try {
        return (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    });
    const tabs = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
    cdp = await connect(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
    await cdp.send("Page.navigate", {url});
    async function evaluate(expression) {
      const result = await cdp.send("Runtime.evaluate", {expression, returnByValue: true});
      assert.ok(!result.exceptionDetails, "Avaliação de interface falhou");
      return result.result.value;
    }
    await waitFor(() => evaluate('document.querySelector("#refresh")?.textContent.startsWith("Última consulta em")'));
    assert.deepEqual(await evaluate('[...document.querySelectorAll("main h2")].map(node => node.textContent)'),
      ["Desenvolvimento", "Produção audiovisual", "Planejamento", "Impedimentos"]);
    assert.equal(await evaluate("document.documentElement.lang"), "pt-BR");
    assert.equal(await evaluate('document.querySelectorAll("#agents article").length'), 3);
    assert.equal(await evaluate('document.querySelectorAll("#episode article").length'), 9);
    assert.equal(await evaluate('document.querySelectorAll("#planejamento li strong").length'), 10);
    assert.equal(await evaluate('document.querySelector("#impedimentos").textContent.includes("aguardam dependências")'),
      Object.values(status.episode.stages).includes("waiting"));
    assert.equal(await evaluate('document.querySelector("#agents article:last-child").textContent.includes("Consulte o relatório local do lote")'),
      status.reports.dashboard.state === "available");
    const widthFits = "document.documentElement.scrollWidth <= innerWidth";
    for (const width of [1280, 360]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {width, height: 800, deviceScaleFactor: 1, mobile: false});
      assert.equal(await evaluate(widthFits), true, "Rolagem horizontal em " + width + " px");
    }
    assert.equal(await evaluate('document.querySelector("#refresh").getAttribute("role")'), "status");
    await cdp.send("Input.dispatchKeyEvent", {type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9});
    await cdp.send("Input.dispatchKeyEvent", {type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9});
    assert.equal(await evaluate('document.activeElement.getAttribute("href")'), "#conteudo");
    await cdp.send("Input.dispatchKeyEvent", {type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13});
    await cdp.send("Input.dispatchKeyEvent", {type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13});
    assert.equal(await evaluate("document.activeElement.id"), "conteudo");
    await evaluate('document.querySelector("#ajuda summary").click()');
    assert.equal(await evaluate('document.querySelector("#ajuda").open'), true);
    await stop(server);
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
    const resolved = await fs.realpath(profile);
    assert.equal(path.dirname(resolved), tempRoot);
    assert.match(path.basename(resolved), /^video-craft-browser-[a-z0-9]+$/i);
    await fs.rm(resolved, {recursive: true, force: true, maxRetries: 5, retryDelay: 300});
  }
}

smoke(process.argv[2], process.argv[3]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
