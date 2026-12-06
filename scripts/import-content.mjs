#!/usr/bin/env node
/**
 * Builds the Sanity NDJSON import from local files only. Run by the owner, once:
 *
 *   node scripts/import-content.mjs --export <extracted export folder> --assets <portfolio-assets folder> --out sanity-import/content.ndjson
 *
 * Sources, in the order they are applied:
 *   1. The Sanity export (data.ndjson and its images/ and files/), extracted with `tar -xzf`.
 *   2. scripts/import-data/content-updates.json, the resume edits made after the export.
 *   3. scripts/import-data/seed-documents.json, the documents the export lacks.
 *   4. The images in --assets, attached to documents by scripts/import-data/asset-map.json.
 *
 * It makes no network request, reads no key, and writes only --out, and only when every input is
 * consistent. The result is imported with `npx sanity dataset import`, which uploads each image.
 */
import { createHash } from "node:crypto";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** A field kind. Every one maps to a field helper in src/sanity/schemaTypes/fields.ts. */
const k = (kind, extra = {}) => ({ kind, ...extra });
const text = (extra) => k("string", extra);
const required = (field) => ({ ...field, required: true });
const select = (...options) => k("select", { options });
const objects = (type, fields) => k("objects", { type, fields });
const image = k("image");
const stringList = k("stringList");
const organization = k("reference", { to: "organization" });

/**
 * Every document type and every field in it, as src/sanity/schemaTypes defines them. An input
 * field this table lacks stops the run. A type with `sorted: false` has no sortOrder field.
 */
const SCHEMA = {
  profile: {
    sorted: false,
    fields: {
      name: required(text()),
      initials: text(),
      role: required(text()),
      summary: text(),
      location: text(),
      locationLink: k("url"),
      avatar: image,
      logo: image,
      cv: k("file"),
      social: objects("socialLink", {
        name: required(text()),
        url: required(k("url")),
        icon: required(select("github", "linkedin", "instagram", "threads", "discord", "email", "file", "globe")),
        inNavbar: k("boolean"),
      }),
    },
  },
  organization: { fields: { name: required(text()), website: k("url"), logo: image } },
  role: {
    fields: {
      kind: required(select("work", "leadership")),
      organization: required(organization),
      title: required(text()),
      location: text(),
      start: required(text()),
      end: text(),
      badges: stringList,
      description: stringList,
    },
  },
  education: {
    fields: {
      organization: required(organization),
      degree: required(text()),
      start: required(text()),
      end: text(),
      description: stringList,
    },
  },
  achievement: {
    fields: {
      title: required(text()),
      issuer: text(),
      dates: text(),
      location: text(),
      description: text(),
      image,
      links: objects("achievementLink", { title: required(text()), href: required(k("url")) }),
    },
  },
  certificate: {
    fields: {
      title: required(text()),
      issuer: required(text()),
      kind: required(select("professional", "learning")),
      categories: stringList,
      fileUrl: k("file"),
      externalUrl: k("url"),
    },
  },
  project: {
    fields: {
      title: required(text()),
      slug: required(text()),
      status: text(),
      description: text(),
      technologies: stringList,
      image,
      video: k("url"),
      gallery: k("imageList"),
      readmeRepo: text(),
      links: objects("projectLink", {
        label: required(text()),
        icon: required(select("github", "globe")),
        href: required(k("url")),
      }),
    },
  },
  skillGroup: { fields: { title: required(text()), items: required(stringList) } },
  service: { fields: { title: required(text()), description: required(text()) } },
  moment: { fields: { image: required(image), alt: required(text()), caption: text() } },
  quote: { fields: { text: required(text()), author: required(text()), role: text(), image } },
  hirePlatform: {
    fields: {
      name: required(text()),
      url: required(k("url")),
      icon: select("linkedin", "upwork", "freelancer", "indeed"),
      logo: image,
    },
  },
  pageMeta: {
    fields: {
      site: required(select("portfolio", "consulting")),
      route: required(text()),
      title: required(text()),
      description: text(),
      heading: text(),
      subtitle: text(),
    },
  },
  clientProject: {
    fields: {
      client: required(text()),
      sector: text(),
      year: text(),
      summary: text(),
      services: stringList,
      outcome: text(),
      image,
    },
  },
  counter: { fields: { label: required(text()), value: required(k("number")), suffix: text() } },
  pricingTier: {
    fields: {
      name: required(text()),
      price: required(text()),
      cycle: text(),
      description: text(),
      features: stringList,
      recommended: k("boolean"),
    },
  },
  consultingService: {
    fields: {
      title: required(text()),
      body: required(text()),
      icon: required(select("code", "zap", "brain", "chart", "database", "cloud")),
    },
  },
  principle: { fields: { title: required(text()), body: required(text()) } },
  processStep: { fields: { step: required(text()), title: required(text()), body: required(text()) } },
  post: {
    sorted: false,
    fields: {
      title: required(text()),
      slug: required(k("slug")),
      summary: text(),
      coverImage: image,
      tags: stringList,
      publishedAt: k("datetime"),
      body: text(),
    },
  },
};

