# Development log

## 2026-11-26 · Local status dashboard

Implemented the loopback dashboard in the dashboard worktree. It uses the
orchestrator's stage definitions and validation with separately bounded
reads and a read-only Git status collector. The UI polls every five seconds.
Git changes are shown as counts, and the development tail uses severity
labels or a hidden-message marker to protect free-form content. Windows
process verification requires a PID and absolute executable path.

Verification on Windows with Python 3.12.10:

- Dashboard suite, `python -B -m unittest discover -s Dashboard/tests -v`:
  **9 passed**. Fixtures cover Git counts and index preservation, manifest
  dependency hashes, stale and missing inputs, payload filtering, bounded
  tails, link rejection, process identity, and HTTP access controls.
- Existing production suite, `python -B -m unittest discover -s tests -v`
  from `Production` (with the temporary fixture directory pointed at the
  worktree): **4 passed**.
- Live-source smoke test: the page, JavaScript, CSS, and status endpoint
  returned HTTP 200 on an ephemeral loopback port. The status response
  contained the source branch and commit, 9 stages for `guerra-dos-emus`,
  11 production events, and 20 sanitized development entries. The smoke
  server shut down after verification.
- Browser script syntax, `node --check Dashboard/static/dashboard.js`: passed.

The source has multiple Git worktrees. The Git collector reads per-worktree
configuration only when Git's worktree configuration extension is enabled.
Process checks for the live source require a configured process; verification
used the Python test process and separate mismatch and missing-PID checks.
