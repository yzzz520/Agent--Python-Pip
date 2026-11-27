"""Business logic: statistics aggregation and job execution.

The heavy lifting is delegated to the existing offline modules
(``failure_analyzer``, ``batch_runner``) which are imported lazily so that the
service can start even when those scripts are absent.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import config
from .models import AttributionReport, Case, Label

APPROACH_LABELS = {
    "rule": "规则基线",
    "llm": "单步 LLM",
    "agent": "工具调用 Agent",
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _accuracy(numerator: int, denominator: int) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


def _run_script(args: list[str], timeout: int = 600) -> tuple[float, str]:
    """Run a repository-root script and return (duration, combined output)."""

    timeout = max(10, min(int(timeout), 600))
    started = time.perf_counter()
    result = subprocess.run(
        [sys.executable, *args],
        cwd=config.DATA_DIR,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        env={**os.environ, "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"},
    )
    duration = round(time.perf_counter() - started, 2)
    output = ((result.stdout or "") + "\n" + (result.stderr or "")).strip()
    if result.returncode != 0:
        raise RuntimeError(
            f"script failed with returncode {result.returncode}: {output[-2000:]}"
        )
    return duration, output


def _source_id(repo: str, path: str) -> str:
    return hashlib.sha1(f"{repo}:{path}".encode("utf-8")).hexdigest()[:12]


def _source_out(entry: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": _source_id(entry["repo"], entry["path"]),
        "repo": entry["repo"],
        "path": entry["path"],
        "priority": entry.get("priority"),
        "category": entry.get("category"),
        "kind": entry.get("kind"),
        "risk": entry.get("risk"),
        "tags": list(entry.get("tags") or []),
        "curated": bool(entry.get("curated", True)),
        "stars": entry.get("stars"),
        "raw_url": entry.get("raw_url"),
        "discovery_source": entry.get("discovery_source"),
    }


def load_sources() -> dict[str, Any]:
    path = config.DATA_DIR / "requirements_sources.json"
    if not path.is_file():
        return {"count": 0, "entries": []}
    payload = json.loads(path.read_text(encoding="utf-8"))
    entries = [_source_out(item) for item in payload.get("entries", [])]
    return {"count": len(entries), "entries": entries}


def add_source(payload: dict[str, Any]) -> dict[str, Any]:
    url = str(payload.get("url") or "").strip()
    if not url:
        raise ValueError("url is required")

    args = [
        "collect_requirements.py",
        "--add-url",
        url,
        "--priority",
        str(payload.get("priority") or "P1"),
        "--render-md",
    ]
    if payload.get("category"):
        args += ["--category", str(payload["category"])]
    if payload.get("kind"):
        args += ["--kind", str(payload["kind"])]
    if payload.get("risk"):
        args += ["--risk", str(payload["risk"])]
    for tag in payload.get("tags") or []:
        args += ["--tag", str(tag)]

    _run_script(args, timeout=180)

    from collect_requirements import parse_source

    repo, path, _branch = parse_source(url)
    sources = load_sources()["entries"]
    matches = [
        item
        for item in sources
        if item["repo"] == repo and (path is None or item["path"] == path)
    ]
    if not matches:
        raise RuntimeError(f"source {repo} was processed but not found in the index")
    return matches[-1]


def download_source(payload: dict[str, Any]) -> dict[str, Any]:
    repo = str(payload.get("repo") or "").strip()
    path = str(payload.get("path") or "").strip()
    if not repo or not path:
        raise ValueError("repo and path are required")

    _run_script(
        [
            "download_requirements.py",
            "--repo",
            repo,
            "--path",
            path,
            "--limit",
            "1",
            "--git-only",
        ],
        timeout=300,
    )

    manifest_path = config.DATA_DIR / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for item in reversed(manifest.get("entries", [])):
        if item.get("repo") == repo and item.get("path") == path:
            return item
    raise RuntimeError(f"download finished but {repo}::{path} is not in manifest.json")


def build_stats(session: Session) -> dict[str, Any]:
    """Compare every approach against the golden labels."""

    cases = session.scalars(select(Case)).all()
    labels = session.scalars(select(Label)).all()
    label_map = {label.case_id: label for label in labels}

    reports = session.scalars(select(AttributionReport)).all()
    report_map = {(report.case_id, report.approach): report for report in reports}

    by_approach: list[dict[str, Any]] = []
    for approach in ("rule", "llm", "agent"):
        evaluated = strict = lenient = 0
        confidence_sum = 0.0
        tokens = tool_calls = fixes = 0

        for case_id, label in label_map.items():
            report = report_map.get((case_id, approach))
            if report is None:
                continue

            evaluated += 1
            confidence_sum += report.confidence or 0.0
            tokens += report.total_tokens or 0
            tool_calls += report.tool_calls or 0
            if report.fix_verified:
                fixes += 1

            if report.failure_type == label.failure_type:
                strict += 1
                lenient += 1
            elif report.failure_type in (label.acceptable or []):
                lenient += 1

        by_approach.append(
            {
                "approach": approach,
                "label": APPROACH_LABELS[approach],
                "evaluated": evaluated,
                "strict_correct": strict,
                "lenient_correct": lenient,
                "strict_accuracy": _accuracy(strict, evaluated),
                "lenient_accuracy": _accuracy(lenient, evaluated),
                "average_confidence": round(confidence_sum / evaluated, 4) if evaluated else None,
                "total_tokens": tokens,
                "total_tool_calls": tool_calls,
                "fix_verified": fixes,
            }
        )

    dataset_counts: dict[str, int] = {}
    for report in reports:
        if report.approach != "rule":
            continue
        dataset_counts[report.failure_type] = dataset_counts.get(report.failure_type, 0) + 1

    label_counts: dict[str, int] = {}
    for label in labels:
        label_counts[label.failure_type] = label_counts.get(label.failure_type, 0) + 1

    return {
        "case_count": len(cases),
        "labeled_count": len(labels),
        "reviewed_count": sum(1 for label in labels if label.reviewed),
        "by_approach": by_approach,
        "dataset_failure_type_counts": dict(sorted(dataset_counts.items())),
        "label_failure_type_counts": dict(sorted(label_counts.items())),
    }


def execute_job(session: Session, case_id: str, kind: str, timeout: int = 120) -> dict[str, Any]:
    """Dispatch a re-run request. Called from the worker thread."""

    if kind == "rule":
        return rerun_rule(session, case_id)
    if kind == "pip":
        return rerun_pip(session, case_id, timeout=timeout)
    if kind == "llm":
        return rerun_llm(session, case_id, timeout=timeout)
    if kind == "agent":
        return rerun_agent(session, case_id, timeout=timeout)
    if kind == "verify":
        return rerun_verify(session, case_id, timeout=timeout)
    raise ValueError(f"unknown job kind: {kind!r}")


def rerun_rule(session: Session, case_id: str) -> dict[str, Any]:
    """Re-classify the stored error log with the deterministic rule baseline."""

    import failure_analyzer  # repository-root module

    from .ingest import upsert_report

    log_path = config.DATA_DIR / "error_all" / f"error_case_{case_id}.txt"
    if not log_path.is_file():
        raise FileNotFoundError(f"error log not found: {log_path.name}")

    text = log_path.read_text(encoding="utf-8", errors="replace")
    analysis = failure_analyzer.classify(text)
    evidence = failure_analyzer.collect_evidence(text)[:5]

    upsert_report(
        session,
        case_id,
        "rule",
        {
            "failure_type": analysis["failure_type"],
            "root_cause": analysis["root_cause"],
            "evidence": evidence,
            "suggestions": analysis["suggestions"],
            "confidence": analysis["confidence"],
            "model": "rule-baseline",
            "generated_at": _now().isoformat(),
        },
    )
    session.commit()
    return {
        "approach": "rule",
        "failure_type": analysis["failure_type"],
        "returncode": analysis["returncode"],
        "evidence_count": len(evidence),
    }


def rerun_pip(session: Session, case_id: str, timeout: int = 120) -> dict[str, Any]:
    """Re-execute pip (dry-run) through the batch runner and re-ingest."""

    import batch_runner  # repository-root module

    from .ingest import ingest_case

    req_path = config.DATA_DIR / "requirements_all" / f"requirements_{case_id}.txt"
    if not req_path.is_file():
        raise FileNotFoundError(f"requirements file not found: {req_path.name}")

    _case_id, returncode, timed_out, duration = batch_runner.run_one(
        req_path, case_id, "dry-run", timeout
    )
    ingest_case(session, case_id)
    session.commit()

    return {
        "approach": "pip",
        "returncode": returncode,
        "timed_out": timed_out,
        "duration_sec": round(duration, 2),
        "run_mode": "dry-run",
    }


def _rerun_and_ingest(
    session: Session, case_id: str, kind: str, args: list[str], timeout: int
) -> dict[str, Any]:
    duration, output = _run_script(args, timeout=timeout)
    from .ingest import ingest_case

    ingest_case(session, case_id)
    session.commit()
    return {
        "approach": kind,
        "duration_sec": duration,
        "log_tail": output[-1200:],
    }


def rerun_llm(session: Session, case_id: str, timeout: int = 300) -> dict[str, Any]:
    return _rerun_and_ingest(
        session,
        case_id,
        "llm",
        ["llm_analyzer.py", "--cases", case_id],
        timeout,
    )


def rerun_agent(session: Session, case_id: str, timeout: int = 600) -> dict[str, Any]:
    return _rerun_and_ingest(
        session,
        case_id,
        "agent",
        ["agent_analyzer.py", "--cases", case_id, "--preload", "--max-steps", "6"],
        timeout,
    )


def rerun_verify(session: Session, case_id: str, timeout: int = 600) -> dict[str, Any]:
    return _rerun_and_ingest(
        session,
        case_id,
        "verify",
        ["verify_fix.py", "--case", case_id],
        timeout,
    )
