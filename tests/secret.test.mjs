import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { scaffoldBrain, scratch, spanishAgency } from "./helpers.mjs";

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function setup() {
  const base = scratch();
  dirs.push(base);
  const brain = scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
  fs.writeFileSync(path.join(base, ".env"), 'OTHER=1\nexport API_KEY="abc123"\n');
  const secret = (...args) => spawnSync(path.join(brain, "bin/secret"), args, { encoding: "utf8", env: { ...process.env, MY_TOKEN: "tok" } });
  return { base, secret };
}

test("resolve reads file: and env: refs", () => {
  const { base, secret } = setup();
  const r = secret("resolve", `file:${path.join(base, ".env")}#API_KEY`);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, "abc123\n");
  assert.equal(secret("resolve", "env:MY_TOKEN").stdout, "tok\n");
});

test("resolve rejects unknown refs and missing values without printing secrets", () => {
  const { base, secret } = setup();
  const unknown = secret("resolve", "vault:x");
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /unknown ref: vault:x/);
  assert.match(secret("resolve", "env:NOPE_NOT_SET").stderr, /env var NOPE_NOT_SET is not set/);
  assert.match(secret("resolve", `file:${path.join(base, ".env")}`).stderr, /file ref needs #VAR/);
  const missing = secret("resolve", `file:${path.join(base, ".env")}#NOT_THERE`);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /NOT_THERE not found/);
});

test("backend none refuses store operations with guidance", () => {
  const { secret } = setup();
  const r = secret("get", "x/y");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no secret store configured/);
  assert.equal(r.stdout, "");
});
