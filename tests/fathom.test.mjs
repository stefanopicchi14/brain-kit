import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { exists, gitLog, read, scaffoldBrain, scratch, spanishAgency, writeJson } from "./helpers.mjs";

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

const at = (h, m = 0) => `2026-12-20T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`;
const rec = (id, start, end, speakers, items = []) => ({
  id, title: "Impromptu Google Meet Meeting", created_at: end, start, end,
  url: `https://fathom.video/calls/${id}`, share_url: "", speakers,
  summary: `## Purpose\n\nTalk ${id}`, action_items: items.map((text) => ({ text, done: false, who: "" })),
});

const RECORDINGS = [
  rec("1", at(13), at(13, 30), ["Ana Pérez", "Client Joe"], ["Send quote"]),
  rec("2", at(15), at(15, 58), ["Ana Pérez", "Client Joe", "Luis Gómez"], ["Fix login"]),
  rec("3", at(16, 1), at(16, 20), ["Client Joe", "Ana Pérez"], ["Deploy"]),
  rec("4", at(18), at(18, 20), ["Ana Pérez", "Stranger"], ["Call back"]),
  rec("5", at(19), at(19, 20), ["Ana Pérez", "Luis Gómez"], ["Internal"]),
];

function setup(language = "es", recordings = RECORDINGS) {
  const base = scratch();
  dirs.push(base);
  const answers = { ...spanishAgency(path.join(base, "brain")), language, integrations: { fathom: { enabled: true, secretRef: "env:FATHOM_KEY" } } };
  const brain = scaffoldBrain(answers, base);
  const L = JSON.parse(read(path.join(brain, "brain.config.json"))).labels;
  const node = (...a) => spawnSync(process.execPath, a, { encoding: "utf8" });
  assert.equal(node(path.join(brain, "bin/new-entity.mjs"), "Alfa").status, 0);
  fs.writeFileSync(path.join(brain, L.servicesDir, `Fathom - ${L.contacts}.md`),
    `# Fathom - ${L.contacts}\n\n| Speaker | ${L.entity} |\n|---|---|\n| Client Joe | alfa |\n`);
  fs.mkdirSync(path.join(brain, ".fathom"));
  writeJson(path.join(brain, ".fathom/cache.json"), Object.fromEntries(recordings.map((r) => [r.id, r])));
  writeJson(path.join(brain, ".fathom/tasks-state.json"), { since: "2026-12-01T00:00:00Z", imported: [] });
  const sync = () => {
    const r = node(path.join(brain, "bin/fathom-sync.mjs"), "--offline");
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  return { brain, L, sync, p: (...a) => path.join(brain, L.entitiesDir, ...a) };
}

test("assigns calls by speaker, merges Meet-split parts and lists unknown speakers", () => {
  const { brain, L, sync, p } = setup();
  assert.match(sync(), /recordings=5 calls=4 assigned=2 unassigned=1/);
  const calls = fs.readdirSync(p("alfa", "llamadas")).sort();
  assert.equal(calls.length, 2);
  assert.match(calls[0], /^Alfa - Llamada 2026-12-20 1000\.md$/);
  const merged = read(p("alfa", "llamadas", calls[1]));
  assert.match(merged, /in 2 parts/);
  assert.match(merged, /Recording ID: 2, 3/);
  assert.match(read(p("alfa", "Alfa - Llamadas.md")), /\[\[Alfa - Llamada 2026-12-20 1200\\\|12:00\]\]/);
  const ua = read(path.join(brain, L.servicesDir, `Fathom - ${L.unassigned}.md`));
  assert.match(ua, /\| Stranger \|/);
  assert.doesNotMatch(ua, /Luis Gómez/);
});

test("imports action items once per call, into the entity or the inbox", () => {
  const { brain, L, sync, p } = setup();
  sync();
  const tasks = read(p("alfa", `Alfa - ${L.callTasks}.md`));
  assert.match(tasks, /<!-- fathom-call: 1 -->\n.*\n\n- \[ \] Send quote/);
  assert.match(tasks, /<!-- fathom-call: 2 -->[\s\S]*- \[ \] Fix login[\s\S]*<!-- fathom-call: 3 -->[\s\S]*- \[ \] Deploy/);
  assert.match(read(path.join(brain, L.servicesDir, `Fathom - ${L.inbox}.md`)), /<!-- fathom-call: 4 -->[\s\S]*Call back/);
  const before = read(p("alfa", `Alfa - ${L.callTasks}.md`));
  assert.match(sync(), /changed=0 removed=0 task_calls_imported=0/);
  assert.equal(read(p("alfa", `Alfa - ${L.callTasks}.md`)), before);
});

test("a late second part is appended to the section of the first one", () => {
  const { sync, L, p, brain } = setup("es", RECORDINGS.filter((r) => r.id !== "3"));
  sync();
  const cache = JSON.parse(read(path.join(brain, ".fathom/cache.json")));
  cache["3"] = RECORDINGS[2];
  writeJson(path.join(brain, ".fathom/cache.json"), cache);
  sync();
  const tasks = read(p("alfa", `Alfa - ${L.callTasks}.md`));
  assert.equal(tasks.match(/^## /gm).length, 2);
  assert.match(tasks, /<!-- fathom-call: 2 -->[\s\S]*Fix login\n\n<!-- fathom-call: 3 -->\nPart 2/);
});

test("remapping a speaker removes stale generated nodes and commits", () => {
  const { brain, L, sync, p } = setup();
  sync();
  fs.writeFileSync(path.join(brain, L.servicesDir, `Fathom - ${L.contacts}.md`), `| Speaker | X |\n|---|---|\n| Client Joe | - |\n`);
  assert.match(sync(), /removed=3/);
  assert.ok(!exists(p("alfa", "llamadas")));
  assert.ok(!exists(p("alfa", "Alfa - Llamadas.md")));
  assert.ok(exists(p("alfa", `Alfa - ${L.callTasks}.md`)), "task files are never removed");
  assert.match(gitLog(brain), /chore\(fathom\): sync calls/);
});

test("english brain uses its own labels", () => {
  const { sync, p } = setup("en");
  sync();
  assert.ok(exists(p("alfa", "Alfa - Calls.md")));
  assert.ok(exists(p("alfa", "Alfa - Call tasks.md")));
  assert.match(fs.readdirSync(p("alfa", "calls"))[0], /^Alfa - Call 2026-12-20/);
});
