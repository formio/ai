// The core-check paragraph every extension skill carries verbatim
// (`skill-extensions` spec, "An extension checks for the core library before
// anything else it needs from it").
//
// The core library's own preflight assumes `formio-mcp-setup` is installed beside
// every gated skill, because `npx skills add formio/ai` installs the library as a
// unit. An extension installs on its own, so it checks that assumption first. The
// text is kept here, once, so a new extension copies it rather than writing its
// own, and the suites compare every extension against it.
//
// It names no extension, so it is the same text in every one.

export const CORE_CHECK_HEADING = '## Requires the Form.io core library';

export const CORE_CHECK_PARAGRAPH =
  '**This skill is an extension of the Form.io core library and needs that library installed beside it.** Check for it when you reach the first step that needs a core skill or a Form.io tool, not when this skill activates: the core library is present when the `formio-mcp-setup` skill is in your list of available skills, under its bare name or a client-namespaced one such as `formio-ai:formio-mcp-setup`. If it is, continue with the preflight below. If it is not, tell the user that this skill needs the Form.io core library, that it installs with `npx skills add formio/ai` or, in Claude Code, as the `formio-ai` plugin from the `formio` marketplace (`/plugin marketplace add https://github.com/formio/ai.git`, then `/plugin install formio-ai@formio`), and that their client may need a reload or a new session before it is listed. Then stop before any step that needs a core skill or a Form.io tool. Questions this skill’s own text answers need neither, and you may still answer them.';
