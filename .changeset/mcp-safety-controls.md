---
'@formio/mcp': minor
'@formio/ai': minor
---

Add two opt-in restrictions, both off by default. `FORMIO_READ_ONLY` refuses every tool that writes to a Form.io deployment, and `FORMIO_DISABLED_TOOLS` refuses each tool it names. A refused tool stays listed and returns the new `TOOL_DISABLED` error code, naming the variable that disabled it. `server_status` reports the active restrictions, including deny-list names that match no tool. The server options are now documented in one table in the `@formio/mcp` README, which also explains how each client can be made to ask before calling the tools annotated destructive.
