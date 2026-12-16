#!/usr/bin/env node
// Runs a brain job periodically: a launchd agent on macOS, a crontab line on Linux.
// Usage: schedule.mjs --brain <dir> --job fathom [--every <seconds>] [--uninstall] [--dry-run]
// --dry-run prints what would be installed and changes nothing.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { expandHome, loadConfig, slugify } from "../assets/bin/lib/config.mjs";

const JOBS = { fathom: "fathom-sync.mjs" };
const { values } = parseArgs({
  options: {
    brain: { type: "string" },
    job: { type: "string" },
    every: { type: "string", default: "900" },
    platform: { type: "string", default: process.platform },
    uninstall: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
  },
});
const die = (m) => { console.error(`schedule: ${m}`); process.exit(1); };
if (!values.brain || !values.job) die("usage: schedule.mjs --brain <dir> --job fathom [--every <seconds>] [--uninstall] [--dry-run]");
if (!JOBS[values.job]) die(`unknown job "${values.job}" (known: ${Object.keys(JOBS).join(", ")})`);
const every = Number(values.every);
if (!Number.isInteger(every) || every < 60) die("--every must be whole seconds, at least 60");

const cfg = loadConfig(path.resolve(expandHome(values.brain)));
const script = path.join(cfg.dir, "bin", JOBS[values.job]);
const label = `io.brainkit.${slugify(cfg.name)}.${values.job}`;
const tag = `# brain-kit:${slugify(cfg.name)}:${values.job}`;
const log = values.platform === "darwin"
  ? path.join(os.homedir(), "Library", "Logs", `${label}.log`)
  : path.join(os.homedir(), ".local", "state", `${label}.log`);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function plist() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${label}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${esc(process.execPath)}</string>
    <string>${esc(script)}</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${esc(cfg.dir)}</string>
  <key>StartInterval</key>
  <integer>${every}</integer>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${esc(log)}</string>
  <key>StandardErrorPath</key>
  <string>${esc(log)}</string>
</dict>
</plist>
`;
}

function cronLine() {
  const min = Math.max(1, Math.round(every / 60));
  const when = min < 60 ? `*/${min} * * * *` : `0 */${Math.max(1, Math.round(min / 60))} * * *`;
  return `${when} "${process.execPath}" "${script}" >> "${log}" 2>&1 ${tag}`;
}

if (values.platform === "darwin") {
  const file = path.join(os.homedir(), "Library", "LaunchAgents", `${label}.plist`);
  if (values["dry-run"]) { console.log(values.uninstall ? `would remove ${file}` : `${file}\n${plist()}`); process.exit(0); }
  const domain = `gui/${process.getuid()}`;
  try { execFileSync("launchctl", ["bootout", `${domain}/${label}`], { stdio: "ignore" }); } catch { /* not loaded */ }
  if (values.uninstall) { fs.rmSync(file, { force: true }); console.log(`removed ${label}`); process.exit(0); }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, plist());
  execFileSync("launchctl", ["bootstrap", domain, file]);
  console.log(`installed ${label}: every ${every}s, log ${log}`);
} else if (values.platform === "linux") {
  if (values["dry-run"]) { console.log(values.uninstall ? `would remove the crontab line tagged ${tag}` : cronLine()); process.exit(0); }
  const list = spawnSync("crontab", ["-l"], { encoding: "utf8" });
  if (list.status !== 0 && !/no crontab/i.test(list.stderr || "")) die(`could not read your crontab, nothing changed: ${(list.stderr || list.error?.message || "").trim()}`);
  const current = list.status === 0 ? list.stdout : "";
  const kept = current.replace(/\n$/, "").split("\n").filter((l, i, all) => !l.endsWith(tag) && !(all.length === 1 && l === ""));
  if (!values.uninstall) { fs.mkdirSync(path.dirname(log), { recursive: true }); kept.push(cronLine()); }
  execFileSync("crontab", ["-"], { input: kept.join("\n") + "\n" });
  console.log(values.uninstall ? `removed ${tag}` : `installed: ${cronLine()}`);
} else {
  die(`unsupported platform ${values.platform}: run ${script} with your own scheduler`);
}
