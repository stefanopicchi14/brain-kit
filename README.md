# brain-kit

A Claude Code plugin that interviews you and builds a **brain**: a markdown knowledge graph of your business (projects, clients, cases, people, services and accounts) that Claude reads in every session.

- **Adapts to any business.** You choose the vocabulary: Projects, Clients, Cases, Properties... and which accounts each one has.
- **Context by folder.** Open Claude Code inside a project folder and that project's nodes are injected automatically. Elsewhere, nothing is injected, but any session can still read the brain.
- **Secrets stay out of the brain.** Nodes hold refs (`keychain:clinic/supabase/token`, `gh:account`, `file:.env#VAR`, `env:VAR`); values live in the macOS Keychain, libsecret or `pass`.
- **Optional Fathom sync.** Each recorded call becomes a node under its client, action items become tasks, and Google Meet calls split at 1 hour are merged.
- **Plain markdown.** Browse it as a graph in Obsidian, and keep it in a local git repo.

## Install

```
/plugin marketplace add stefanopicchi14/brain-kit
/plugin install brain-kit@brain-kit
```

From a local clone: `/plugin marketplace add /path/to/brain-kit`.

Requirements: Node 18+, git. Optional: `gh` (GitHub refs), Obsidian.

## Use

- "Build my brain" (or `/brain-kit:brain-setup`) runs the interview and builds everything.
- "Add this project to my brain" (or `/brain-kit:brain-add`) adds one entity later.

## What gets installed

| Where | What | Undo |
|-------|------|------|
| Your brain folder | Nodes, `brain.config.json`, `bin/` scripts | Delete the folder |
| `~/.claude/settings.json` | SessionStart hook and `additionalDirectories` (backup written first) | `node skills/brain-setup/scripts/install-session.mjs --brain <dir> --uninstall` |
| `~/.claude/CLAUDE.md` | A marked `<!-- brain-kit:<id> -->` section with the brain rules | Same command |
| launchd / crontab (Fathom only) | Sync every 15 minutes | `schedule.mjs --brain <dir> --job fathom --uninstall` |

Each step asks before changing anything outside the brain folder.

## Brain scripts

| Script | Purpose |
|--------|---------|
| `bin/brain-context.mjs` | SessionStart hook: injects the entity that owns the session's folder |
| `bin/new-entity.mjs "<Name>" [--local-path p]` | Adds an entity from the template |
| `bin/secret set\|get\|rm\|ls\|resolve` | Secret store and ref resolver |
| `bin/fathom-sync.mjs [--full] [--offline] [--no-commit]` | Fathom calls sync |
| `bin/fathom transcript <id>` | Transcript on demand (never stored) |

## Develop

```
node --test tests/*.test.mjs
claude plugin validate .
```
