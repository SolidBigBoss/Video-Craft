# Agent runner

Run from `Production` to list actionable stages and their worker payloads:

```powershell
python -m orchestrator.agent_runner canal-historia guerra-dos-emus --plan
```

To execute, supply `--config` with a trusted local command argv for each stage.
Use absolute executable and script paths for custom workers. The runner resolves
the exact arguments `{python}`, `{codex_worker}` and `{huashu_sample}` to the
current Python and the two repository adapters.

Each worker runs in a temporary directory with the runner's host permissions and
environment. It reads one UTF-8 JSON context on stdin and returns one UTF-8 schema
0.2 manifest on stdout. Input manifests are fingerprinted. Write output assets
under the worker's `assets/` and reference their hashes in the manifest. The runner
validates and installs them under the episode's stage-specific asset directory.
Independent ready QA is submitted manually after playback.

The retry budget defaults to zero and accepts 0–5 via configuration or `--retries`.
Timeouts and worker exit 75 are eligible. Terminal worker results, other exit codes
and invalid manifests end that stage attempt. Execution remains sequential.

`templates/codex-provider.json` is opt-in. The synthetic coordinator smoke uses
`python -m orchestrator.codex_smoke --execute-authorized-standalone` from
`Production`, in an independently authorized standalone session.
