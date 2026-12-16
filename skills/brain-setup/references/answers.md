# Answers file

`scripts/scaffold.mjs init --answers <file>` reads this JSON. Only `name` and `dir` are required.

```json
{
  "name": "Acme Studio",
  "dir": "~/brains/acme",
  "owner": "Ana Pérez",
  "ownerAliases": ["Ana"],
  "role": "Agency manager",
  "language": "es",
  "entity": { "plural": "Proyectos", "singular": "Proyecto" },
  "resources": ["GitHub", "Supabase", "Vercel"],
  "entityFields": ["Client", "Status", "Local path"],
  "codeRoots": ["~/dev/clients"],
  "groupByTopFolder": true,
  "timezone": "America/Argentina/Buenos_Aires",
  "secrets": { "backend": "macos-keychain", "service": "acme-brain" },
  "team": [{ "name": "Ana Pérez", "role": "Manager", "contact": "" }],
  "formerTeam": [{ "name": "Old Member", "note": "left in 2025, appears in old calls" }],
  "services": [{ "name": "GitHub", "notes": "Tokens managed by the gh CLI." }],
  "guidelines": { "tools": ["Linear"], "workingStyle": ["Weekly demo"], "conventions": ["Conventional commits"], "stack": ["Next.js"] },
  "git": true,
  "integrations": { "fathom": { "enabled": true, "secretRef": "keychain:fathom/main" } }
}
```

| Field | Effect |
|-------|--------|
| `language` | `es` or `en` default folder and node names (`labels` in `brain.config.json`) |
| `entity` | Overrides the entity names; the folder is the slug of `plural` |
| `resources` | One node per resource in every entity (`<Name> - <Resource>.md`) |
| `codeRoots` + `groupByTopFolder` | Folders where `brain-context` looks for the session's cwd |
| `secrets.backend` | `macos-keychain`, `libsecret`, `pass` or `none` |
| `labels` | Optional overrides of any label (`people`, `services`, `calls`...) |

After init, `brain.config.json` is the source of truth; edit it instead of re-running init.
