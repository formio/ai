"""Shared reader for the transcripts `pnpm eval:skills` records.

Each arm's outputs/transcript.jsonl holds every line Claude Code printed with
`--output-format stream-json`, across all of the eval's turns. A run's MCP
server is read-only, so a skill that tries to save gets TOOL_DISABLED; the
attempted call's arguments are still in the transcript, and that is what the
graders assert on.

    import sys; sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "_lib"))
    from transcript import tool_calls, calls_to, reply_text
"""

import json
from pathlib import Path

MCP_PREFIXES = ("mcp__formio-mcp__", "mcp__plugin_formio-ai_formio-mcp__")
REFUSED = "[TOOL_DISABLED]"


def _lines(outputs: Path):
    path = Path(outputs) / "transcript.jsonl"
    if not path.is_file():
        return []
    parsed = []
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            value = json.loads(line)
        except ValueError:
            continue
        if isinstance(value, dict):
            parsed.append(value)
    return parsed


def _blocks(line: dict):
    content = (line.get("message") or {}).get("content")
    return content if isinstance(content, list) else []


def _result_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(part.get("text", "") for part in content if isinstance(part, dict))
    return ""


def short_name(name: str) -> str:
    """form_create for mcp__formio-mcp__form_create; other tools keep their names."""
    for prefix in MCP_PREFIXES:
        if name.startswith(prefix):
            return name[len(prefix):]
    return name


def tool_calls(outputs) -> list:
    """Every tool call the run attempted, in order: name, tool (short name), input,
    result (text, or None when no result came back) and refused (TOOL_DISABLED)."""
    lines = _lines(outputs)
    results = {
        block.get("tool_use_id"): _result_text(block.get("content"))
        for line in lines
        if line.get("type") == "user"
        for block in _blocks(line)
        if isinstance(block, dict) and block.get("type") == "tool_result"
    }
    calls = []
    for line in lines:
        if line.get("type") != "assistant":
            continue
        for block in _blocks(line):
            if not isinstance(block, dict) or block.get("type") != "tool_use":
                continue
            result = results.get(block.get("id"))
            calls.append({
                "name": block.get("name", ""),
                "tool": short_name(block.get("name", "")),
                "input": block.get("input") or {},
                "result": result,
                "refused": bool(result and result.startswith(REFUSED)),
            })
    return calls


def calls_to(outputs, tool: str) -> list:
    """The attempted calls to one tool, by short name."""
    return [call for call in tool_calls(outputs) if call["tool"] == tool]


def reply_text(outputs) -> str:
    """Every assistant text block of the run, in order."""
    return "\n\n".join(
        block.get("text", "")
        for line in _lines(outputs)
        if line.get("type") == "assistant"
        for block in _blocks(line)
        if isinstance(block, dict) and block.get("type") == "text"
    )


def text_before(outputs, tool: str) -> str:
    """The assistant text the run showed before its first call to a tool (by short
    name): what the user saw at the gate. All of it when the tool was never called."""
    parts = []
    for line in _lines(outputs):
        if line.get("type") != "assistant":
            continue
        for block in _blocks(line):
            if not isinstance(block, dict):
                continue
            if block.get("type") == "tool_use" and short_name(block.get("name", "")) == tool:
                return "\n\n".join(parts)
            if block.get("type") == "text":
                parts.append(block.get("text", ""))
    return "\n\n".join(parts)
