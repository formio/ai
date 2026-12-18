---
'@formio/mcp': patch
'@formio/ai': patch
---

The server's source moved within the `formio/ai` repository from `packages/mcp-server/` to `packages/mcp/`, named for the `@formio/mcp` package. The package name, its commands, the Docker image and the MCP Registry entry are unchanged; `@formio/mcp`'s `repository.directory` and the MCP Registry `subfolder` now name `packages/mcp`, and the plugin's bundled server carries the new path in its generated version header.
