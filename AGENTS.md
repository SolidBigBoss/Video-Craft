# Video Craft — development instructions

Own the requested implementation batch end to end. Work in small coherent changes, inspect actual files before editing, run tests and correct failures. Use Python 3.12 standard library unless a dependency is justified. Keep engines/ as the integration directory. Preserve existing local episodes, installed engines, tools, and credentials; never stage ignored files or read secrets. Do not change main, push, publish content, install new software, use paid APIs, or weaken sandbox settings without explicit authorization. Do not manufacture test results, sources, agent outputs or media quality claims.

Use actual artifacts and explicit blockers. Record decisions, tests, limitations and remaining work in DEVELOPMENT.md, and append concise dated milestones to a human-readable development log (DEVELOPMENT.md or its tracked companion). For local execution traces, write only safe metadata, never tokens, credentials or raw sensitive prompts. Keep existing user-facing production logs functional. Prefer a complete tested implementation over stopping at a plan.

## Current milestone: stabilize multi-agent production
1. Fix Windows UTF-8 end to end (parent and child processes, stdout/stderr, Codex worker). Capture safe bounded error diagnostics and preserve events on failures.
2. Add bounded configurable retries for transient failures only; do not retry quota, auth, validation, or deliberate blocked results blindly. Verify dependency invalidation and resumability.
3. Define explicit typed per-stage deliverable schemas for text and media, plus a safe episode-relative asset handoff with containment checks, existence and hashes. Distinguish draft from actual ready outputs. Migrate compatibly or document migration; preserve historical data.
4. Improve execution planning and dependency correctness: stages receive all necessary direct inputs; identify parallel-ready tasks, but only implement actual concurrency if state/event writes are safely serialized and tested. Independent QA must remain pending if actual playback unavailable.
5. Implement read-only native engine discovery and diagnostics in Production/engines (Stickman/Huashu), using documented local CLI paths. No fake rendering. If feasible implement a real local Piper narration worker using installed tools and verified voice files, with measured audio duration and test fixture coverage; do not download models or synthesize a whole episode unless authorized. Do not call other Codex sessions recursively.
6. Add tests covering failure, invalid manifests, stale data, path traversal, UTF-8, retries, monitoring and any new code. Run full test suite; document actual commands and results.
7. Leave repository on this feature branch with changes available for review. Do not commit or push; parent reviewer will inspect and decide. Record missing capabilities and next executable steps. Do not implement unrelated UI.

Continue independent work through all feasible items without asking for routine confirmations; when genuinely blocked, record the blocker and proceed with independent tasks.

## Development file layout
For new batches, put task scopes in docs/development/tasks/ and reports in docs/development/reports/. Use Production/logs/development/<agent>/ for development logs, Production/logs/tests/ for test logs, and Production/logs/diagnostics/ for diagnostic logs. Prefer the coordinator launcher described in docs/development/README.md. Do not move active logs or stage runtime files.
