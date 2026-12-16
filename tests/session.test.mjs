import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { INSTALL, read, run, scaffoldBrain, scratch, spanishAgency, writeJson } from "./helpers.mjs";

const dirs = [];
const tmp = () => { const d = scratch(); dirs.push(d); return d; };
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function brainWithEntities(base) {
  const code = path.join(base, "code");
  const brain = scaffoldBrain({ ...spanishAgency(path.join(base, "brain")), codeRoots: [code] }, base);
  const add = (name, local) => {
    const r = spawnSync(process.execPath, [path.join(brain, "bin/new-entity.mjs"), name, "--local-path", local], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  add("Alfa", path.join(code, "alfa"));
  add("Alfa Mobile", path.join(code, "alfa", "mobile"));
  add("Beta", path.join(code, "client-b", "beta-app"));
  return { brain, code };
}

function context(brain, cwd) {
  const r = spawnSync(process.execPath, [path.join(brain, "bin/brain-context.mjs")], { input: JSON.stringify({ cwd }), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
}

test("brain-context injects the entity whose Local path contains the cwd", () => {
  const { brain, code } = brainWithEntities(tmp());
  const out = context(brain, path.join(code, "alfa", "src"));
  assert.equal(out.hookEventName, "SessionStart");
  assert.match(out.additionalContext, /Acme Studio brain/);
  assert.match(out.additionalContext, /# Alfa\n/);
  assert.match(out.additionalContext, /Alfa - Supabase/);
});

test("brain-context picks the longest matching path", () => {
  const { brain, code } = brainWithEntities(tmp());
  const out = context(brain, path.join(code, "alfa", "mobile", "app"));
  assert.match(out.additionalContext, /# Alfa Mobile\n/);
  assert.doesNotMatch(out.additionalContext, /# Alfa\n/);
});

test("brain-context maps a client's top folder under a code root to its entity", () => {
  const { brain, code } = brainWithEntities(tmp());
  assert.match(context(brain, path.join(code, "client-b", "other-repo")).additionalContext, /# Beta\n/);
});

test("brain-context matches Local paths that contain spaces", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "my brain")), base);
  const local = path.join(base, "code dir", "Client X", "app");
  const r = spawnSync(process.execPath, [path.join(brain, "bin/new-entity.mjs"), "Spacey", "--local-path", local], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(context(brain, path.join(local, "src")).additionalContext, /# Spacey\n/);
  assert.equal(context(brain, path.join(base, "code dir", "Client")), null);
});

test("brain-context stays silent outside registered folders and never fails", () => {
  const { brain, code } = brainWithEntities(tmp());
  assert.equal(context(brain, path.join(code, "unknown")), null);
  assert.equal(context(brain, "/"), null);
  fs.rmSync(path.join(brain, "brain.config.json"));
  assert.equal(context(brain, path.join(code, "alfa")), null);
});

function homeFiles(base) {
  const settings = writeJson(path.join(base, "settings.json"), {
    hooks: { SessionStart: [{ hooks: [{ type: "command", command: "other-tool hook" }] }] },
    permissions: { allow: ["Bash(git *)"] },
  });
  const claudeMd = path.join(base, "CLAUDE.md");
  fs.writeFileSync(claudeMd, "# Mine\n\nKeep this.\n");
  return { settings, claudeMd };
}

test("install-session merges hook, directory and CLAUDE.md section, keeping existing config", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  const { settings, claudeMd } = homeFiles(base);
  const r = run(INSTALL, ["--brain", brain, "--settings", settings, "--claude-md", claudeMd]);
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(read(settings));
  assert.equal(s.hooks.SessionStart.length, 2);
  assert.equal(s.hooks.SessionStart[0].hooks[0].command, "other-tool hook");
  const cmd = s.hooks.SessionStart[1].hooks[0].command;
  assert.ok(cmd.includes(process.execPath) && cmd.includes(path.join(brain, "bin/brain-context.mjs")), cmd);
  assert.deepEqual(s.permissions.allow, ["Bash(git *)"]);
  assert.deepEqual(s.permissions.additionalDirectories, [brain]);
  const md = read(claudeMd);
  assert.match(md, /^# Mine\n\nKeep this\.\n/);
  assert.match(md, /<!-- brain-kit:acmestudio -->[\s\S]*Acme Studio brain[\s\S]*<!-- \/brain-kit:acmestudio -->/);
  assert.ok(fs.readdirSync(base).some((f) => f.startsWith("settings.json.bak-brain-kit")));
});

test("install-session is idempotent and --uninstall restores the rest", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  const { settings, claudeMd } = homeFiles(base);
  const args = ["--brain", brain, "--settings", settings, "--claude-md", claudeMd];
  run(INSTALL, args);
  const once = [read(settings), read(claudeMd)];
  run(INSTALL, args);
  assert.deepEqual([read(settings), read(claudeMd)], once);

  const r = run(INSTALL, [...args, "--uninstall"]);
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(read(settings));
  assert.equal(s.hooks.SessionStart.length, 1);
  assert.deepEqual(s.permissions, { allow: ["Bash(git *)"] });
  assert.equal(read(claudeMd), "# Mine\n\nKeep this.\n");
});

test("install-session creates settings and CLAUDE.md when missing", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  const settings = path.join(base, "new", "settings.json");
  const claudeMd = path.join(base, "new", "CLAUDE.md");
  assert.equal(run(INSTALL, ["--brain", brain, "--settings", settings, "--claude-md", claudeMd]).status, 0);
  assert.equal(JSON.parse(read(settings)).hooks.SessionStart.length, 1);
  assert.match(read(claudeMd), /<!-- brain-kit:acmestudio -->/);
});
