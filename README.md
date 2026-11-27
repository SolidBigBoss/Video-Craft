# Video Craft

Framework local de produção audiovisual multiagente em Python 3.12.

## Estrutura
- Production/orchestrator: pipeline, agentes, contratos e monitor.
- Production/skills: especializações.
- Production/engines: integrações com motores.
- Production/templates: configurações e contratos.
- Production/tests: testes automatizados.

Motores externos, ferramentas instaladas e dados de episódios ficam fora do Git. Instalações locais: Huashu-Motion 0.6.1, Stickman Video Director (snapshot da branch main; revisão exata ainda não registrada), Codex CLI 0.172.0, FFmpeg e Piper. Consulte Production/README.md.

## Testes
No PowerShell, a partir da raiz:
```powershell
cd Production
python -m unittest discover -s tests -v
```

Estado: MVP experimental; pipeline audiovisual ponta a ponta ainda não validado.

## Local status dashboard

From this checkout, run the dashboard with Python 3.12 and Git on your PATH.

```powershell
py -3.12 -B -m Dashboard
```

Open <http://127.0.0.1:8765/>. Stop the foreground server with **Ctrl+C**.
The default source is `D:\Video Craft` and the selected episode is
`canal-historia/guerra-dos-emus`. To select another source or episode:

```powershell
py -3.12 -B -m Dashboard --source-root 'D:\Video Craft' --channel canal-historia --episode guerra-dos-emus --port 8765 --stale-after 3600
```

The pt-BR dashboard groups development, audiovisual production, planning,
and blockers. The browser polls every five seconds after each completed
request and keeps the last successful snapshot visible if a refresh fails.
Event, run registry and log freshness uses the file's modification time
and defaults to one hour. Stage freshness uses SHA-256 dependency hashes.

- The working-tree card shows the branch, commit, and counts of staged,
  unstaged, untracked, and conflicted entries. Git filenames stay out of
  the response. Unrecognized or credential-like branch names display as
  unknown. Run under an account with read access and Git ownership trust
  for the source. Git status may report unknown when ownership checks fail,
  external filters or config includes are present, or collection exceeds its
  output or time budget.
- Episode IDs accept 1–64 lowercase ASCII letters, digits, and hyphens,
  starting with a letter or digit. The dashboard reads the selected
  episode's `brief.json`, the orchestrator's fixed stage manifest filenames,
  and `events.jsonl` under `Production/channels/<channel>/episodes/<episode>/`.
  Each manifest is capped at 1 MiB. The dashboard validates schema 0.2
  and its required assets in the episode directory before marking a
  deliverable ready. Links and junctions below the source root are rejected.
- The event stream and each allowlisted log are sampled over their last
  64 KiB, with up to 20 entries. The dashboard reads the three batch 002
  logs, optional historical logs and the coordinator's
  `Production/development-runs.jsonl`. Results use allowlisted metadata,
  recognized severity labels and a terminal exit code, when present.
- On Windows, append `--process-pid <pid> --process-exe '<absolute executable path>'`
  to check a process. The dashboard reports running only when the PID and
  executable path match a live process, and shows the reported start time
  so you can recognize restarts. Inaccessible process metadata is unknown.
  For Windows venvs, use the executable image for the selected PID.
  The launcher and the base interpreter can have separate PIDs.

The server binds to IPv4 loopback. The status endpoint and bundled assets
use read-only HTTP methods. Python's standard library serves the page and
collects status without a package installation.

Run the dashboard suite from this checkout:

```powershell
py -3.12 -B -m unittest discover -s Dashboard/tests -v
```

See [the batch 002 report](docs/development/reports/DASHBOARD-BATCH-002-REPORT.md) for the commands and verification results.

## Organização de documentos e logs

Consulte [docs/development/README.md](docs/development/README.md) para a estrutura de tarefas, relatórios, logs e Agent Deck.
