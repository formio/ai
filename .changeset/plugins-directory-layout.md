---
'@formio/ai': patch
'@formio/ai-uag': patch
---

The source moved within the `formio/ai` repository: the core plugin is now at `plugins/formio-ai/` and the UAG extension at `plugins/formio-ai-uag/`, side by side, with a Cursor marketplace (`.cursor-plugin/marketplace.json`) beside the Claude Code one. Package names, plugin names, skills and the MCP server are unchanged. Links into the old `plugin/` and `extensions/uag/` paths on GitHub no longer resolve; `@formio/ai-uag`'s `homepage` and `repository.directory` point at `plugins/formio-ai-uag/`.
