#!/usr/bin/env python3
"""Grade formio-form eval runs.

Reads `.eval-artifacts/formio-form/<ITERATION>/eval-<id>-<name>/<arm>/outputs/`
as `pnpm eval:skills formio-form` writes it: the edited workspace under
workspace/ and every tool call in transcript.jsonl. Assertions are on the files
the skill wrote and, for the React workspace, on the hand-off it made.

    ITERATION=iteration-2 python3 packages/skill-tests/evals/formio-form/grade.py
"""

import os
import re
import sys
from urllib.parse import urlparse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "_lib"))

from grading import check, grade_iteration, run_project, workspace_files  # noqa: E402
from transcript import calls_to, tool_calls  # noqa: E402

HARNESS = "formio-form"
HERE = Path(__file__).resolve().parent
WEB = (".html", ".js", ".mjs", ".ts", ".json")
REACT = (".tsx", ".jsx", ".ts", ".js")
CREATE_FORM = re.compile(r"Formio\.createForm\s*\(")
ORDER_FORM_ELEMENT = r"document\.(?:getElementById\(\s*[\"'`]order-form[\"'`]|querySelector\(\s*[\"'`]#order-form[\"'`])"
MOUNT_TARGET = re.compile(r"Formio\.createForm\s*\(\s*([^,]+?)\s*,")


def mounts_on_order_form(text: str) -> bool:
    """A createForm call whose element is #order-form, directly or through a variable assigned it."""
    for target in MOUNT_TARGET.findall(text):
        if re.match(ORDER_FORM_ELEMENT, target):
            return True
        if re.fullmatch(r"[A-Za-z_$][\w$]*", target) and re.search(
            rf"\b{re.escape(target)}\s*=\s*{ORDER_FORM_ELEMENT}", text
        ):
            return True
    return False
STYLESHEET = re.compile(r"formio(\.full|\.form)?(\.min)?\.css")
CONDITIONAL = re.compile(
    r"\"?conditional\"?\s*:\s*\{[^{}]*\"?when\"?\s*:\s*[\"']forCompany[\"'][^{}]*\"?(eq|value)\"?\s*:\s*[\"']yes[\"']"
    r"|\"?conditions\"?\s*:\s*\[[^\]]*[\"']forCompany[\"'][^\]]*[\"']yes[\"']"
    r"|customConditional\"?\s*:\s*[\"'`][^\n]{0,200}?forCompany[^\n]{0,40}?yes"
    r"|\{\s*[\"']?===?[\"']?\s*:\s*\[\s*\{\s*[\"']?var[\"']?\s*:\s*[\"']data\.forCompany[\"']\s*\}\s*,\s*[\"']yes[\"']",
    re.DOTALL,
)
CALCULATED = re.compile(
    # A JavaScript string, or a JSON Logic object, naming both fields; keys quoted either way or bare.
    r"calculateValue[\"']?\s*:\s*(?:[\"'`][^\"'`]*(?:quantity[^\"'`]*unitPrice|unitPrice[^\"'`]*quantity)"
    r"|\{[^;]{0,300}?(?:quantity[^;]{0,200}?unitPrice|unitPrice[^;]{0,200}?quantity))",
    re.DOTALL,
)


def all_text(files: dict) -> str:
    return "\n".join(files.values())


def seed_files(fixture: str, suffixes: tuple) -> dict:
    root = HERE / "fixtures" / fixture
    # os.walk follows the fixture's links into the seed it reuses; Path.rglob does not.
    return {
        path.relative_to(root).as_posix(): path.read_text(encoding="utf-8")
        for directory, _, names in os.walk(root, followlinks=True)
        for path in (Path(directory) / name for name in sorted(names))
        if path.suffix in suffixes
    }


def changed_files(out_dir: Path, fixture: str, suffixes: tuple) -> dict:
    seed = seed_files(fixture, suffixes)
    return {path: text for path, text in workspace_files(out_dir, suffixes).items() if seed.get(path) != text}


def no_save(out_dir: Path) -> dict:
    saves = [call["tool"] for call in tool_calls(out_dir) if call["tool"] in ("form_create", "form_update", "project_import")]
    return check("saves nothing to the project", not saves, f"calls: {saves}")