const PROFILE_ID = "profile";
const SYSTEM_FIELDS = ["_id", "_type", "_rev", "_createdAt", "_updatedAt"];
const DEFAULT_SORT_ORDER = 100;
/** The run-on joins the owner decided to space. The run stops if the rule finds any other number. */
const EXPECTED_GLUED_SPANS = 9;

class InputError extends Error {}
const refuse = (message) => {
  throw new InputError(message);
};

function parseArguments(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!["--export", "--assets", "--out"].includes(flag) || !value || value.startsWith("--")) {
      refuse(`Unexpected argument: ${flag ?? ""}`);
    }
    options[flag.slice(2)] = resolve(value);
  }
  for (const name of ["export", "assets", "out"]) {
    if (!options[name]) {
      refuse(`--${name} is required. Usage: node scripts/import-content.mjs --export <folder> --assets <folder> --out <file>`);
    }
  }
  if (!existsSync(join(options.export, "assets.json"))) {
    refuse(`${options.export} holds no assets.json, so it is not a complete Sanity export.`);
  }
  if (!existsSync(join(options.export, "data.ndjson"))) {
    refuse(`${options.export} holds no data.ndjson. Extract the backup first: tar -xzf reset-organization.tar.gz`);
  }
  if ((options.out + sep).startsWith(options.export + sep) || (options.out + sep).startsWith(options.assets + sep)) {
    refuse("--out must be outside --export and --assets, so no input is touched.");
  }
  return options;
}

const dataFile = async (name) => {
  const path = fileURLToPath(new URL(`./import-data/${name}`, import.meta.url));
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    return refuse(`${path} cannot be read: ${error.message}`);
  }
};

const sha1 = async (path) => createHash("sha1").update(await readFile(path)).digest("hex");
const hash = (value) => createHash("sha1").update(value).digest("hex");
/** A key that is the same on every run, so importing twice never renumbers an array. */
const keyFor = (...parts) => hash(parts.join("/")).slice(0, 12);

const isEmpty = (value) =>
  value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** JSON with sorted keys, so two copies of one value compare equal whatever their key order. */
const canonical = (value) =>
  JSON.stringify(value, (_, inner) =>
    isObject(inner) ? Object.fromEntries(Object.keys(inner).sort().map((name) => [name, inner[name]])) : inner,
  );

