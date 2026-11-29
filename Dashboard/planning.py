"""Validate and project the coordinator's two public planning documents."""
import json
import re
from datetime import date, datetime, timezone

from Dashboard.status import LOG_PREFIXES, TASK_ID, read_source, timestamp, unique_fields

LIMIT = 128 * 1024
MAX_ROWS = 100
MAX_ITEMS = 24
DECISION_ID = re.compile(r"DEC-[0-9]{3,6}", re.ASCII)
MILESTONE_ID = re.compile(r"M[0-9]{2,6}", re.ASCII)
STATE = re.compile(r"[a-z][a-z0-9_-]{0,39}", re.ASCII)
DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", re.ASCII)
DECISIONS = ("docs", "development", "decisions.json")
ROADMAP = ("docs", "development", "roadmap.json")


def fields(value, required, optional=()):
    if not isinstance(value, dict) or not set(required) <= value.keys() <= set(required) | set(optional):
        raise ValueError("Unexpected fields")


def token(value, pattern):
    if not isinstance(value, str) or not pattern.fullmatch(value):
        raise ValueError("Invalid token")


def day(value):
    token(value, DAY)
    return date.fromisoformat(value)


def public_text(value):
    if (not isinstance(value, str) or not 1 <= len(value) <= 2000 or not value.strip()
            or any(not char.isprintable() for char in value)):
        raise ValueError("Invalid public text")


def array(value, validate, limit=MAX_ITEMS):
    if not isinstance(value, list) or len(value) > limit:
        raise ValueError("Invalid list")
    for item in value:
        validate(item)


def ids(value, pattern):
    array(value, lambda item: token(item, pattern))
    if len(set(value)) != len(value):
        raise ValueError("Duplicate reference")


def decisions(document):
    fields(document, ("schema_version", "entries"))

    def entry(row):
        fields(row, ("id", "date", "source", "request", "decision", "rationale",
                     "status", "evidence", "alternatives", "next"))
        token(row["id"], DECISION_ID)
        day(row["date"])
        token(row["status"], STATE)
        for key in ("source", "request", "decision", "rationale", "next"):
            public_text(row[key])
        for key in ("evidence", "alternatives"):
            array(row[key], public_text)

    array(document["entries"], entry, MAX_ROWS)
    index(document["entries"])
    return max((day(row["date"]) for row in document["entries"]), default=None)


def index(rows):
    by_id = {row["id"]: row for row in rows}
    if len(by_id) != len(rows):
        raise ValueError("Duplicate ID")
    return by_id


def roadmap(document):
    fields(document, ("schema_version", "as_of", "milestones", "tasks"))
    revision = day(document["as_of"])

    def milestone(row):
        fields(row, ("id", "title", "status", "tasks", "depends_on"))
        token(row["id"], MILESTONE_ID)
        public_text(row["title"])
        token(row["status"], STATE)
        ids(row["tasks"], TASK_ID)
        ids(row["depends_on"], MILESTONE_ID)

    def task(row):
        fields(row, ("id", "agent", "title", "state", "acceptance"),
               ("depends_on", "inputs", "outputs", "blockers"))
        token(row["id"], TASK_ID)
        if row["agent"] not in (*LOG_PREFIXES, "unassigned"):
            raise ValueError("Invalid owner")
        token(row["state"], STATE)
        for key in ("title", "acceptance"):
            public_text(row[key])
        for key in ("inputs", "outputs", "blockers"):
            array(row.get(key, []), public_text)
        ids(row.get("depends_on", []), TASK_ID)

    array(document["milestones"], milestone, MAX_ROWS)
    array(document["tasks"], task, MAX_ROWS)
    milestones = index(document["milestones"])
    tasks = index(document["tasks"])
    for row in milestones.values():
        if set(row["tasks"]) - tasks.keys():
            raise ValueError("Unknown milestone task")
    for records in (milestones, tasks):
        for row in records.values():
            if row["id"] in row.get("depends_on", []):
                raise ValueError("Self dependency")
    return revision


def read_document(root, parts, validate, stale_days, today):
    result = {"path": "/".join(parts)}
    try:
        raw, modified = read_source(root, parts, LIMIT)
        document = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_fields)
        if not isinstance(document, dict) or type(document.get("schema_version")) is not int or document["schema_version"] != 1:
            raise ValueError("Unsupported schema")
        revision = validate(document)
        state = "stale" if revision and (today - revision).days > stale_days else "available"
        return {**result, "state": state, "modified": timestamp(modified), "document": document}
    except FileNotFoundError:
        return {**result, "state": "missing"}
    except (ValueError, RecursionError, OverflowError):
        return {**result, "state": "invalid"}
    except OSError:
        return {**result, "state": "unknown"}


def planning_snapshot(config):
    today = datetime.now(timezone.utc).date()
    return {
        "stale_days": config.planning_stale_days,
        "decisions": read_document(config.source_root, DECISIONS, decisions, config.planning_stale_days, today),
        "roadmap": read_document(config.source_root, ROADMAP, roadmap, config.planning_stale_days, today),
    }
