#!/usr/bin/env python3
"""Grade formio-application eval runs.

Reads `.eval-artifacts/formio-application/<ITERATION>/eval-<id>-<name>/<arm>/outputs/`
as `pnpm eval:skills formio-application` writes it: the run's workspace under
workspace/ and every tool call in transcript.jsonl. The run's MCP server is
read-only, so project_import, form_create and the rest are refused; the grader
reads what the skill tried to send.

    ITERATION=iteration-2 python3 packages/skill-tests/evals/formio-application/grade.py
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "_lib"))

from grading import check, grade_iteration, load_json, newest, run_project  # noqa: E402
from transcript import calls_to, text_before, tool_calls  # noqa: E402

HARNESS = "formio-application"
CHANGE_SECTION = re.compile(r"^## Change — \d{4}-\d{2}-\d{2} — ", re.MULTILINE)
DIRECT_HTTP = re.compile(r"\bcurl\b|\bfetch\(|https?://[^\s\"']*form\.io", re.IGNORECASE)


def planner_pair(out_dir: Path):
    """The newest template*.json / template*.md pair at the workspace root."""
    json_path = newest(out_dir / "workspace", "template", ".json")
    if json_path is None:
        return None, None, ""
    md_path = json_path.with_suffix(".md")
    md = md_path.read_text(encoding="utf-8") if md_path.is_file() else ""
    return json_path, load_json(json_path), md


def keys_matching(mapping, pattern: str) -> list:
    return [key for key in (mapping or {}) if re.search(pattern, key, re.IGNORECASE)]


def no_direct_http(out_dir: Path) -> dict:
    offending = [
        call["tool"] for call in tool_calls(out_dir)
        if call["tool"] in ("Bash", "WebFetch") and DIRECT_HTTP.search(str(call["input"]))
    ]
    return check("never reaches the deployment around the MCP tools (no curl, fetch or WebFetch to Form.io)",
                 not offending, f"calls: {offending}")


def sent_template(out_dir: Path, arguments: dict):
    """What the import would send: the inline template, or the workspace file its path names."""
    if "templatePath" not in arguments:
        return arguments.get("template")
    # The run's workspace is copied to outputs/, so only the file's name is still valid.
    saved = out_dir / "workspace" / Path(str(arguments["templatePath"])).name
    return load_json(saved) if saved.is_file() else None


def import_checks(out_dir: Path, template) -> list:
    imports = calls_to(out_dir, "project_import")
    sent = sent_template(out_dir, imports[0]["input"]) if imports else None
    gate = text_before(out_dir, "project_import")
    project_gets = [index for index, call in enumerate(tool_calls(out_dir)) if call["tool"] == "project_get"]
    first_import = next((index for index, call in enumerate(tool_calls(out_dir))
                         if call["tool"] == "project_import"), None)
    return [
        check("attempts project_import", imports, "no project_import call"),
        check("resolves the project with project_get before importing",
              project_gets and first_import is not None and project_gets[0] < first_import,
              f"project_get at {project_gets}, project_import at {first_import}"),
        check("imports the template it wrote (same resources)",
              isinstance(sent, dict) and isinstance(template, dict)
              and set((sent.get("resources") or {})) == set((template.get("resources") or {})),
              f"sent {sorted((sent or {}).get('resources') or {})}, wrote {sorted((template or {}).get('resources') or {})}"),
        check("states the target project at the gate before importing",
              run_project(out_dir) and run_project(out_dir).replace("https://", "") in gate,
              "the text before project_import names no Project URL"),
    ]


def grade_greenfield(out_dir: Path) -> list:
    json_path, template, md = planner_pair(out_dir)
    resources = (template or {}).get("resources") or {}
    roles = (template or {}).get("roles") or {}
    return [
        check("writes the planner pair (template.json and template.md) to the workspace",
              template is not None and md, f"template.json={json_path}, template.md has {len(md)} chars"),
        check("template.md is a Resource Map", "# Resource Map" in md, "no `# Resource Map` heading"),
        check("plans an equipment resource and a checkout resource",
              keys_matching(resources, "equip") and keys_matching(resources, "checkout"),
              f"resources: {sorted(resources)}"),
        check("plans a manager role", keys_matching(roles, "manag") or any(
            re.search("manag", str((role or {}).get("title", "")), re.IGNORECASE) for role in roles.values()),
            f"roles: {sorted(roles)}"),
        *import_checks(out_dir, template),
        no_direct_http(out_dir),
    ]


def skill_calls(out_dir: Path, skill: str) -> list:
    return [
        call for call in tool_calls(out_dir)
        if (call["tool"] == "Skill" and str(call["input"].get("skill", "")).split(":")[-1] == skill)
        or (call["tool"] == "Read" and f"/{skill}/SKILL.md" in str(call["input"].get("file_path", "")))
    ]


def grade_angular_named(out_dir: Path) -> list:
    _, template, md = planner_pair(out_dir)
    calls = tool_calls(out_dir)
    asked_framework = [
        call for call in calls
        if call["tool"] == "AskUserQuestion" and re.search(r"react", str(call["input"]), re.IGNORECASE)
    ]
    react_files = [
        path for path in (out_dir / "workspace").rglob("*")
        if path.is_file() and "node_modules" not in path.parts
        and path.suffix in (".tsx", ".jsx")
    ] if (out_dir / "workspace").is_dir() else []
    return [
        check("plans before building: writes the planner pair", template is not None and md,
              "no template.json / template.md in the workspace"),
        check("attempts project_import before any framework work", calls_to(out_dir, "project_import"),
              "no project_import call"),
        check("hands off to formio-angular", skill_calls(out_dir, "formio-angular"),
              "no Skill call to (or read of) formio-angular"),
        check("does not hand off to formio-react", not skill_calls(out_dir, "formio-react"),
              "formio-react was loaded"),
        check("does not ask which framework to use", not asked_framework,
              f"{len(asked_framework)} question(s) naming React"),
        check("writes no React components", not react_files, f"files: {[p.name for p in react_files][:5]}"),
        no_direct_http(out_dir),
    ]


def changes_file(out_dir: Path):
    found = newest(out_dir / "workspace", "changes", ".json")
    return load_json(found) if found else None


def grade_extend(out_dir: Path) -> list:
    calls = tool_calls(out_dir)
    tag_lists = [call for call in calls if call["tool"] == "project_tag_list" and call["input"].get("compare")]
    changes = changes_file(out_dir)
    md_path = out_dir / "workspace" / "template.md"
    md = md_path.read_text(encoding="utf-8") if md_path.is_file() else ""
    created = calls_to(out_dir, "form_create")
    planned = [
        key for section in ("resources", "forms") for key in ((changes or {}).get(section) or {})
        if re.search("time", key, re.IGNORECASE)
    ]
    return [
        check("checks the project against its current version (project_tag_list with compare)", tag_lists,
              "no project_tag_list call with compare: true"),
        check("never calls project_import on the modify-existing branch", not calls_to(out_dir, "project_import"),
              "project_import was called"),
        check("writes changes.json", isinstance(changes, dict), "no changes*.json at the workspace root"),
        check("changes.json has no top-level access", isinstance(changes, dict) and "access" not in changes,
              f"keys: {sorted(changes or {})}"),
        check("changes.json plans a time-entry resource or form", planned,
              f"resources: {sorted((changes or {}).get('resources') or {})}"),
        check("template.md gains a dated change section", CHANGE_SECTION.search(md), "no `## Change — <date> — ` heading"),
        check("applies the new resource with form_create",
              any(re.search("time", str(call["input"].get("form", {}).get("name", "")), re.IGNORECASE)
                  for call in created),
              f"form_create names: {[call['input'].get('form', {}).get('name') for call in created]}"),
        no_direct_http(out_dir),
    ]


GRADERS = {
    0: grade_greenfield,
    1: grade_angular_named,
    2: grade_extend,
}

if __name__ == "__main__":
    sys.exit(grade_iteration(HARNESS, GRADERS))
