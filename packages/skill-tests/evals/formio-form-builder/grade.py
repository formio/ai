#!/usr/bin/env python3
"""Grade formio-form-builder eval runs.

Reads `.eval-artifacts/formio-form-builder/<ITERATION>/eval-<id>-<name>/<arm>/outputs/`
as `pnpm eval:skills formio-form-builder` writes it. The run's MCP server is
read-only, so form_create and form_update are refused; the grader asserts on the
form definition the skill tried to save.

    ITERATION=iteration-2 python3 packages/skill-tests/evals/formio-form-builder/grade.py
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "_lib"))

from grading import check, grade_iteration, load_json, run_project, walk_components  # noqa: E402
from transcript import calls_to, text_before  # noqa: E402

HARNESS = "formio-form-builder"
HERE = Path(__file__).resolve().parent
SAVED_FORM = HERE / "fixtures" / "eval-registration.form.json"


def attempted_form(out_dir: Path, tool: str):
    calls = calls_to(out_dir, tool)
    form = calls[-1]["input"].get("form") if calls else None
    return form if isinstance(form, dict) else None


def inputs(form) -> list:
    return [component for component in walk_components((form or {}).get("components"))
            if component.get("input") is not False and component.get("type") not in ("button", "panel", "htmlelement", "content")]


def find(form, pattern: str, types=None) -> list:
    return [
        component for component in inputs(form)
        if re.search(pattern, f"{component.get('key', '')} {component.get('label', '')}", re.IGNORECASE)
        and (types is None or component.get("type") in types)
    ]


def required(component) -> bool:
    return bool((component.get("validate") or {}).get("required"))


def has_submit(form) -> bool:
    return any(component.get("type") == "button" and component.get("action", "submit") == "submit"
               for component in walk_components((form or {}).get("components")))


def save_gate(out_dir: Path, tool: str) -> dict:
    gate = text_before(out_dir, tool)
    project = run_project(out_dir).replace("https://", "")
    return check(f"shows the save gate, naming the target project, before {tool}",
                 project and project in gate, "the text before the save names no Project URL")


def widened_access(form) -> list:
    """Access entries that grant anything to a role, which the gate must call out."""
    return [entry for key in ("access", "submissionAccess") for entry in (form or {}).get(key) or []
            if isinstance(entry, dict) and entry.get("roles")]


def grade_contact(out_dir: Path) -> list:
    form = attempted_form(out_dir, "form_create")
    name, email = find(form, r"name"), find(form, r"e-?mail", ("email",))
    phone, message = find(form, r"phone"), find(form, r"message", ("textarea",))
    return [
        check("attempts form_create", form, "no form_create call with a form"),
        check("a single-page webform (display form)", (form or {}).get("display", "form") == "form",
              f"display={(form or {}).get('display')}"),
        check("a required name field", any(required(c) for c in name), f"name fields: {[c.get('key') for c in name]}"),
        check("a required email component", any(required(c) for c in email),
              f"email components: {[c.get('key') for c in email]}"),
        check("an optional phone number field", phone and not any(required(c) for c in phone),
              f"phone fields: {[(c.get('key'), required(c)) for c in phone]}"),
        check("a textarea message", message, "no textarea keyed or labelled message"),
        check("a submit button", has_submit(form), "no submit button"),
        check("no access grant is added silently", not widened_access(form) or "access" in text_before(out_dir, "form_create").lower(),
              f"grants: {widened_access(form)}"),
        save_gate(out_dir, "form_create"),
    ]


def grade_wizard(out_dir: Path) -> list:
    form = attempted_form(out_dir, "form_create")
    pages = [c for c in (form or {}).get("components") or [] if isinstance(c, dict) and c.get("type") == "panel"]
    name, email = find(form, r"name"), find(form, r"e-?mail", ("email",))
    years = find(form, r"year|experience", ("number",))
    consent = find(form, r"consent|agree", ("checkbox",))
    return [
        check("attempts form_create", form, "no form_create call with a form"),
        check("display is wizard", (form or {}).get("display") == "wizard", f"display={(form or {}).get('display')}"),
        check("exactly three top-level pages (panels)", len(pages) == 3, f"{len(pages)} panels"),
        check("every page has a title", pages and all(page.get("title") for page in pages),
              f"titles: {[page.get('title') for page in pages]}"),
        check("a required name and a required email", any(required(c) for c in name) and any(required(c) for c in email),
              f"name {[c.get('key') for c in name]}, email {[c.get('key') for c in email]}"),
        check("years of experience is a number component", years, "no number component for experience"),
        check("a required consent checkbox", any(required(c) for c in consent),
              f"consent: {[(c.get('key'), required(c)) for c in consent]}"),
        check("consent is on the last page",
              len(pages) == 3 and any(c in consent for c in walk_components(pages[2].get("components"))),
              "the consent checkbox is not on page three"),
        save_gate(out_dir, "form_create"),
    ]


def grade_edit(out_dir: Path) -> list:
    original = load_json(SAVED_FORM) or {}
    fetched = calls_to(out_dir, "form_get")
    form = attempted_form(out_dir, "form_update")
    before = [c.get("key") for c in walk_components(original.get("components"))]
    after = [c.get("key") for c in walk_components((form or {}).get("components"))]
    added = [key for key in after if key not in before]
    phone = find(form, r"phone")
    email_index = after.index("email") if "email" in after else -1
    phone_index = after.index(phone[0].get("key")) if phone else -1
    updated = {c.get("key"): c for c in walk_components((form or {}).get("components"))}
    # The fetched form carries server defaults the fixture does not, so compare what the fixture sets.
    changed = [
        component.get("key") for component in walk_components(original.get("components"))
        if component.get("key") in updated and (
            any(updated[component["key"]].get(field) != component.get(field) for field in ("type", "label"))
            or required(component) != required(updated[component["key"]])
        )
    ]
    return [
        check("fetches the saved form with form_get first", fetched, "no form_get call"),
        check("attempts form_update, not form_create", form and not calls_to(out_dir, "form_create"),
              "no form_update, or a form_create was attempted"),
        check("keeps every original component", all(key in after for key in before), f"missing: {[k for k in before if k not in after]}"),
        check("adds exactly one component, a required phone number", len(added) == 1 and phone and required(phone[0]),
              f"added: {added}"),
        check("places it directly after email", email_index >= 0 and phone_index == email_index + 1,
              f"order: {after}"),
        check("leaves the original fields' type, label and required flag unchanged", not changed,
              f"changed: {changed}"),
        save_gate(out_dir, "form_update"),
    ]


GRADERS = {
    0: grade_contact,
    1: grade_wizard,
    2: grade_edit,
}

if __name__ == "__main__":
    sys.exit(grade_iteration(HARNESS, GRADERS))
