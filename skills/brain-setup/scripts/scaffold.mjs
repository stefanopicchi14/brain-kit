#!/usr/bin/env node
// Creates a brain from interview answers, and adds entity nodes to it.
// Usage:
//   scaffold.mjs init --answers <answers.json>
//   scaffold.mjs entity --brain <dir> --name <Name> [--local-path <path>]
// See ../references/answers.md for the answers format.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { CONFIG_FILE, buildLabels, expandHome, loadConfig, slugify } from "../assets/bin/lib/config.mjs";
import { addEntity, entityFiles, list, write } from "../assets/bin/lib/nodes.mjs";

const ASSETS = path.resolve(import.meta.dirname, "..", "assets");
const BACKENDS = ["macos-keychain", "libsecret", "pass", "none"];

const die = (msg) => { console.error(`scaffold: ${msg}`); process.exit(1); };
const refPrefix = (backend) => (backend === "macos-keychain" ? "keychain" : "secret");

function validate(a) {
  if (!a.name?.trim()) die("name is required");
  if (!a.dir?.trim()) die("dir is required");
  const backend = a.secrets?.backend || "none";
  if (!BACKENDS.includes(backend)) die(`secrets.backend must be one of ${BACKENDS.join(", ")}`);
  return { ...a, dir: path.resolve(expandHome(a.dir)), backend };
}

function configFrom(a) {
  return {
    version: 1,
    name: a.name,
    owner: a.owner || "",
    ownerAliases: a.ownerAliases || [],
    role: a.role || "",
    language: a.language || "en",
    labels: buildLabels(a.language, a.entity, a.labels),
    entityFields: a.entityFields || ["Client", "Status", "Local path"],
    resources: a.resources || [],
    codeRoots: a.codeRoots || [],
    groupByTopFolder: a.groupByTopFolder ?? true,
    timezone: a.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    secrets: { backend: a.backend, service: a.secrets?.service || `${slugify(a.name)}-brain`, refPrefix: refPrefix(a.backend) },
    git: a.git !== false,
    integrations: a.integrations || {},
  };
}

function brainClaudeMd(cfg) {
  const L = cfg.labels;
  const p = cfg.secrets.refPrefix;
  return `# ${cfg.name} brain

Knowledge graph for ${cfg.name}${cfg.owner ? `, kept by ${cfg.owner}` : ""}. Each markdown file is a node; each \`[[wikilink]]\` is an edge. Root: \`${cfg.name}.md\`. Folder and node names come from \`${CONFIG_FILE}\`.

## How to navigate
- Start at \`${cfg.name}.md\` and follow links to the node you need.
- \`${L.guidelines}.md\` defines the default tools and conventions. Apply them unless told otherwise.
- ${L.entities} live in \`${L.entitiesDir}/<slug>/\`: one main node plus one node per account or resource.
- Shared services and accounts used across ${L.entities.toLowerCase()} live in \`${L.servicesDir}/\`.

## Secrets (CRITICAL)
- Nodes NEVER contain secret values, only refs: \`${p}:<path>\`, \`gh:<account>\`, \`file:<path>#VAR\`, \`env:VAR\`.
- Resolve a ref only when a command needs it, inline: \`TOKEN=$(bin/secret resolve ${p}:<path>) some-cli ...\`.
- Never print, echo, log or write a resolved secret into any file or reply.
- If a ref is missing, ask the user to run \`bin/secret set <path>\` themselves.
- \`gh:<account>\` refs use the gh CLI per command: \`GH_TOKEN=$(gh auth token -u <account>) gh ...\`, never \`gh auth switch\`.

## People
- \`${L.people}.md\` lists the team. Anyone not in it is external (client, provider, counterpart).

## Adding nodes
- New ${L.entity.toLowerCase()}: \`bin/new-entity.mjs "<Name>" [--local-path <path>]\`, then fill the main node. Never invent facts: write "not verified" when unsure.
- New service: \`${L.servicesDir}/<Name>.md\`, linked from \`${L.services}.md\`.
- Every node starts with \`Parent: [[...]]\`. Keep edits small; never rewrite unrelated content.
${cfg.git ? "\n## Git\n- Local repository. Commit after each change: `git add -A && git commit -m \"docs(<slug>): <what changed>\"`. Never push unless the user asks.\n" : ""}`;
}

function init(answersFile) {
  if (!answersFile) die("usage: scaffold.mjs init --answers <answers.json>");
  const a = validate(JSON.parse(fs.readFileSync(answersFile, "utf8")));
  if (fs.existsSync(path.join(a.dir, CONFIG_FILE))) die(`${a.dir} already has a brain (${CONFIG_FILE}); edit it instead of re-running init`);
  const cfg = configFrom(a);
  const L = cfg.labels;
  const d = (...p) => path.join(a.dir, ...p);

  write(d(CONFIG_FILE), JSON.stringify(cfg, null, 2));
  write(d(`${cfg.name}.md`), `# ${cfg.name}

