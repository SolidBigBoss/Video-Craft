"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const js = fs.readFileSync(path.join(__dirname, "../static/dashboard.js"), "utf8");
const sandbox = vm.createContext({document:{getElementById:()=>({})}, Intl, Date});
assert.match(js, /\npoll\(\);\s*$/);
vm.runInContext(js.replace(/\npoll\(\);\s*$/, ""), sandbox);
const status = sandbox.agentExecutionStatus;
const run = {pid:123};
test("all four execution states and uncertainty", () => {
  for (const [input,expected] of [
    [{run:null,process:"invalid",log:{}}, "unknown"],
    [{run,process:"observed",log:{}}, "running"],
    [{run,process:"running",log:{}}, "running"],
    [{run,process:"finished",log:{exit_code:0}}, "finished"],
    [{run,process:"finished",log:{exit_code:1}}, "failed"],
    [{run,process:"finished",log:{exit_code:-1}}, "failed"],
    [{run,process:"not running",log:{}}, "unknown"],
    [{run,process:"unknown",log:{exit_code:0}}, "unknown"],
    [{run,process:"different process",log:{}}, "unknown"],
    [{run,process:"finished",log:{}}, "unknown"]
  ]) assert.equal(status(input).kind,expected);
});
test("successful process does not imply approved delivery", () => {
  const value=status({run,process:"finished",log:{exit_code:0},report:{state:"missing"}});
  assert.equal(value.kind,"finished");
  assert.match(value.detail,/Aceite técnico e humano exige evidência própria/);
});

test("only ordinary relative paths are copyable", () => {
  for (const value of ["Dashboard", "Production/contracts/", "docs/notas públicas.md", "README.md"]) {
    assert.equal(sandbox.localPath(value), true, value);
  }
  for (const value of ["../secret", "C:/secret", "file:///secret", "javascript:alert(1)",
    "https://example.com", "a/../secret", "a/.git/config", "//host/file", "foo\\bar", "dir/NUL.txt",
    "dir/a%2fsecret", "dir/<script>", "dir//extra"]) {
    assert.equal(sandbox.localPath(value), false, value);
  }
});

test("roadmap retains the latest observed run for each task and agent", () => {
  const values = sandbox.executionRows({batches: [
    {number: "009", agents: {
      dashboard: {roadmap_task: "VC-009-DASH", run, process: "observed"},
      audio: {roadmap_task: "VC-009-SKILLS", run, process: "finished", log: {exit_code: 1}},
    }},
    {number: "006", agents: {audio: {roadmap_task: "VC-006", run, process: "finished", log: {exit_code: 0}}}},
    {number: "004", agents: {audio: {roadmap_task: "VC-006", run, process: "unknown"}}},
  ]});
  assert.equal(JSON.stringify(values.map(({id, batch, kind}) => [id, batch, kind])), JSON.stringify([
    ["VC-009-DASH", "009", "running"], ["VC-009-SKILLS", "009", "failed"], ["VC-006", "006", "finished"],
  ]));
});

test("public decisions render untrusted text as text and leave unsafe references inert", () => {
  function node(tag) {
    return {
      tag, children: [],
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      setAttribute() {},
      addEventListener() {},
      set innerHTML(_) { throw new Error("Planning text must never enter an HTML sink"); },
    };
  }
  const output = node("div");
  sandbox.document = {createElement: node, getElementById: () => output};
  sandbox.renderDecisions({state: "stale", path: "docs/development/decisions.json", document: {entries: [{
    id: "DEC-001", date: "2026-11-29", decision: "Decisão pública", source: "coordenação", status: "planned",
    request: "<img src=x>", rationale: "Justificativa", next: "Próximo passo",
    alternatives: [], evidence: ["javascript:alert(1)", "../private", "docs/evidência.md"],
  }]}}, 7);
  const walk = current => [current, ...current.children.flatMap(walk)];
  const nodes = walk(output);
  for (const value of ["<img src=x>", "javascript:alert(1)", "../private", "docs/evidência.md"]) {
    assert.ok(nodes.some(candidate => candidate.textContent === value), value);
  }
  assert.deepEqual(nodes.filter(candidate => candidate.tag === "code").map(candidate => candidate.textContent),
    ["docs/development/decisions.json", "docs/evidência.md"]);
  assert.ok(nodes.some(candidate => candidate.textContent?.includes("Desatualizado")));
  assert.equal(nodes.some(candidate => candidate.href), false);
});

test("new agents have labels", () => {
  assert.equal(sandbox.agentLabel("art"), "Arte e assets");
  assert.equal(sandbox.agentLabel("render"), "Composição e renderização");
});

