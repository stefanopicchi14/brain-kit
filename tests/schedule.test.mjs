import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { SCHEDULE, run, scaffoldBrain, scratch, spanishAgency } from "./helpers.mjs";

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function brain() {
  const base = scratch();
  dirs.push(base);
  return scaffoldBrain(spanishAgency(path.join(base, "brain")), base);
}

test("dry run prints a launchd plist that runs the sync with an absolute node", () => {
  const b = brain();
  const r = run(SCHEDULE, ["--brain", b, "--job", "fathom", "--every", "900", "--platform", "darwin", "--dry-run"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /<string>io\.brainkit\.acmestudio\.fathom<\/string>/);
  assert.match(r.stdout, new RegExp(`<string>${process.execPath}</string>`));
  assert.match(r.stdout, new RegExp(`<string>${path.join(b, "bin/fathom-sync.mjs")}</string>`));
  assert.match(r.stdout, /<key>StartInterval<\/key>\s*<integer>900<\/integer>/);
});

test("dry run prints a crontab line on linux", () => {
  const b = brain();
  const r = run(SCHEDULE, ["--brain", b, "--job", "fathom", "--every", "900", "--platform", "linux", "--dry-run"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`^\\*/15 \\* \\* \\* \\* "${process.execPath}" "${path.join(b, "bin/fathom-sync.mjs")}" .*# brain-kit:acmestudio:fathom$`, "m"));
});

test("unknown jobs are rejected", () => {
  const r = run(SCHEDULE, ["--brain", brain(), "--job", "nope", "--dry-run"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown job "nope"/);
});
