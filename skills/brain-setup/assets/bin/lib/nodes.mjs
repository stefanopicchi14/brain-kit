// Node builders shared by the scaffold and bin/new-entity.mjs.
import fs from "node:fs";
import path from "node:path";
import { slugify } from "./config.mjs";

export const list = (items) => items.map((i) => `- [[${i}]]`).join("\n");

export function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content.replace(/\n{3,}/g, "\n\n").replace(/\n*$/, "\n"));
}

function resourceNode(cfg, entityName, entitySlug, resource) {
  const ref = resource.toLowerCase() === "github"
    ? "Account: `gh:<account>`"
    : `## Secrets\n| Name | Ref |\n|------|-----|\n| token | \`${cfg.secrets.refPrefix}:${entitySlug}/${slugify(resource)}/token\` |`;
  return `# ${entityName} - ${resource}\n\nParent: [[${entityName}]]\nService: [[${resource}]]\n\nAccount / org:\nURL:\n\n${ref}\n`;
}

/** Files of one entity folder: main node plus one node per configured resource. */
export function entityFiles(cfg, name, slug, localPath = "") {
  const field = (f) => `${f}: ${f === "Local path" ? localPath : f === "Status" ? "active" : ""}`;
  const accounts = cfg.resources.length ? `## Accounts\n${list(cfg.resources.map((r) => `${name} - ${r}`))}\n` : "";
  const files = { [`${name}.md`]: `# ${name}\n\nParent: [[${cfg.labels.entities}]]\n\n${cfg.entityFields.map(field).join("\n")}\n\n${accounts}\n## Pending\n- [ ] \n` };
  for (const r of cfg.resources) files[`${name} - ${r}.md`] = resourceNode(cfg, name, slug, r);
  return files;
}

/** Creates <entitiesDir>/<slug>/ and links it in the index, above the template. Returns the folder. */
export function addEntity(cfg, name, localPath = "") {
  const slug = slugify(name);
  if (!slug) throw new Error(`cannot build a folder name from "${name}"`);
  const dir = path.join(cfg.dir, cfg.labels.entitiesDir, slug);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  for (const [f, c] of Object.entries(entityFiles(cfg, name, slug, localPath))) write(path.join(dir, f), c);
  const index = path.join(cfg.dir, cfg.labels.entitiesDir, `${cfg.labels.entities}.md`);
  const text = fs.existsSync(index) ? fs.readFileSync(index, "utf8") : `# ${cfg.labels.entities}\n\nParent: [[${cfg.name}]]\n`;
  const tpl = `- [[${cfg.labels.template}]] (template)`;
  fs.writeFileSync(index, text.includes(tpl) ? text.replace(tpl, `- [[${name}]]\n${tpl}`) : `${text.replace(/\n*$/, "\n")}- [[${name}]]\n`);
  return dir;
}
