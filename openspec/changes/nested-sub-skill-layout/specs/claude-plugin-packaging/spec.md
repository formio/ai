## MODIFIED Requirements

### Requirement: Marketplace manifest advertises the plugin

The repository SHALL publish a plugin marketplace manifest at `.claude-plugin/marketplace.json` that lists the `formio-ai` plugin with a repository-relative `source` of `./plugins/formio-ai`, rather than the npm package `@formio/ai`.

Three consequences make the path form the better source. Claude Code clones the marketplace repository, so `./plugins/formio-ai` resolves there and an install no longer waits on an npm publish. The `skills` CLI reads skill paths declared in a plugin marketplace manifest, so declaring the path is what makes `npx skills add formio/ai` discover the Form.io skills instead of the repository's internal tooling. And GitHub Copilot CLI reads a marketplace from `.claude-plugin/marketplace.json` as well as `.github/plugin/marketplace.json`, so one file serves both.

Because a cloned repository contains only committed files, a manifest reachable from this path SHALL launch the MCP server either from npm or from a file committed under `plugins/formio-ai/` — never from build output the clone lacks. The Claude Code manifest launches the committed `plugins/formio-ai/server/` (see the `plugin-vendored-server` capability); every other manifest launches from npm — see the MCP server declaration requirement below.

#### Scenario: Marketplace manifest is valid

- **WHEN** a Claude Code user adds the Form.io marketplace from this repository
- **THEN** Claude Code reads `.claude-plugin/marketplace.json` and discovers a plugin named `formio-ai` whose source is the repository path `./plugins/formio-ai`

#### Scenario: Skills CLI discovers the library through the manifest

- **WHEN** `npx skills add formio/ai --list` runs with no other flag
- **THEN** the Form.io library is listed, with the `formio-angular` and `formio-react` branch documents shipping inside their skills' directories rather than as skills of their own

#### Scenario: Copilot CLI can add the same marketplace

- **WHEN** `.claude-plugin/marketplace.json` is inspected
- **THEN** it is a valid plugin marketplace manifest for GitHub Copilot CLI as well as Claude Code
