# Example prompts

Copy-paste prompts for exercising the Form.io skills library in any coding agent the [library is installed in](../README.md#getting-started). Each subfolder targets a skill entry point; each file is one self-contained prompt plus notes on what it should exercise.

- [`apps/`](./apps/) — full application builds and extensions through the `formio-application` orchestrator (plan → import → framework scaffold).
- [`forms/`](./forms/) — single-form and wizard builds through the `formio-form-builder` orchestrator (intent → schema → saved form, optional embed handoff).
- [`embed/`](./embed/) — embedding already-saved forms with the `formio-form` skill and the `@formio/js` renderer.
- Agentic forms with the Form.io Universal Agent Gateway live with the UAG extension, in [`plugins/formio-ai-uag/examples/`](../plugins/formio-ai-uag/examples/) — they need the extension's `formio-uag` skill (tasks, the chat widget, Agentic Formflow, Run task workflows).
- [`api/`](./api/) — direct REST-surface work through the `formio-api` skill (backed by the MCP server's first-party tools).
- [`mcp/`](./mcp/) — raw MCP tool calls with NO skill involved; verifies the `@formio/mcp` server standalone ([configured by hand](../README.md#manual-configuration), no plugin).

## How to run one

1. Install the library in your agent ([steps](../README.md#getting-started)), then start a new session in a new, empty folder.
2. Paste the prompt from the example file. The first Form.io tool call asks which project to use, unless [one is already set](../README.md#project-setup) for that folder. Use a project you can safely change: most of the prompts write to it.
3. Prompts open with the skill's name as a Claude Code command (e.g. `/formio-application`), so the skill is chosen explicitly. In a client that calls skills differently, or to test whether the agent finds the skill on its own, leave that word out.

**Contributors:** to run a prompt against uncommitted skill changes, start Claude Code at the root of your clone instead. The `.claude/skills/` symlinks load the live `plugins/formio-ai/skills/` sources, and skill descriptions are read once, at session start.

Generated applications land in the folder you started in, or where the prompt says. In a clone, use a new folder under `examples/` whose name ends in `-app`, which git ignores.