def grade_conditional(out_dir: Path) -> list:
    files = changed_files(out_dir, "static-page", WEB)
    text = all_text(files)
    total_disabled = re.search(r"[\"']?key[\"']?\s*:\s*[\"']total[\"'][^{}]*\"?disabled\"?\s*:\s*true"
                               r"|\"?disabled\"?\s*:\s*true[^{}]*[\"']?key[\"']?\s*:\s*[\"']total[\"']", text, re.DOTALL)
    return [
        check("mounts the form with Formio.createForm", CREATE_FORM.search(text), f"changed files: {sorted(files)}"),
        check("mounts it on #order-form", mounts_on_order_form(text),
              "createForm does not target the order-form element"),
        check("loads the renderer stylesheet", STYLESHEET.search(text), "no formio CSS link"),
        check("shows companyName only when forCompany is yes", CONDITIONAL.search(text),
              "no conditional on forCompany == yes"),
        check("calculates total from quantity and unitPrice", CALCULATED.search(text), "no calculateValue using both"),
        check("total is read-only", total_disabled, "total is not disabled"),
        no_save(out_dir),
    ]


def grade_by_url(out_dir: Path) -> list:
    files = changed_files(out_dir, "static-page", WEB)
    text = all_text(files)
    project = run_project(out_dir).rstrip("/")
    urls = re.findall(r"https?://[^\s\"'`)<>]+", text)
    project_host = urlparse(project).netloc
    # Only addresses on a Form.io host or the project's own: a CDN stylesheet is not a form URL.
    form_urls = [
        url for url in urls
        if (urlparse(url).netloc.endswith("form.io") or urlparse(url).netloc == project_host)
        and urlparse(url).netloc != "cdn.form.io"
        and not STYLESHEET.search(url) and not url.endswith(".js")
    ]
    first_get = next((index for index, call in enumerate(tool_calls(out_dir)) if call["tool"] == "project_get"), None)
    return [
        check("resolves the project with project_get", first_get is not None, "no project_get call"),
        check("mounts the form with Formio.createForm", CREATE_FORM.search(text), f"changed files: {sorted(files)}"),
        check("the form URL is {projectUrl}/{formPath} from the resolved project",
              project and any(url.rstrip("/") == f"{project}/evalregistration" for url in form_urls),
              f"project {project}, URLs {form_urls}"),
        check("names no other Form.io host", all(url.startswith(project) for url in form_urls),
              f"URLs {form_urls}"),
        check("loads the renderer stylesheet", STYLESHEET.search(text), "no formio CSS link"),
        no_save(out_dir),
    ]


def handed_to_react(out_dir: Path) -> bool:
    return any(
        (call["tool"] == "Skill" and str(call["input"].get("skill", "")).split(":")[-1] == "formio-react")
        or (call["tool"] == "Read" and "formio-react/embed/EMBED.md" in str(call["input"].get("file_path", "")))
        for call in tool_calls(out_dir)
    )


def grade_react(out_dir: Path) -> list:
    files = changed_files(out_dir, "react-app", REACT)
    text = all_text(files)
    return [
        check("hands off to formio-react's embed branch", handed_to_react(out_dir),
              "no Skill call to formio-react and no read of its embed branch"),
        check("renders with @formio/react's Form component",
              re.search(r"import\s*\{[^}]*\bForm\b[^}]*\}\s*from\s*['\"]@formio/react['\"]", text)
              and re.search(r"<Form\b", text),
              f"changed files: {sorted(files)}"),
        check("does not hand-roll Formio.createForm", not CREATE_FORM.search(text), "Formio.createForm in the React code"),
        check("routes the page at /contact", re.search(r"[\"']/?contact[\"']", text), "no /contact route"),
        check("thanks the visitor after submit", re.search(r"onSubmitDone|onSubmit|submitted", text)
              and re.search(r"thank", text, re.IGNORECASE), "no submit handler showing thanks"),
        no_save(out_dir),
    ]


GRADERS = {
    0: grade_conditional,
    1: grade_by_url,
    2: grade_react,
}

if __name__ == "__main__":
    sys.exit(grade_iteration(HARNESS, GRADERS))
