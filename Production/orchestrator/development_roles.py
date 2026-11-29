"""Stable role registry shared by launcher and dashboard. Legacy IDs remain valid."""
import re

ROLES = {
    "backend": "codex-development",
    "audio": "codex-audio",
    "dashboard": "codex-dashboard",
    "art": "codex-art",
    "render": "codex-render",
}
REPORT_PREFIXES = {
    "backend": "DEVELOPMENT",
    "audio": "AUDIO",
    "dashboard": "DASHBOARD",
    "art": "ART",
    "render": "RENDER",
}
TASK_ID = re.compile(r"VC-[0-9]{3}(?:-[A-Z][A-Z0-9]{0,23})?", re.ASCII)
