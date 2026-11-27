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
    [{run:null,process:"invalid",log:{}}, "stopped"],
    [{run,process:"observed",log:{}}, "running"],
    [{run,process:"running",log:{}}, "running"],
    [{run,process:"finished",log:{exit_code:0}}, "success"],
    [{run,process:"finished",log:{exit_code:1}}, "error"],
    [{run,process:"finished",log:{exit_code:-1}}, "error"],
    [{run,process:"not running",log:{}}, "stopped"],
    [{run,process:"unknown",log:{exit_code:0}}, "stopped"],
    [{run,process:"different process",log:{}}, "error"],
    [{run,process:"finished",log:{}}, "stopped"]
  ]) assert.equal(status(input).kind,expected);
});
test("successful process does not imply approved delivery", () => {
  const value=status({run,process:"finished",log:{exit_code:0},report:{state:"missing"}});
  assert.equal(value.kind,"success");
  assert.match(value.detail,/Não significa entrega ou QA aprovado/);
});