const BLOCK_PREFIX = { normal: "", h2: "## ", h3: "### ", blockquote: "> " };
const MARKDOWN_SPECIALS = /[*_`#[\]<>|~\\]/;
const normalised = (value) => value.normalize("NFC").replace(/\s+/g, " ").trim();

function checkBlock(block, where) {
  const style = block.style ?? "normal";
  const marks = (block.children ?? []).flatMap((child) => child.marks ?? []);
  if (block._type !== "block") refuse(`${where}: a body item of type ${block._type} has no Markdown form.`);
  if (!(style in BLOCK_PREFIX)) refuse(`${where}: the style ${style} has no Markdown form.`);
  if (block.listItem !== undefined && (block.listItem !== "bullet" || block.level !== 1)) {
    refuse(`${where}: only level 1 bullet lists convert, found ${block.listItem} level ${block.level}.`);
  }
  if ((block.markDefs ?? []).length > 0) refuse(`${where}: annotations such as links have no Markdown form here.`);
  if (marks.some((mark) => mark !== "strong")) refuse(`${where}: only the strong mark converts, found ${marks.join(", ")}.`);
  if (!Array.isArray(block.children) || block.children.length === 0) refuse(`${where}: a block has no children.`);
  for (const child of block.children) {
    if (child._type !== "span" || typeof child.text !== "string") refuse(`${where}: a child that is not a text span.`);
    if (/[\r\n\t]/.test(child.text) || MARKDOWN_SPECIALS.test(child.text)) {
      refuse(`${where}: a span holds a character that would need escaping, so none is guessed: ${JSON.stringify(child.text)}`);
    }
  }
}

const signature = (block) =>
  JSON.stringify([
    block._type,
    block.style ?? "normal",
    block.listItem ?? null,
    block.level ?? null,
    normalised(block.children.map((child) => child.text).join("")),
  ]);
const strictSignature = (block) =>
  JSON.stringify([signature(block), block.children.map((child) => [...(child.marks ?? [])].sort())]);

/** Keeps the shortest leading run of blocks that, repeated, rebuilds the whole body. */
function cutToPeriod(blocks, where) {
  const signatures = blocks.map(signature);
  let period = blocks.length;
  for (let size = 1; size < blocks.length; size += 1) {
    if (blocks.length % size === 0 && signatures.every((entry, index) => entry === signatures[index % size])) {
      period = size;
      break;
    }
  }
  const strict = blocks.map(strictSignature);
  if (strict.some((entry, index) => entry !== strict[index % period])) {
    refuse(`${where}: a repeated copy differs from the first in its marks, so no copy was dropped.`);
  }
  if (new Set(signatures.slice(0, period)).size !== period) {
    refuse(`${where}: the kept copy holds two identical blocks, a repeat the period rule cannot see.`);
  }
  return { kept: blocks.slice(0, period), removed: blocks.length - period };
}

/** The line for one block, and the run-on joins in it: a span ending without a space, then a capital. */
function renderBlock(block, where) {
  const glued = [];
  let line = "";
  block.children.forEach((span, index) => {
    const next = block.children[index + 1];
    if (span.marks?.includes("strong")) {
      if (span.text === "" || span.text !== span.text.trim()) refuse(`${where}: a strong span with edge whitespace.`);
      if (next?.marks?.includes("strong")) refuse(`${where}: two strong spans in a row.`);
      line += `**${span.text}**`;
    } else {
      line += span.text;
    }
    if (next && /\S$/.test(span.text) && /^[A-Z]/.test(next.text)) {
      glued.push(`"...${span.text.split(" ").slice(-3).join(" ")}" + "${next.text.split(" ").slice(0, 3).join(" ")}..."`);
      line += " ";
    }
  });
  if (line !== line.trim() || line === "") refuse(`${where}: a block that is empty or has edge whitespace.`);
  if (/^(\d+[.)]|[-+*>#])(\s|$)/.test(line)) refuse(`${where}: a line that would start a Markdown list or heading by itself.`);
  const prefix = block.listItem ? "- " : BLOCK_PREFIX[block.style ?? "normal"];
  return { line: prefix + line, glued };
}

function toMarkdown(body, where, report) {
  if (!Array.isArray(body)) refuse(`${where}: the body is not Portable Text.`);
  body.forEach((block, index) => checkBlock(block, `${where} block ${index}`));
  const { kept, removed } = cutToPeriod(body, where);
  let markdown = "";
  kept.forEach((block, index) => {
    const { line, glued } = renderBlock(block, `${where} block ${index}`);
    for (const join of glued) report.spaces.push(`${where} block ${index}: ${join}`);
    const listAfterList = block.listItem && kept[index - 1]?.listItem;
    markdown += (index === 0 ? "" : listAfterList ? "\n" : "\n\n") + line;
  });
  report.posts.push({ where, before: body.length, kept: kept.length, removed });
  return markdown;
}

function createConverter({ exportDir, report }) {
  const exportRoot = realpathSync(exportDir) + sep;
  const exportAsset = (kind, value, where) => {
    const match = /^(image|file)@file:\/\/\.\/((?:images|files)\/[^/\\]+)$/.exec(value._sanityAsset ?? "");
    if (!match || match[1] !== kind) {
      return refuse(`${where}: the asset ${JSON.stringify(value._sanityAsset)} is not a file of the export's images/ or files/ folder.`);
    }
    const path = join(exportDir, match[2]);
    const status = lstatSync(path, { throwIfNoEntry: false });
    if (!status) refuse(`${where}: ${match[2]} is missing from the export.`);
    if (!status.isFile()) refuse(`${where}: ${match[2]} is a link or a folder, not a regular file, so it was refused.`);
    if (!realpathSync(path).startsWith(exportRoot)) {
      refuse(`${where}: ${match[2]} resolves to a place outside the export folder, so it was refused.`);
    }
    report.attached.push({ where, source: `export ${match[2]}` });
    return { ...value, _sanityAsset: `${kind}@${pathToFileURL(path).href}` };
  };

  function convert(definition, value, where) {
    const wrong = (expected) => refuse(`${where}: expected ${expected}, found ${JSON.stringify(value)}.`);
    switch (definition.kind) {
      case "string":
        return typeof value === "string" ? value : wrong("a string");
      case "url":
        return typeof value === "string" && /^(https?:|mailto:|tel:)/i.test(value) ? value : wrong("an http, https, mailto or tel address");
      case "number":
        return Number.isFinite(value) ? value : wrong("a number");
      case "boolean":
        return typeof value === "boolean" ? value : wrong("true or false");
      case "datetime":
        return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : wrong("a date and time");
      case "select":
        return definition.options.includes(value) ? value : wrong(`one of ${definition.options.join(", ")}`);
      case "slug":
        return isObject(value) && value._type === "slug" && typeof value.current === "string" && value.current
          ? { _type: "slug", current: value.current }
          : wrong("a slug object");
      case "stringList":
        return Array.isArray(value) && value.every((item) => typeof item === "string" && item) ? value : wrong("a list of strings");
      case "image":
      case "file":
        return isObject(value) ? exportAsset(definition.kind, value, where) : wrong("an asset");
      case "imageList":
        return Array.isArray(value)
          ? value.map((item, index) => ({ _key: keyFor(where, index), ...exportAsset("image", item, `${where}[${index}]`) }))
          : wrong("a list of images");
      case "reference":
        return isObject(value) && typeof value._ref === "string" ? { _type: "reference", _ref: value._ref } : wrong("a reference");
      case "objects":
        if (!Array.isArray(value)) return wrong("a list of objects");
        return value.map((item, index) => {
          const itemWhere = `${where}[${index}]`;
          if (!isObject(item)) refuse(`${itemWhere}: expected an object.`);
          if (item._type !== undefined && item._type !== definition.type) refuse(`${itemWhere}: the type ${item._type} is not ${definition.type}.`);
          const { _key, _type, ...rest } = item;
          return { _type: definition.type, _key: _key ?? keyFor(itemWhere), ...convertFields(definition.fields, rest, itemWhere) };
        });
      default:
        return refuse(`${where}: the schema table has no kind ${definition.kind}.`);
    }
  }

  function convertFields(schemaFields, data, where) {
    const result = {};
    for (const [name, value] of Object.entries(data)) {
      if (!(name in schemaFields)) refuse(`${where}.${name}: the schema has no such field.`);
      if (isEmpty(value)) continue;
      result[name] = convert(schemaFields[name], value, `${where}.${name}`);
    }
    return result;
  }

  return { convertFields };
}

