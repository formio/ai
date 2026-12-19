---
'@formio/ai': minor
'@formio/ai-uag': minor
---

Install the plugins in Codex and GitHub Copilot. The repository now carries a marketplace index for each — `.agents/plugins/marketplace.json` for Codex and `.github/plugin/marketplace.json` for the GitHub Copilot CLI and VS Code — beside the Claude Code and Cursor ones, and each plugin's `plugin.json` carries its Codex listing (display name, descriptions, default prompts, logo and policy links) under `extensions["com.openai"]`. Both clients read the vendor-neutral Agent Plugins `plugin.json`, so no new manifest is added. The README gives every client's install steps and what each install delivers.
