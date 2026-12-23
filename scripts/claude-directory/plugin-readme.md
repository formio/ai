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

The server runs on your computer and collects no telemetry. It reads and writes forms, resources, roles, actions and project settings on the Form.io deployment you configure, and the only other hosts involved are the ones named below. See the [Form.io privacy policy](https://form.io/privacy).

- **Install:** Claude Code installs the server's dependencies from the npm registry, at the versions in `package-lock.json`.
- **Login:** the server opens a login page in your browser, served from your own computer while you log in. The page signs in to your deployment, and loads its styles, fonts, logo and form library from `cdn.jsdelivr.net`, `fonts.googleapis.com`, `fonts.gstatic.com` and `portal.form.io`.
- **Files:** the login token and the folder-to-project mapping are kept under `~/.formio`.
- **API key:** optional. If you set `FORMIO_API_KEY` beside `FORMIO_PROJECT_URL` in the environment, the server uses that key for that project instead of the browser login.
- **Building an application:** when you ask for one, Claude proposes the commands that create it, such as the Angular CLI or Vite, and those download packages from the npm registry.

To stop the server changing anything on a deployment, set `FORMIO_READ_ONLY=true`.

## Troubleshooting

- **The Form.io tools are missing.** Start a new session, check that `node --version` prints 22.12 or newer, and check that your network allows `registry.npmjs.org`.
- **The login page does not open.** Copy the address Claude reports into a browser on the same computer.
- **Requests go to the wrong project.** Ask Claude which Form.io project this folder uses, and give it the right Project URL.

## Support

Report a problem in the [issue tracker](https://github.com/formio/ai/issues), or email support@form.io.

## More

The [formio/ai repository](https://github.com/formio/ai#readme) has the full documentation, every tool the server offers, its options, and the Form.io extensions.

## License

MIT
