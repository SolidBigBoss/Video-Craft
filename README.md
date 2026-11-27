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

The browser polls every five seconds and keeps the last successful snapshot
visible if a refresh fails. Event and development-log freshness uses the
file's modification time and defaults to one hour. Episode stage freshness
uses SHA-256 dependency hashes, as in the production orchestrator.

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
  Each manifest is capped at 1 MiB. Links and junctions below the source
  root are rejected for these reads.
- The event stream and `Production/codex-development.log` each show up to
  20 entries from the last 64 KiB. Events show recognized types, timestamps,
  stages, and statuses. The development tail shows recognized severity
  labels and marks other lines as hidden. This keeps free-form messages,
  prompts, error details, and paths out of the response.
- On Windows, append `--process-pid <pid> --process-exe '<absolute executable path>'`
  to check a process. The dashboard reports running only when the PID and
  executable path match a live process, and shows the reported start time
  so you can recognize restarts. Inaccessible process metadata is unknown.
  PID reuse by the same executable can be distinguished by the displayed
  start time.

The server binds to IPv4 loopback. The status endpoint and bundled assets
use read-only HTTP methods. Python's standard library serves the page and
collects status without a package installation.

Run the dashboard suite from this checkout:

```powershell
py -3.12 -B -m unittest discover -s Dashboard/tests -v
```

See [DEVELOPMENT.md](DEVELOPMENT.md) for the recorded verification results.