Root node of the brain.

${cfg.owner ? `Owner: ${cfg.owner}${cfg.role ? ` (${cfg.role})` : ""}` : ""}

- [[${L.entities}]] — ${L.entities.toLowerCase()} and their accounts
- [[${L.services}]] — shared services and accounts
- [[${L.people}]] — people and roles
- [[${L.guidelines}]] — how we work: tools, conventions
`);
  const team = (a.team || []).map((m) => `| ${m.name} | ${m.role || ""} | ${m.contact || ""} |`).join("\n");
  const former = (a.formerTeam || []).map((m) => `- ${m.name}: ${m.note || "former member"}`).join("\n");
  write(d(`${L.people}.md`), `# ${L.people}

Parent: [[${cfg.name}]]

| Name | Role | Contact |
|------|------|---------|
${team}

${former ? `## Former members\n${former}\n` : ""}`);
  const g = a.guidelines || {};
  write(d(`${L.guidelines}.md`), `# ${L.guidelines}

Parent: [[${cfg.name}]]

${Object.entries({ Tools: g.tools, "Working style": g.workingStyle, Conventions: g.conventions, Stack: g.stack })
  .filter(([, v]) => v !== undefined || !Object.keys(g).length)
  .map(([k, v]) => `## ${k}\n${(Array.isArray(v) ? v : [v || ""]).map((x) => `- ${x}`).join("\n")}`).join("\n\n")}
`);

  const services = [...(a.services || [])];
  if (cfg.integrations.fathom?.enabled && !services.some((s) => s.name === "Fathom")) services.push({ name: "Fathom", notes: "Meeting recorder. Calls are synced by bin/fathom-sync.mjs." });
  write(d(L.servicesDir, `${L.services}.md`), `# ${L.services}\n\nParent: [[${cfg.name}]]\n\n${list(services.map((s) => s.name))}\n`);
  for (const s of services) write(d(L.servicesDir, `${s.name}.md`), `# ${s.name}\n\nParent: [[${L.services}]]\n\n${s.notes || ""}\n\n## Accounts\n| Account | Use | Ref |\n|---------|-----|-----|\n`);

  write(d(L.entitiesDir, `${L.entities}.md`), `# ${L.entities}\n\nParent: [[${cfg.name}]]\n\n- [[${L.template}]] (template)\n`);
  for (const [f, c] of Object.entries(entityFiles(cfg, L.template, L.templateSlug))) write(d(L.entitiesDir, L.templateSlug, f), c);

  write(d("CLAUDE.md"), brainClaudeMd(cfg));
  write(d(".gitignore"), ".DS_Store\n.obsidian/workspace*.json\n.fathom/\n");

  const bin = d("bin");
  fs.cpSync(path.join(ASSETS, "bin"), bin, { recursive: true });
  const secret = path.join(bin, "secret");
  fs.writeFileSync(secret, fs.readFileSync(secret, "utf8").replace("__SERVICE__", cfg.secrets.service).replace("__BACKEND__", cfg.secrets.backend));
  for (const f of fs.readdirSync(bin)) if (!f.includes(".") || f.endsWith(".mjs")) fs.chmodSync(path.join(bin, f), 0o755);

  if (cfg.git) {
    const git = (...args) => execFileSync("git", ["-C", a.dir, ...args], { stdio: "pipe" });
    git("init", "-q");
    git("add", "-A");
    git("-c", "user.name=brain-kit", "-c", "user.email=brain-kit@localhost", "commit", "-q", "-m", "chore: scaffold brain");
  }
  console.log(a.dir);
}

function entity({ brain, name, "local-path": localPath }) {
  if (!brain || !name) die("usage: scaffold.mjs entity --brain <dir> --name <Name> [--local-path <path>]");
  try {
    console.log(addEntity(loadConfig(path.resolve(expandHome(brain))), name, localPath));
  } catch (e) {
    die(e.message);
  }
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { answers: { type: "string" }, brain: { type: "string" }, name: { type: "string" }, "local-path": { type: "string" } },
});
if (positionals[0] === "init") init(values.answers);
else if (positionals[0] === "entity") entity(values);
else die("usage: scaffold.mjs init --answers <file> | entity --brain <dir> --name <Name> [--local-path <path>]");