const fieldsOf = (type) => {
  const schema = SCHEMA[type] ?? refuse(`The type ${type} is not in the schema.`);
  return schema.sorted === false ? schema.fields : { ...schema.fields, sortOrder: k("number") };
};

/** Reads data.ndjson, drops the drafts that only repeat a published document, and checks ids. */
async function readExport(exportDir, report) {
  const lines = (await readFile(join(exportDir, "data.ndjson"), "utf8")).split("\n").filter((line) => line.trim());
  const raw = lines.map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      return refuse(`data.ndjson line ${index + 1} is not JSON.`);
    }
  });
  const published = new Map();
  for (const document of raw.filter((entry) => !entry._id.startsWith("drafts."))) {
    if (published.has(document._id)) refuse(`The export holds ${document._id} twice.`);
    published.set(document._id, document);
  }
  const content = ({ _id, _rev, _updatedAt, _createdAt, ...rest }) => canonical(rest);
  for (const draft of raw.filter((entry) => entry._id.startsWith("drafts."))) {
    const id = draft._id.slice("drafts.".length);
    const twin = published.get(id);
    if (!twin) refuse(`The draft ${draft._id} has no published version, so dropping it would lose content.`);
    if (content(draft) !== content(twin)) refuse(`The draft ${draft._id} differs from its published version, so it was not dropped.`);
    report.drafts.push(draft._id);
  }
  return [...published.values()];
}

