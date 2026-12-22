"""The grading loop the entry-point harnesses share.

Each harness's grade.py maps eval ids to a function of one arm's outputs/
directory that returns a list of {text, passed, evidence}, then calls
grade_iteration. The loop writes run-1/grading.json under each arm, in the
shape skill-creator's aggregator reads, copies the arm's timing.json beside it,
and prints every assertion with evidence for each failure.

    ITERATION=iteration-2 python3 grade.py      # default iteration-1
    ARTIFACTS_DIR=/elsewhere python3 grade.py    # default .eval-artifacts/<harness>
"""

import json
import os
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[4]
SKIPPED_DIRS = {"node_modules", ".git", ".angular", "dist"}


def check(text: str, passed, evidence: str = "") -> dict:
    return {"text": text, "passed": bool(passed), "evidence": "" if passed else evidence}


def workspace_files(out_dir: Path, suffixes: tuple) -> dict:
    """The run's workspace files with these suffixes, keyed by path relative to it."""
    root = Path(out_dir) / "workspace"
    if not root.is_dir():
        return {}
    files = {}
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if SKIPPED_DIRS.intersection(relative.parts) or not path.is_file() or path.suffix not in suffixes:
            continue
        try:
            files[relative.as_posix()] = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
    return files


def load_json(path: Path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def run_project(out_dir: Path) -> str:
    """The Project URL the run's workspace resolved to, as the runner recorded it."""
    timing = load_json(Path(out_dir).parent / "timing.json") or {}
    return str(timing.get("project") or "")


def newest(root: Path, stem: str, suffix: str):
    """The newest of `<stem><suffix>` and its clash-avoiding `<stem>-<timestamp><suffix>` copies.

    The bare name is the oldest; timestamped names order by their timestamp. A plain sort
    gets this backwards, because '-' sorts before '.'.
    """
    if not root.is_dir():
        return None
    found = [path for path in root.glob(f"{stem}*{suffix}") if path.name == f"{stem}{suffix}" or path.name.startswith(f"{stem}-")]
    return max(found, key=lambda path: (path.name != f"{stem}{suffix}", path.name), default=None)


def _list(value):
    return value if isinstance(value, list) else []


def walk_components(components):
    """Every component in a definition, depth first, through panels, columns and tables."""
    for component in components or []:
        if not isinstance(component, dict):
            continue
        yield component
        yield from walk_components(component.get("components"))
        for column in _list(component.get("columns")):
            if isinstance(column, dict):
                yield from walk_components(column.get("components"))
        # A table's rows are lists of cells; a textarea's rows is a number.
        for row in _list(component.get("rows")):
            for cell in _list(row):
                if isinstance(cell, dict):
                    yield from walk_components(cell.get("components"))


def grade_iteration(harness: str, graders: dict) -> int:
    base = Path(os.environ.get("ARTIFACTS_DIR") or REPO / ".eval-artifacts" / harness)
    iteration_dir = base / os.environ.get("ITERATION", "iteration-1")
    if not iteration_dir.is_dir():
        print(f"No such iteration directory: {iteration_dir}", file=sys.stderr)
        return 1
    graded = 0
    for eval_dir in sorted(iteration_dir.glob("eval-*")):
        match = re.match(r"eval-(\d+)", eval_dir.name)
        grader = graders.get(int(match.group(1))) if match else None
        if not grader:
            continue
        for config in ("with_skill", "without_skill"):
            out_dir = eval_dir / config / "outputs"
            if not out_dir.is_dir():
                continue
            results = grader(out_dir)
            passed = sum(1 for result in results if result["passed"])
            total = len(results)
            run_dir = eval_dir / config / "run-1"
            run_dir.mkdir(parents=True, exist_ok=True)
            (run_dir / "grading.json").write_text(json.dumps({
                "eval_id": int(match.group(1)),
                "configuration": config,
                "expectations": results,
                "summary": {
                    "passed": passed,
                    "failed": total - passed,
                    "total": total,
                    "pass_rate": passed / total if total else 0,
                },
            }, indent=2) + "\n")
            timing = eval_dir / config / "timing.json"
            if timing.exists():
                (run_dir / "timing.json").write_text(timing.read_text())
            graded += 1
            print(f"{eval_dir.name}/{config}: {passed}/{total}")
            for result in results:
                print(f"  {'PASS' if result['passed'] else 'FAIL'}  {result['text']}")
                if not result["passed"] and result["evidence"]:
                    print(f"        evidence: {result['evidence']}")
    if not graded:
        print(f"No eval-N/<arm>/outputs directories found under {iteration_dir}", file=sys.stderr)
        return 1
    return 0
