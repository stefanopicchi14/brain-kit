#!/usr/bin/env node
// Adds an entity (project, client, case...) to this brain from the template.
// Usage: bin/new-entity.mjs "<Name>" [--local-path <path>]
import { parseArgs } from "node:util";
import { brainDirFrom, loadConfig } from "./lib/config.mjs";
import { addEntity } from "./lib/nodes.mjs";

const { positionals, values } = parseArgs({ allowPositionals: true, options: { "local-path": { type: "string" } } });
if (!positionals[0]) {
  console.error('Usage: bin/new-entity.mjs "<Name>" [--local-path <path>]');
  process.exit(2);
}
try {
  console.log(addEntity(loadConfig(brainDirFrom(import.meta.dirname)), positionals[0], values["local-path"] || ""));
} catch (e) {
  console.error(`new-entity: ${e.message}`);
  process.exit(1);
}
