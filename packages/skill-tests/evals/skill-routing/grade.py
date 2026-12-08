#!/usr/bin/env python3
"""Routing eval for the Form.io skill library.

Two subcommands, both reading ITERATION (default iteration-1) and writing under
<repo>/.eval-artifacts/skill-routing/<ITERATION>/<PROFILE>/:

  python3 grade.py descriptions [--profile P]   Snapshot the frontmatter description of
                                                every skill profile P lists into
                                                descriptions.json — the text the run
                                                routes on.
  python3 grade.py [--profile P]                Grade choices.json ({eval id: chosen
                                                skill or "none"}) against evals.json;
                                                write grading.json and print the pass
                                                rate and every failure.

An install profile is what a user has installed. `core` (the default) lists the
core library's top-level skills, plugin/skills/*; `core+<name>` adds the top-level
skills of the extension at extensions/<name>/skills/*.

A prompt's top-level expected_skill / also_accept / must_not hold in every profile
unless its `profiles` object overrides them for one. A prompt passes when the chosen
skill is the expected skill or one it also accepts, and is not one it must not reach.
"""

import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
SKILLS = REPO / "plugin" / "skills"
EXTENSIONS = REPO / "extensions"
ARTIFACTS = Path(os.environ.get("ROUTING_OUT") or REPO / ".eval-artifacts" / "skill-routing")
ITERATION = os.environ.get("ITERATION", "iteration-1")


def frontmatter_description(skill_md: Path) -> str:
    lines = skill_md.read_text(encoding="utf8").splitlines()
    if not lines or lines[0].strip() != "---":
        raise SystemExit(f"{skill_md} has no frontmatter")
    end = next((index for index, line in enumerate(lines[1:], 1) if line.strip() == "---"), None)
    if end is None:
        raise SystemExit(f"{skill_md} frontmatter is not closed")
    block = lines[1:end]
    for index, line in enumerate(block):
        if not line.startswith("description:"):
            continue
        value = line[len("description:"):].strip()
        if value and value not in (">", ">-", "|", "|-"):
            return value.strip("'\"")
        body = []
        for follow in block[index + 1:]:
            if follow and not follow.startswith((" ", "\t")):
                break
            body.append(follow.strip())
        return " ".join(part for part in body if part)
    raise SystemExit(f"{skill_md} has no description")


def top_level(root: Path) -> dict:
    # Clients register top-level skill directories; nested SKILL.md files are
    # loaded by path from their parent skill.
    return {
        entry.name: frontmatter_description(entry / "SKILL.md")
        for entry in sorted(root.iterdir())
        if (entry / "SKILL.md").is_file()
    }


def registered_skills(profile: str) -> dict:
    if profile == "core":
        return top_level(SKILLS)
    if not profile.startswith("core+"):
        raise SystemExit(f"unknown profile {profile!r}: use core or core+<extension>")
    extension = EXTENSIONS / profile[len("core+"):] / "skills"
    if not extension.is_dir():
        raise SystemExit(f"profile {profile!r} names no extension under {EXTENSIONS}")
    return dict(sorted({**top_level(SKILLS), **top_level(extension)}.items()))


def out_dir(profile: str) -> Path:
    return ARTIFACTS / ITERATION / profile


def snapshot(profile: str) -> None:
    out = out_dir(profile)
    out.mkdir(parents=True, exist_ok=True)
    target = out / "descriptions.json"
    target.write_text(json.dumps(registered_skills(profile), indent=2) + "\n", encoding="utf8")
    print(f"wrote {target}")


def expectation(entry: dict, profile: str) -> dict:
    return entry.get("profiles", {}).get(profile, entry)


def grade(profile: str) -> None:
    out = out_dir(profile)
    evals = json.loads((HERE / "evals.json").read_text(encoding="utf8"))["evals"]
    choices_path = out / "choices.json"
    if not choices_path.is_file():
        raise SystemExit(f"no {choices_path}; record the runs first (see README.md)")
    choices = json.loads(choices_path.read_text(encoding="utf8"))
    results = []
    for entry in evals:
        expected = expectation(entry, profile)
        chosen = choices.get(entry["id"])
        accepted = [expected["expected_skill"], *expected.get("also_accept", [])]
        passed = chosen in accepted and chosen not in expected.get("must_not", [])
        results.append({"id": entry["id"], "expected": expected["expected_skill"], "chosen": chosen, "passed": passed})
    passed = sum(result["passed"] for result in results)
    summary = {"profile": profile, "passed": passed, "total": len(results), "results": results}
    (out / "grading.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf8")
    print(f"{profile}: {passed}/{len(results)} prompts routed as expected")
    for result in results:
        if not result["passed"]:
            print(f"  FAIL {result['id']}: expected {result['expected']}, chose {result['chosen']}")


def parse(argv: list) -> tuple:
    args = list(argv)
    profile = "core"
    if "--profile" in args:
        index = args.index("--profile")
        if index + 1 >= len(args):
            raise SystemExit("--profile needs a value: core or core+<extension>")
        profile = args[index + 1]
        del args[index:index + 2]
    if args not in ([], ["descriptions"]):
        raise SystemExit(f"unknown arguments {args}; see this file's docstring")
    return bool(args), profile


if __name__ == "__main__":
    describe, profile = parse(sys.argv[1:])
    snapshot(profile) if describe else grade(profile)
