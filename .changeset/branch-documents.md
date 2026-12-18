---
'@formio/ai': minor
---

`formio-angular` and `formio-react` now hold their embed and resources branches as branch documents — `embed/EMBED.md` and `resources/RESOURCES.md` — instead of nested sub-skills (`formio-angular-form`, `formio-angular-resources`, `formio-react-form`, `formio-react-resources`). Clients disagreed about a nested `SKILL.md`: Codex listed each as a skill of its own, while Claude Code and the Skills CLI ignored them. Codex now lists only the thirteen top-level skills; anything that loaded a sub-skill by its old path should load the branch document instead. Claude Code routing is unchanged.

The renderer's security rules now have one home, `formio-form`'s `## Security` section. `formio-angular/SKILL.md` and `formio-react/SKILL.md` each carry a short section of their own covering what their framework's mounting adds, and point to it.