test("batch 010 cards and counts distinguish the five agents and their outcomes", () => {
  const agents = {
    backend: {run, process: "observed", roadmap_task: "VC-010-SCENE"},
    audio: {run, process: "finished", log: {exit_code: 1}, roadmap_task: "VC-010-AUDIO"},
    dashboard: {run: {...run, task_id: "VC-003"}, process: "finished", log: {exit_code: 0},
      roadmap_task: "VC-010-QA"},
    art: {run, process: "unknown", roadmap_task: "VC-010-ART"},
    render: {run, process: "observed", roadmap_task: "VC-010-RENDER"},
  };
  assert.equal(sandbox.agentCardName("dashboard", "010", agents.dashboard), "Painel");
  assert.equal(sandbox.agentCardName("dashboard", "003", agents.dashboard), "Arte e rigging");
  assert.equal(JSON.stringify(sandbox.executionCounts(agents)),
    JSON.stringify({active: 2, finished: 2, unknown: 1}));
  const tasks = sandbox.executionRows({batches: [{number: "010", agents}]});
  assert.equal(JSON.stringify(tasks.map(row => [row.agent, row.id])),
    JSON.stringify(Object.entries(agents).map(([agent, entry]) => [agent, entry.roadmap_task])));
});

test("commercial gate renders high score and pending authorization separately", () => {
  const makeNode = tag => ({
    tag, children: [], append(...children) { this.children.push(...children); },
    set innerHTML(_) { throw new Error("Gate results must never enter an HTML sink"); },
  });
  sandbox.document = {createElement: makeNode};
  const blockers = [];
  const digest = "a".repeat(64);
  const card = sandbox.renderCommercialGate({schema_version: 1, state: "blocked", score: 9.5,
    revision: "r2", manifest_sha256: digest,
    domains: {technical: "pass", factual: "pass", rights: "pass", editorial: "pass", authorization: "pending"},
    blockers: ["authorization-pending"]}, blockers);
  const walk = node => [node.textContent, ...node.children.flatMap(walk)];
  assert.ok(walk(card).includes("Bloqueado"));
  assert.ok(walk(card).includes("Nota editorial ponderada · 9,5 / 10"));
  assert.ok(walk(card).includes("r2"));
  assert.ok(walk(card).includes(digest));
  assert.match(blockers[0], /Aguardando autorização humana/);
});

test("art report availability is independent of process and approval", () => {
  const makeNode = () => ({
    children: [], append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
  });
  const output = makeNode();
  sandbox.document = {createElement: makeNode, getElementById: () => output};
  sandbox.renderArtReports({"011": {state: "available", location: "source",
    modified: "2026-11-29T12:00:00Z"}});
  const walk = node => [node.textContent, ...node.children.flatMap(walk)].filter(Boolean);
  const text = walk(output).join(" ");
  assert.match(text, /ART-BATCH-011-REPORT.md.*aceite humano sem confirmação/);
  assert.match(text, /ART-BATCH-012-REPORT.md/);
});

test("deliveries group cycles and display filenames without creating file links", () => {
  const makeNode = tag => ({
    tag, children: [], append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    setAttribute() {}, addEventListener() {},
  });
  const output = makeNode("div");
  sandbox.document = {createElement: makeNode, getElementById: () => output};
  sandbox.renderDeliveries([
    {cycle: "012", task: "ÁUDIO", label: "Voz", state: "available", path: "Video Craft Audio/voz.wav"},
    {cycle: "013", task: "RENDER", label: "Prévia", state: "missing", path: "Video Craft Render/preview.mp4"},
  ]);
  assert.deepEqual(output.children.filter(node => node.tag === "h3").map(node => node.textContent),
    ["Ciclo 012", "Ciclo 013"]);
  const walk = node => [node, ...node.children.flatMap(walk)];
  const nodes = walk(output);
  assert.ok(nodes.some(node => node.textContent === "RENDER · Prévia · Ausente"));
  assert.ok(nodes.some(node => node.tag === "code" && node.textContent === "Video Craft Audio/voz.wav"));
  assert.ok(nodes.every(node => node.tag !== "a"));
});

test("delivery blockers appear in the panel as plain text", () => {
  const nodes = new Map();
  const makeNode = () => ({
    children: [], append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
  });
  sandbox.document = {createElement: makeNode, getElementById: id => {
    if (!nodes.has(id)) nodes.set(id, makeNode());
    return nodes.get(id);
  }};
  const {renderDevelopment, renderEpisode} = sandbox;
  sandbox.renderDevelopment = () => {};
  sandbox.renderEpisode = () => {};
  try {
    sandbox.render({delivery_blockers: ["Rasterizador Windows legado bloqueado por Code Integrity."]});
    assert.equal(nodes.get("blockers").children[0].children[0].textContent,
      "Rasterizador Windows legado bloqueado por Code Integrity.");
  } finally {
    Object.assign(sandbox, {renderDevelopment, renderEpisode});
  }
});
