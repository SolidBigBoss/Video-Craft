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
