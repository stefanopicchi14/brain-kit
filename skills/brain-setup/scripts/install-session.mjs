#!/usr/bin/env node
// Wires a brain into Claude Code sessions, idempotently:
// - SessionStart hook running <brain>/bin/brain-context.mjs (other hooks are kept)
// - permissions.additionalDirectories += <brain> (read access from any session)
// - a marked section in the global CLAUDE.md with the brain's working rules
// Usage: install-session.mjs --brain <dir> [--settings <file>] [--claude-md <file>] [--uninstall]
// Defaults: ~/.claude/settings.json and ~/.claude/CLAUDE.md. A timestamped backup of
// settings.json is written next to it before any change.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { expandHome, loadConfig, slugify } from "../assets/bin/lib/config.mjs";

const { values } = parseArgs({
  options: {
    brain: { type: "string" },
    settings: { type: "string", default: path.join(os.homedir(), ".claude", "settings.json") },
    "claude-md": { type: "string", default: path.join(os.homedir(), ".claude", "CLAUDE.md") },
    uninstall: { type: "boolean", default: false },
  },
});
if (!values.brain) {
  console.error("Usage: install-session.mjs --brain <dir> [--settings <file>] [--claude-md <file>] [--uninstall]");
  process.exit(2);
}

const cfg = loadConfig(path.resolve(expandHome(values.brain)));
const brain = cfg.dir;
const script = path.join(brain, "bin", "brain-context.mjs");
const command = `"${process.execPath}" "${script}" 2>/dev/null || true`;
const id = slugify(cfg.name);
const open = `<!-- brain-kit:${id} -->`;
const close = `<!-- /brain-kit:${id} -->`;

function section() {
  const L = cfg.labels;
  const ent = L.entity.toLowerCase();
  const commit = cfg.git
    ? `- After editing the brain, commit there: \`git -C "${brain}" add -A && git -C "${brain}" commit -m "docs(<slug>): <what changed>"\` (local repo, never push unless asked).\n`
    : "";
  return `${open}
## ${cfg.name} brain

The ${cfg.name} brain lives at \`${brain}\` (Obsidian-style markdown; read its \`CLAUDE.md\` before editing it). A SessionStart hook injects the current ${ent}'s nodes when the session runs inside a registered ${ent} folder; otherwise nothing is injected. Any session may read the brain to answer questions.

- Only when that ${ent} context was injected: after finishing a task that changes the ${ent}'s state, update its nodes in \`${path.join(brain, L.entitiesDir)}/<slug>/\` (check off resolved \`- [ ]\` items, add new pending items, update status and accounts when they changed). Keep edits small.
- New credentials: the user stores them with \`${path.join(brain, "bin/secret")} set <path>\`; write only the ref. NEVER write secret values into any node, and never print resolved secrets.
- Never create a new ${ent} node, or edit another ${ent}'s nodes, unless the user explicitly asks. To add one when asked, follow the brain's \`CLAUDE.md\` ("Adding nodes").
- If nothing relevant changed, do not touch the brain.
${commit}${close}`;
}

function updateSettings() {
  const file = values.settings;
  const exists = fs.existsSync(file);
  const s = exists ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const before = JSON.stringify(s);
  const ours = (entry) => (entry.hooks || []).some((h) => typeof h.command === "string" && h.command.includes(script));

  s.hooks ||= {};
  const start = (s.hooks.SessionStart || []).filter((e) => !ours(e));
  if (!values.uninstall) start.push({ matcher: "startup|resume|clear|compact", hooks: [{ type: "command", command, timeout: 10 }] });
  if (start.length) s.hooks.SessionStart = start;
  else delete s.hooks.SessionStart;
  if (!Object.keys(s.hooks).length) delete s.hooks;

  s.permissions ||= {};
  const dirs = (s.permissions.additionalDirectories || []).filter((d) => d !== brain);
  if (!values.uninstall) dirs.push(brain);
  if (dirs.length) s.permissions.additionalDirectories = dirs;
  else delete s.permissions.additionalDirectories;
  if (!Object.keys(s.permissions).length) delete s.permissions;

  if (JSON.stringify(s) === before && exists) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (exists) fs.copyFileSync(file, `${file}.bak-brain-kit-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  fs.writeFileSync(file, JSON.stringify(s, null, 2) + "\n");
  return true;
}

function updateClaudeMd() {
  const file = values["claude-md"];
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const re = new RegExp(`\\n*${open}[\\s\\S]*?${close}\\n?`);
  const base = text.replace(re, "\n").replace(/\n*$/, text.trim() ? "\n" : "");
  const next = values.uninstall ? base : `${base}${base ? "\n" : ""}${section()}\n`;
  if (next === text) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  return true;
}

const changedSettings = updateSettings();
const changedMd = updateClaudeMd();
const verb = values.uninstall ? "removed" : "installed";
console.log(`${verb}: settings ${changedSettings ? "updated" : "unchanged"} (${values.settings}), CLAUDE.md ${changedMd ? "updated" : "unchanged"} (${values["claude-md"]})`);
