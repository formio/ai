---
'@formio/ai': minor
---

Move the `formio-uag` skill out of this library into the new UAG extension, and add `formio-extensions`, a catalog skill that routes requests to Form.io capabilities installed separately.

- **The UAG skill is now an extension.** Agentic forms with the Universal Agent Gateway — agent-ready forms, tasks and `uag*` properties, the chat widget, Agentic Formflow, "Agent: Run task" workflows, deploying the UAG — come from `@formio/ai-uag`. Install it with `npx skills add formio/uag`, or in Claude Code with `/plugin install formio-ai-uag@formio` from the `formio` marketplace, which installs this plugin with it. Its skill is still named `formio-uag`; in Claude Code it is namespaced `formio-ai-uag:formio-uag`, no longer `formio-ai:formio-uag`.
- **`formio-extensions`** recognizes a request an extension covers. When the extension is installed it hands the request to that skill; when it is not, it tells you how to install it and waits, rather than attempting the work from general knowledge. `formio-actions`, `formio-form` and `formio-form-builder` now point agentic requests at it.
- **What to check:** your own prompts, rules or scripts that name `formio-ai:formio-uag` or the old `plugin/skills/formio-uag/` path, and environments where a second plugin cannot be installed. The UAG example prompts moved from `examples/agents/` to `extensions/uag/examples/`.
- Every other skill and the MCP server are unchanged. The library's skill descriptions take about 260 fewer characters of Claude Code's skill-listing budget, and an extension's description is listed only where it is installed, so further extensions do not grow every install's share.
