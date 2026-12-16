// Shared brain configuration: brain.config.json at the brain root.
// Every script reads folder and node names from here, so one brain can be in
// Spanish ("proyectos", "Equipo") and another in English ("cases", "Team").
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const CONFIG_FILE = "brain.config.json";

const LABELS = {
  en: {
    entities: "Projects", entity: "Project", people: "Team", guidelines: "Guidelines",
    services: "Services", template: "Example", calls: "Calls", call: "Call",
    callTasks: "Call tasks", unassigned: "Unassigned", contacts: "Contacts",
    inbox: "Unassigned tasks", teamTag: "team",
  },
  es: {
    entities: "Proyectos", entity: "Proyecto", people: "Equipo", guidelines: "Directrices",
    services: "Servicios", template: "Ejemplo", calls: "Llamadas", call: "Llamada",
    callTasks: "Tareas de llamadas", unassigned: "Sin asignar", contacts: "Contactos",
    inbox: "Tareas sin asignar", teamTag: "equipo",
  },
};

/** Folder-safe slug: lowercase ASCII letters and digits only ("Clínica Roca" -> "clinicaroca"). */
export function slugify(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Comparison key for people names: no accents, lowercase, single spaces. */
export const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const expandHome = (p) => (p.startsWith("~/") || p === "~" ? path.join(os.homedir(), p.slice(1)) : p);

/** Default labels for a language, with entity names overridden by the user's own vocabulary. */
export function buildLabels(language = "en", entity = {}, overrides = {}) {
  const base = { ...(LABELS[language] || LABELS.en) };
  if (entity.plural) base.entities = entity.plural;
  if (entity.singular) base.entity = entity.singular;
  const labels = { ...base, ...overrides };
  labels.entitiesDir ||= slugify(labels.entities);
  labels.servicesDir ||= slugify(labels.services);
  labels.templateSlug ||= slugify(labels.template);
  labels.callsDir ||= slugify(labels.calls);
  return labels;
}

export function loadConfig(brainDir) {
  const file = path.join(brainDir, CONFIG_FILE);
  if (!fs.existsSync(file)) throw new Error(`no ${CONFIG_FILE} in ${brainDir}`);
  const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  cfg.dir = brainDir;
  cfg.labels = buildLabels(cfg.language, {}, cfg.labels);
  cfg.codeRoots = (cfg.codeRoots || []).map(expandHome);
  cfg.ownerAliases = [cfg.owner, ...(cfg.ownerAliases || [])].filter(Boolean).map(norm);
  cfg.integrations ||= {};
  return cfg;
}

/** Brain dir for scripts that live in <brain>/bin. BRAIN_DIR overrides it. */
export function brainDirFrom(metaDirname) {
  return process.env.BRAIN_DIR || path.resolve(metaDirname, "..");
}

/** Entity folders (slug -> main node name), skipping the template. */
export function entityNames(cfg) {
  const root = path.join(cfg.dir, cfg.labels.entitiesDir);
  const names = {};
  if (!fs.existsSync(root)) return names;
  for (const slug of fs.readdirSync(root)) {
    const dir = path.join(root, slug);
    if (slug === cfg.labels.templateSlug || !fs.statSync(dir).isDirectory()) continue;
    const main = fs.readdirSync(dir).find((f) => f.endsWith(".md") && !f.includes(" - "));
    if (main) names[slug] = main.replace(/\.md$/, "");
  }
  return names;
}
