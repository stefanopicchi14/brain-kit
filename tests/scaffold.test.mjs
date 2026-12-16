import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { SCAFFOLD, exists, gitLog, read, run, scaffoldBrain, scratch, spanishAgency, writeJson } from "./helpers.mjs";

const dirs = [];
const tmp = () => { const d = scratch(); dirs.push(d); return d; };
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

test("spanish agency answers reproduce the reference layout", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  for (const f of [
    "Acme Studio.md", "Equipo.md", "Directrices.md", "CLAUDE.md", "brain.config.json", ".gitignore",
    "proyectos/Proyectos.md", "proyectos/ejemplo/Ejemplo.md", "proyectos/ejemplo/Ejemplo - GitHub.md",
    "servicios/Servicios.md", "servicios/GitHub.md", "servicios/Fathom.md",
    "bin/secret", "bin/brain-context.mjs", "bin/lib/config.mjs",
  ]) assert.ok(exists(path.join(brain, f)), `missing ${f}`);

  const root = read(path.join(brain, "Acme Studio.md"));
  assert.match(root, /\[\[Proyectos\]\]/);
  assert.match(root, /\[\[Equipo\]\]/);
  assert.match(root, /Owner: Ana Pérez/);
  const team = read(path.join(brain, "Equipo.md"));
  assert.match(team, /Parent: \[\[Acme Studio\]\]/);
  assert.match(team, /\| Luis Gómez \| Developer \|/);
  assert.match(team, /## Former members\n- Old Member: left in 2025/);
  assert.match(read(path.join(brain, "servicios/Servicios.md")), /- \[\[GitHub\]\]\n- \[\[Fathom\]\]/);
  assert.match(read(path.join(brain, "servicios/GitHub.md")), /Tokens managed by the gh CLI\./);
  assert.match(read(path.join(brain, "proyectos/Proyectos.md")), /- \[\[Ejemplo\]\] \(template\)/);
  assert.match(read(path.join(brain, ".gitignore")), /^\.fathom\/$/m);
  assert.ok(fs.statSync(path.join(brain, "bin/secret")).mode & 0o100, "bin/secret not executable");
  assert.match(gitLog(brain), /chore: scaffold brain/);
});

test("english answers with a custom entity label use that vocabulary", () => {
  const base = tmp();
  const a = { ...spanishAgency(path.join(base, "brain")), language: "en", name: "Lex Partners", entity: { plural: "Cases", singular: "Case" }, git: false };
  const brain = scaffoldBrain(a, base);
  assert.ok(exists(path.join(brain, "cases/Cases.md")));
  assert.ok(exists(path.join(brain, "cases/example/Example.md")));
  assert.ok(exists(path.join(brain, "Team.md")));
  assert.ok(exists(path.join(brain, "services/Services.md")));
  assert.ok(!exists(path.join(brain, ".git")));
  const cfg = JSON.parse(read(path.join(brain, "brain.config.json")));
  assert.equal(cfg.labels.entitiesDir, "cases");
  assert.equal(cfg.labels.people, "Team");
});

test("init refuses to overwrite an existing brain", () => {
  const base = tmp();
  const a = spanishAgency(path.join(base, "brain"));
  scaffoldBrain(a, base);
  const before = read(path.join(a.dir, "Equipo.md"));
  const r = run(SCAFFOLD, ["init", "--answers", path.join(base, "answers.json")]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /already has a brain/);
  assert.equal(read(path.join(a.dir, "Equipo.md")), before);
});

test("entity adds a node from the template and links it in the index", () => {
  const base = tmp();
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  const r = run(SCAFFOLD, ["entity", "--brain", brain, "--name", "Clínica Norte", "--local-path", "~/code/clinica"]);
  assert.equal(r.status, 0, r.stderr);
  const main = read(path.join(brain, "proyectos/clinicanorte/Clínica Norte.md"));
  assert.match(main, /Parent: \[\[Proyectos\]\]/);
  assert.match(main, /Local path: ~\/code\/clinica/);
  assert.match(read(path.join(brain, "proyectos/Proyectos.md")), /- \[\[Clínica Norte\]\]\n- \[\[Ejemplo\]\] \(template\)/);
  assert.equal(r.stdout.trim(), path.join(brain, "proyectos/clinicanorte"));
  const again = run(SCAFFOLD, ["entity", "--brain", brain, "--name", "Clínica Norte"]);
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /already exists/);
});

test("init rejects invalid answers with a clear message", () => {
  const base = tmp();
  const file = writeJson(path.join(base, "a.json"), { name: "", dir: path.join(base, "b") });
  const r = run(SCAFFOLD, ["init", "--answers", file]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /name is required/);
  assert.ok(!exists(path.join(base, "b")));
});
