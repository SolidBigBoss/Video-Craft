"use strict";

const labels = {
  "episode_created": "Episode created",
  "agent_started": "Agent started",
  "agent_finished": "Agent finished",
  "agent_failed": "Agent failed",
  "stage_submitted": "Stage submitted",
};

function element(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function localTime(value) {
  return new Date(value).toLocaleString();
}

function pairs(values, className) {
  const list = document.createElement("dl");
  if (className) list.className = className;
  for (const [label, value] of Object.entries(values)) {
    list.append(element("dt", label), element("dd", value ?? "Unknown"));
  }
  return list;
}

function panel(id, state, children = []) {
  const warning = ["unknown", "stale", "missing", "not running", "different process"].includes(state);
  document.getElementById(id).replaceChildren(
    element("p", state[0].toUpperCase() + state.slice(1), warning ? "warning" : "muted"),
    ...children,
  );
}

function showTail(id, tail, format) {
  const children = [];
  if (tail.modified) children.push(element("p", "File updated " + localTime(tail.modified), "muted"));
  if (tail.items.length) {
    const list = document.createElement("ul");
    list.replaceChildren(...tail.items.map(item => element("li", format(item))));
    children.push(list);
  } else if (tail.modified) {
    children.push(element("p", "No recent entries"));
  }
  panel(id, tail.state, children);
}

function render(data) {
  const git = data.git;
  panel("git", git.state, git.changes ? [pairs({
    Branch: git.branch, Commit: git.commit, Staged: git.changes.staged,
    Unstaged: git.changes.unstaged, Untracked: git.changes.untracked, Conflicts: git.changes.conflicts,
  })] : []);
  panel("process", data.process.state, data.process.started
    ? [element("p", "Started " + localTime(data.process.started))] : []);

  const episode = data.episode;
  const details = [element("p", episode.channel + " / " + episode.id)];
  if (Object.keys(episode.stages).length) details.push(pairs(episode.stages, "stages"));
  panel("episode", episode.state, details);
  showTail("events", data.events, item =>
    [localTime(item.time), labels[item.event], item.stage, item.status].filter(Boolean).join(" · "));
  showTail("development", data.development, item => item);
}

const refresh = document.getElementById("refresh");
let lastUpdated;

async function poll() {
  try {
    const response = await fetch("/api/status", {cache: "no-store", signal: AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error("Status request failed");
    const data = await response.json();
    render(data);
    lastUpdated = localTime(data.updated);
    refresh.textContent = "Last updated " + lastUpdated;
    refresh.className = "";
  } catch {
    refresh.textContent = lastUpdated
      ? "Update failed. Showing stale data from " + lastUpdated + ". Retrying…"
      : "Status unavailable. Retrying…";
    refresh.className = "warning";
  } finally {
    setTimeout(poll, 5000);
  }
}

poll();
