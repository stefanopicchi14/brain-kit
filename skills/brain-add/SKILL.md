---
name: brain-add
description: "Trigger: add to the brain, cargalo al cerebro, new project or client in my brain. Add one entity to an existing brain-kit brain from discovery and questions."
license: Apache-2.0
metadata:
  author: "brain-kit"
  version: "1.0"
---

## Activation Contract

Load when the user asks to add a project, client, case or other entity to an existing brain (a folder with `brain.config.json`). With no brain yet, use `brain-setup`.

## Hard Rules

- Find the brain from the global `CLAUDE.md` section `<!-- brain-kit:... -->`, or ask for its path.
- Read the brain's `CLAUDE.md` and `brain.config.json` first; use its labels and fields.
- One question at a time. Discover before asking; never invent facts (`not verified`).
- NEVER read, print or store secret values. `.env` files: variable names only. The user stores values with `! <brain>/bin/secret set <path>`.
- Do not edit other entities' nodes.

## Decision Gates

| Situation | Action |
|-----------|--------|
| The session is inside the entity's folder | Use the cwd as `Local path` and discover from it |
| An entity with that slug exists | Update it instead of creating a duplicate |
| Fathom is enabled and the client has calls | Add their speaker rows to `Fathom - <contacts>` and run `bin/fathom-sync.mjs` |

## Execution Steps

1. Discover per phase 5 of `../brain-setup/references/interview.md`.
2. `node <brain>/bin/new-entity.mjs "<Name>" --local-path <path>`.
3. Fill the main node and resource nodes; remove resources that do not apply.
4. Commit in the brain when git is on: `git -C <brain> add -A && git -C <brain> commit -m "docs(<slug>): add <Name>"`.
5. Tell the user that new sessions in that folder get the context (or run `/clear` in the current one).

## Output Contract

Return: entity folder, facts marked `not verified`, `bin/secret set` commands still pending, and the commit.

## References

- `../brain-setup/references/interview.md` — discovery checklist (phase 5).
