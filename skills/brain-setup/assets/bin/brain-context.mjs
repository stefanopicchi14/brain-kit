#!/usr/bin/env node
// Claude Code SessionStart hook. When the session's cwd belongs to an entity of this
// brain (its "Local path:" or, with groupByTopFolder, the client folder right under a
// code root), print that entity's nodes as additionalContext. Elsewhere print nothing.
// It never fails the session: any error means no output.
import fs from "node:fs";
import path from "node:path";
import { brainDirFrom, expandHome, loadConfig } from "./lib/config.mjs";

// "Local path:" takes the whole line (paths may contain spaces): `quoted` or plain,
// with an optional trailing note in parentheses.
function localPath(text) {
  const m = text.match(/^Local path:[ \t]*(.*)$/m);
  if (!m) return "";
  const v = m[1].trim();
  const quoted = v.match(/^`([^`]+)`/);
  return quoted ? quoted[1] : v.replace(/\s+\([^()]*\)$/, "");
}

const inside = (cwd, dir) => cwd === dir || cwd.startsWith(dir + path.sep);

function candidates(localPath, cfg) {
  const out = [localPath];
  if (cfg.groupByTopFolder !== false) {
    for (const root of cfg.codeRoots) {
      const rel = path.relative(root, localPath);
      const parts = rel.split(path.sep);
      if (!rel.startsWith("..") && !path.isAbsolute(rel) && parts.length >= 2) out.push(path.join(root, parts[0]));
    }
  }
  return out;
}

function match(cfg, cwd) {
  const root = path.join(cfg.dir, cfg.labels.entitiesDir);
  let best = { len: 0, dir: null };
  for (const slug of fs.readdirSync(root)) {
    const dir = path.join(root, slug);
    if (slug === cfg.labels.templateSlug || !fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".md"))) {
      const local = localPath(fs.readFileSync(path.join(dir, f), "utf8"));
      if (!local) continue;
      for (const c of candidates(path.resolve(expandHome(local)), cfg)) {
        if (inside(cwd, c) && c.length > best.len) best = { len: c.length, dir };
      }
    }
  }
  return best.dir;
}

function main() {
  let cwd = "";
  try { cwd = JSON.parse(fs.readFileSync(0, "utf8") || "{}").cwd || ""; } catch { /* no stdin */ }
  cwd = path.resolve(cwd || process.cwd());
  const cfg = loadConfig(brainDirFrom(import.meta.dirname));
  const dir = match(cfg, cwd);
  if (!dir) return;
  let ctx = `# ${cfg.name} brain: ${cfg.labels.entity.toLowerCase()} context
This folder belongs to a ${cfg.labels.entity.toLowerCase()} registered in the ${cfg.name} brain at ${dir}.
Follow the "${cfg.name} brain" section of the global CLAUDE.md to keep these nodes up to date.
Secrets are refs only; resolve them inline with ${path.join(cfg.dir, "bin/secret")} resolve <ref>, never print them.
`;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
    ctx += `\n---\n## File: ${path.join(dir, f)}\n\n${fs.readFileSync(path.join(dir, f), "utf8")}`;
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: ctx } }));
}

try { main(); } catch { /* never block a session */ }