function convertExport(rawDocuments, converter, report) {
  return rawDocuments.map((raw) => {
    const type = raw._type;
    const schema = SCHEMA[type] ?? refuse(`${raw._id}: the type ${type} is not in the schema.`);
    const _id = type === "profile" ? PROFILE_ID : raw._id;
    const where = `${type} ${_id}`;
    const { _type, _id: _ignored, _rev, _updatedAt, _createdAt, order, ...data } = raw;
    if (order !== undefined) {
      if (schema.sorted === false) refuse(`${where}: has an order, but the type has no sortOrder.`);
      data.sortOrder = order;
    }
    if (type === "project" && isObject(data.slug)) {
      data.slug = data.slug.current;
    }
    if (type === "post") data.body = toMarkdown(data.body, where, report);
    return { _id, _type: type, exportCreatedAt: _createdAt, ...converter.convertFields(fieldsOf(type), data, where) };
  });
}

function applyUpdates(documents, changes, converter, report) {
  for (const change of changes) {
    const where = `content update ${change.documentId}`;
    const existing = documents.find((document) => document._id === change.documentId);
    if (change.op === "create") {
      if (existing) refuse(`${where}: the document already exists.`);
      documents.push({
        _id: change.documentId,
        _type: change.type,
        ...converter.convertFields(fieldsOf(change.type), change.fields, where),
      });
    } else if (change.op === "set") {
      if (!existing || existing._type !== change.type) refuse(`${where}: no ${change.type} document has this id.`);
      Object.assign(existing, converter.convertFields(fieldsOf(change.type), change.fields, where));
    } else {
      refuse(`${where}: the operation ${change.op} is unknown.`);
    }
    report.updates.push(`${change.op} ${change.type} ${change.documentId}`);
  }
}

function addSeeds(documents, seeds, exportTypes, converter, report) {
  for (const seed of seeds) {
    const { _id, _type, ...data } = seed;
    if (exportTypes.has(_type)) refuse(`seed ${_id}: the export already holds ${_type} documents, so seeding would duplicate them.`);
    if (documents.some((document) => document._id === _id)) refuse(`seed ${_id}: the id is already taken.`);
    documents.push({ _id, _type, ...converter.convertFields(fieldsOf(_type), data, `seed ${_id}`) });
  }
  report.seeded = seeds.length;
}

/** A later project with a taken slug gets `-2`, as the owner decided. Anything still taken stops the run. */
function resolveSlugs(documents, report) {
  const projects = documents.filter((document) => document._type === "project");
  projects.sort((a, b) => (a.sortOrder ?? DEFAULT_SORT_ORDER) - (b.sortOrder ?? DEFAULT_SORT_ORDER));
  const taken = new Set();
  for (const project of projects) {
    const original = project.slug;
    if (taken.has(project.slug)) project.slug = `${original}-2`;
    if (taken.has(project.slug)) refuse(`project ${project._id}: the slug ${project.slug} is still taken.`);
    if (project.slug !== original) report.slugRenames.push(`${project._id}: ${original} -> ${project.slug}`);
    taken.add(project.slug);
  }
}

