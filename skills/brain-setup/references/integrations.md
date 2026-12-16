# Integrations

## Fathom calls

Result: every recorded call becomes a node under its entity (summary, participants, action items, Recording ID), with an index per entity. Action items of new calls become checkbox tasks. Calls split by the Google Meet 1-hour limit are merged. Transcripts are never stored: agents fetch them with `bin/fathom transcript <id>`.

1. The user creates an API key in Fathom (Settings > API) and stores it: `! <brain>/bin/secret set fathom/<account>`.
2. Set `integrations.fathom` in `brain.config.json`: `{ "enabled": true, "secretRef": "keychain:fathom/<account>" }` (`secret:` prefix on Linux). Optional: `mergeSplitCalls` (default true), `minPartMinutes` (50), `maxGapMinutes` (15).
3. First run: `node <brain>/bin/fathom-sync.mjs --no-commit`. Calls before this run are imported as nodes; only later calls produce tasks.
4. Map speakers. Read `<services>/Fathom - <unassigned>.md`. For each unknown speaker, read the summaries of their calls and propose: an entity slug, the team tag, or `-` (ignore, for example inactive clients). Confirm with the user in batches, then write the table in `<services>/Fathom - <contacts>.md`:
   ```
   | Speaker | Entity |
   |---|---|
   | Client Joe | alfa |
   | Some Vendor | - |
   ```
   People in the people node count as team automatically.
5. Run the sync again until nothing relevant is left unassigned, then commit.
6. With the user's yes, schedule it: `node scripts/schedule.mjs --brain <brain> --job fathom --every 900` (launchd on macOS, crontab on Linux; `--dry-run` shows it first, `--uninstall` removes it).

## Other tools

For any other tool (CRM, chat, password manager): one node in services with what it is used for and its account refs, and a line in each entity that uses it. Do not build a sync unless the user asks.
