---
name: brain-setup
description: "Trigger: build a brain, second brain, knowledge graph, armar mi cerebro, project memory for Claude. Interview the user and build a brain wired into every session."
license: Apache-2.0
metadata:
  author: "brain-kit"
  version: "1.0"
---

## Activation Contract

Load when the user wants a persistent knowledge graph of their business (projects, clients, cases, people, accounts) that Claude reads in every session. For adding one entity to an existing brain, use `brain-add`.

## Hard Rules

- Paths below are relative to this skill's base directory. Scripts need Node 18+.
- Ask ONE question at a time, in the user's language; use `AskUserQuestion` when the answer is a choice. Stop and wait after each question.
- Discover before asking: read folders, git remotes, READMEs, configs. Ask only what discovery cannot answer, and confirm what you inferred.
- NEVER read, print or store secret values. From `.env` files read variable NAMES only. Never ask the user to paste a secret in chat: they run `! <brain>/bin/secret set <path>` themselves.
- Never invent facts. Write `not verified` when unsure.
- Changing `~/.claude/settings.json`, the global `CLAUDE.md`, or installing a scheduled job needs the user's explicit yes first.
- Node bodies, code and field names are in English. Folder and node names follow the brain language (`labels`).

## Decision Gates

| Situation | Action |
|-----------|--------|
| Target folder already has `brain.config.json` | Do not re-init: offer `brain-add` or editing nodes |
| No code or document folders | Skip `codeRoots` and `Local path`; the brain still works from any session through `additionalDirectories` |
| macOS / Linux with libsecret / pass / none | `secrets.backend`: `macos-keychain` / `libsecret` / `pass` / `none` (only `file:` and `env:` refs) |
| User records meetings with Fathom | Run the Fathom step in `references/integrations.md`; other tools: one service node with refs only |

## Execution Steps

1. Preflight: `node --version`, `git --version`, OS. Check whether a brain exists at the target.
2. Interview by the phases in `references/interview.md`, adapting the vocabulary with its business table.
3. Write the answers to a scratch file (format: `references/answers.md`). Show a short summary and get a yes.
4. `node scripts/scaffold.mjs init --answers <file>`.
5. For each entity the user wants: discover, then `node <brain>/bin/new-entity.mjs "<Name>" --local-path <path>`, then fill its nodes (`references/interview.md`, phase 5). Commit after each one if git is on.
6. Integrations the user chose (`references/integrations.md`).
7. With the user's yes: `node scripts/install-session.mjs --brain <brain>`. Offer Obsidian to browse the graph.
8. Verify: `echo '{"cwd":"<an entity Local path>"}' | node <brain>/bin/brain-context.mjs` prints that entity; a folder outside prints nothing.

## Output Contract

Return: brain path, entities created, refs the user still has to store (`bin/secret set` commands), what was installed in Claude Code (and how to undo: `install-session.mjs --uninstall`), and that new sessions (or `/clear`) pick it up.

## References

- `references/interview.md` — phases, question bank, business adaptation, discovery checklist.
- `references/answers.md` — answers file format for `scaffold.mjs`.
- `references/integrations.md` — Fathom calls sync and scheduling.