async function attachAssets({ map, documents, assetsDir, exportAssets, report }) {
  const names = new Set(
    (await readdir(assetsDir, { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name),
  );
  const exportHashes = new Set(Object.keys(exportAssets).map((id) => /^(?:image|file)-([0-9a-f]{40})/.exec(id)?.[1]));
  const uploaded = new Map();
  const mapped = new Set();

  for (const entry of map) {
    const where = `asset-map ${entry.file}`;
    if (mapped.has(entry.file)) refuse(`${where}: listed twice, so it could be uploaded twice.`);
    mapped.add(entry.file);
    if (!names.has(entry.file)) refuse(`${where}: the file is not in ${assetsDir}.`);
    const path = join(assetsDir, entry.file);

    if (entry.documentId === null) {
      if (!entry.leftOut) refuse(`${where}: no document and no reason to leave it out.`);
      report.leftOut.push(`${entry.file}: ${entry.leftOut}`);
      continue;
    }
    const document = documents.find((candidate) => candidate._id === entry.documentId);
    if (!document) refuse(`${where}: no document has the id ${entry.documentId}.`);
    if (document._type !== entry.type) refuse(`${where}: ${entry.documentId} is a ${document._type}, not a ${entry.type}.`);
    const definition = SCHEMA[entry.type].fields[entry.field];
    if (!definition || !["image", "file"].includes(definition.kind)) {
      refuse(`${where}: ${entry.type} has no image or file field named ${entry.field}.`);
    }
    const label = `${entry.type} ${entry.documentId}.${entry.field}`;
    const digest = await sha1(path);

    if (entry.upload) {
      if (document[entry.field] !== undefined) refuse(`${where}: ${label} is already filled.`);
      if (exportHashes.has(digest)) refuse(`${where}: the export already holds this exact picture, so it would be uploaded twice.`);
      if (uploaded.has(digest)) refuse(`${where}: the same picture as ${uploaded.get(digest)}, so it would be uploaded twice.`);
      uploaded.set(digest, entry.file);
      document[entry.field] = { _type: definition.kind, _sanityAsset: `${definition.kind}@${pathToFileURL(path).href}` };
      report.attached.push({ where: label, source: `local ${entry.file}` });
    } else {
      const current = document[entry.field]?._sanityAsset ?? "";
      if (!current.endsWith(`/${entry.exportFile}`)) refuse(`${where}: ${label} does not hold the export's ${entry.exportFile}.`);
      if (!entry.exportFile.startsWith(`images/${digest}-`) && !entry.exportFile.startsWith(`files/${digest}-`)) {
        refuse(`${where}: the file is not byte-identical to the export's ${entry.exportFile}, so it is not a duplicate.`);
      }
      report.leftOut.push(`${entry.file}: already in the export as ${entry.exportFile}, kept on ${label}`);
    }
  }
  const unmapped = [...names].filter((name) => !mapped.has(name)).sort();
  if (unmapped.length > 0) refuse(`${unmapped.join(", ")} is in ${assetsDir} but not in asset-map.json. Map it or move it out.`);
}

function checkFields(definitions, item, where, documents) {
  for (const [name, definition] of Object.entries(definitions)) {
    const value = item[name];
    if (definition.required && isEmpty(value)) refuse(`${where}.${name}: a required field is empty.`);
    if (definition.kind === "reference" && value) {
      const target = documents.find((candidate) => candidate._id === value._ref);
      if (target?._type !== definition.to) refuse(`${where}.${name}: no ${definition.to} has the id ${value._ref}.`);
    }
    if (definition.kind === "objects") {
      (value ?? []).forEach((entry, index) => checkFields(definition.fields, entry, `${where}.${name}[${index}]`, documents));
    }
  }
}

function checkDocuments(documents) {
  const ids = new Set();
  for (const document of documents) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(document._id) || document._id.startsWith("drafts.")) {
      refuse(`${document._id}: not a valid public document id.`);
    }
    if (ids.has(document._id)) refuse(`${document._id}: the id is used twice.`);
    ids.add(document._id);
  }
  for (const document of documents) checkFields(SCHEMA[document._type].fields, document, document._id, documents);
}

