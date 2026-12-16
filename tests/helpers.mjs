import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const SKILL = path.join(ROOT, "skills", "brain-setup");
export const SCAFFOLD = path.join(SKILL, "scripts", "scaffold.mjs");
export const INSTALL = path.join(SKILL, "scripts", "install-session.mjs");
export const SCHEDULE = path.join(SKILL, "scripts", "schedule.mjs");

/** Fresh scratch dir outside the repo; removed by the caller via cleanup(). */
export function scratch() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "brain-kit-test-"));
}

export function run(script, args, opts = {}) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8", ...opts });
}

export function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

export const read = (p) => fs.readFileSync(p, "utf8");
export const exists = (p) => fs.existsSync(p);

/** Answers that should reproduce the reference brain (Spanish labels, agency). */
export function spanishAgency(dir) {
  return {
    name: "Acme Studio",
    owner: "Ana Pérez",
    role: "Agency manager / PM",
    language: "es",
    dir,
    codeRoots: [path.join(dir, "..", "code")],
    timezone: "America/Argentina/Buenos_Aires",
    secrets: { backend: "none" },
    team: [
      { name: "Ana Pérez", role: "Manager" },
      { name: "Luis Gómez", role: "Developer" },
    ],
    formerTeam: [{ name: "Old Member", note: "left in 2025" }],
    services: [{ name: "GitHub", notes: "Tokens managed by the gh CLI." }, { name: "Fathom" }],
    resources: ["Supabase", "Vercel", "GitHub"],
    git: true,
  };
}

export function scaffoldBrain(answers, base) {
  const file = writeJson(path.join(base, "answers.json"), answers);
  const r = run(SCAFFOLD, ["init", "--answers", file]);
  if (r.status !== 0) throw new Error(`scaffold failed: ${r.stderr}`);
  return answers.dir;
}

export function gitLog(dir) {
  return execFileSync("git", ["-C", dir, "log", "--format=%s"], { encoding: "utf8" });
}
