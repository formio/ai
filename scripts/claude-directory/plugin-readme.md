# Form.io for Claude

Build Form.io forms and applications by describing them. This plugin bundles the Form.io MCP server and the Form.io skills library, so Claude can plan a data model, create and edit forms, add server-side actions, and build a complete Angular or React application on a Form.io project.

## Requirements

- Node.js 22.12 or newer. The plugin runs its server on your computer.
- A Form.io project, on Form.io's hosted cloud or on your own deployment.

## Getting started

Install the plugin, start a new session, and describe what you want:

- "Plan the resources for a help desk with tickets, agents, and SLA tiers."
- "Build me a task manager where users only see tasks in projects they belong to."
- "Generate a wizard form for an insurance claim with three pages."
- "Email legal@example.com whenever a contractRequest is submitted."

Claude asks for your Project URL the first time it needs one, and records it for the folder you are working in. The first request to your project opens the Form.io login in your browser.

## What the plugin does with your data

The server sends requests only to the Form.io deployment you configure, and collects no telemetry. It keeps the login token and the folder-to-project mapping under `~/.formio` on your computer. See the [Form.io privacy policy](https://form.io/privacy).

## More

The [formio/ai repository](https://github.com/formio/ai#readme) has the full documentation, every tool the server offers, its options, and the issue tracker.

## License

MIT