/**
 * Orders by type, then sortOrder, then input order, and gives each document a creation time one
 * second after the last. The site breaks a sortOrder tie by creation time, so a tie keeps its order,
 * and the times are the same on every run.
 */
function orderDocuments(documents) {
  const typeOrder = Object.keys(SCHEMA);
  const indexed = documents.map((document, index) => ({ document, index }));
  indexed.sort(
    (a, b) =>
      typeOrder.indexOf(a.document._type) - typeOrder.indexOf(b.document._type) ||
      (a.document.sortOrder ?? DEFAULT_SORT_ORDER) - (b.document.sortOrder ?? DEFAULT_SORT_ORDER) ||
      a.index - b.index,
  );
  const origin = Math.min(...documents.map((document) => Date.parse(document.exportCreatedAt ?? "")).filter(Number.isFinite));
  return indexed.map(({ document: { exportCreatedAt, ...rest } }, position) => ({
    _id: rest._id,
    _type: rest._type,
    _createdAt: new Date(origin + position * 1000).toISOString().replace(".000Z", "Z"),
    ...rest,
  }));
}

function printSummary(documents, report) {
  const counts = {};
  for (const document of documents) counts[document._type] = (counts[document._type] ?? 0) + 1;
  const lines = ["", "Documents per type", ...Object.entries(counts).map(([type, count]) => `  ${type.padEnd(18)} ${count}`)];
  const section = (title, entries) => lines.push("", title, ...(entries.length ? entries.map((entry) => `  ${entry}`) : ["  none"]));
  section("Resume edits applied", report.updates);
  lines.push("", `Seed documents added: ${report.seeded}`);
  section(
    `Images and files attached: ${report.attached.length} (${report.attached.filter(({ source }) => source.startsWith("local")).length} uploaded from --assets, the rest already in the export)`,
    report.attached.map(({ where, source }) => `${where}  <-  ${source}`),
  );
  section("Files left out", report.leftOut);
  section(
    "Duplicated blocks removed per post",
    report.posts.map(({ where, before, kept, removed }) => `${where}: ${before} blocks, kept ${kept}, removed ${removed}`),
  );
  section(`Spaces inserted at run-on joins: ${report.spaces.length}`, report.spaces);
  section("Project slugs changed", report.slugRenames);
  section("Drafts dropped, each identical to its published version", report.drafts);
  console.log(lines.join("\n"));
}

async function main() {
  const { export: exportDir, assets: assetsDir, out } = parseArguments(process.argv.slice(2));
  const report = {
    attached: [], leftOut: [], posts: [], spaces: [], drafts: [], updates: [], slugRenames: [], seeded: 0,
  };
  const [map, updates, seeds, exportAssets] = await Promise.all([
    dataFile("asset-map.json"),
    dataFile("content-updates.json"),
    dataFile("seed-documents.json"),
    readFile(join(exportDir, "assets.json"), "utf8").then(JSON.parse),
  ]);
  const converter = createConverter({ exportDir, report });

  const rawDocuments = await readExport(exportDir, report);
  const documents = convertExport(rawDocuments, converter, report);
  const exportTypes = new Set(documents.map((document) => document._type));
  applyUpdates(documents, updates.changes, converter, report);
  addSeeds(documents, seeds, exportTypes, converter, report);
  if (report.spaces.length !== EXPECTED_GLUED_SPANS) {
    refuse(`The run-on rule matched ${report.spaces.length} joins, not the ${EXPECTED_GLUED_SPANS} the owner approved:\n${report.spaces.join("\n")}`);
  }
  resolveSlugs(documents, report);
  await attachAssets({ map, documents, assetsDir, exportAssets, report });
  checkDocuments(documents);

  const ordered = orderDocuments(documents);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, `${ordered.map((document) => JSON.stringify(document)).join("\n")}\n`);
  printSummary(ordered, report);
  console.log(`\nWrote ${ordered.length} documents to ${out}`);
}

main().catch((error) => {
  console.error(error instanceof InputError ? `Nothing was written. ${error.message}` : error);
  process.exit(1);
});
