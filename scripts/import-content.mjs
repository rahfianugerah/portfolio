#!/usr/bin/env node
/**
 * Turns the old database's published content into a Sanity NDJSON import. Run by the owner,
 * once, while the old database still answers over PostgREST:
 *
 *   node scripts/import-content.mjs --rest https://db.rahfi.pro --assets ../portfolio-assets --out sanity-import/content.ndjson
 *
 * It only reads: two GET requests to `<rest>/rest/v1`, authenticated with the key in the shell
 * variable IMPORT_REST_KEY, and the files in --assets. A Supabase project URL works the same
 * way. It talks to no Sanity project and never prints the key. The result is imported with
 * `npx sanity dataset import`, which uploads each asset.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** One value that is copied as it is. */
const v = (...names) => Object.fromEntries(names.map((name) => [name, "value"]));

/**
 * Every document type and every field in it, in the kinds the Studio schema defines
 * (src/sanity/schemaTypes). A field the schema does not have is dropped and reported.
 * `objects` is an array of one named inline object; its `fields` use the same kinds.
 */
const SCHEMA = {
  profile: {
    sorted: false,
    fields: {
      ...v("name", "initials", "role", "summary", "location", "locationLink"),
      avatar: "image",
      logo: "image",
      cv: "file",
      social: { objects: "socialLink", fields: v("name", "url", "icon", "inNavbar") },
    },
  },
  organization: { fields: { ...v("name", "website"), logo: "image" } },
  role: {
    fields: { ...v("kind", "title", "location", "start", "end", "badges", "description"), organization: "reference" },
  },
  education: { fields: { ...v("degree", "start", "end", "description"), organization: "reference" } },
  achievement: {
    fields: {
      ...v("title", "issuer", "dates", "location", "description"),
      image: "image",
      links: { objects: "achievementLink", fields: v("title", "href") },
    },
  },
  certificate: { fields: { ...v("title", "issuer", "kind", "categories", "externalUrl"), fileUrl: "file" } },
  project: {
    fields: {
      ...v("title", "slug", "status", "description", "technologies", "video", "readmeRepo"),
      image: "image",
      gallery: "imageList",
      links: { objects: "projectLink", fields: v("label", "icon", "href") },
    },
  },
  skillGroup: { fields: v("title", "items") },
  service: { fields: v("title", "description") },
  moment: { fields: { ...v("alt", "caption"), image: "image" } },
  quote: { fields: { ...v("text", "author", "role"), image: "image" } },
  hirePlatform: { fields: v("name", "url", "icon") },
  pageMeta: { fields: v("site", "route", "title", "description", "heading", "subtitle") },
  clientProject: {
    fields: { ...v("client", "sector", "year", "summary", "services", "outcome"), image: "image" },
  },
  counter: { fields: v("label", "value", "suffix") },
  pricingTier: { fields: v("name", "price", "cycle", "description", "features", "recommended") },
  consultingService: { fields: v("title", "body", "icon") },
  principle: { fields: v("title", "body") },
  processStep: { fields: v("step", "title", "body") },
};

/** The profile is one document for the whole site, and the Studio opens it by this id. */
const PROFILE_ID = "profile";

function parseArguments(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!["--rest", "--assets", "--out"].includes(flag) || !value || value.startsWith("--")) {
      throw new Error(`Unexpected argument: ${flag ?? ""}`);
    }
    options[flag.slice(2)] = value;
  }
  for (const name of ["rest", "assets", "out"]) {
    if (!options[name]) throw new Error(`--${name} is required.`);
  }
  // The key travels in a header, so only a local address may be plain http.
  if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)([:/]|$))/.test(options.rest)) {
    throw new Error("--rest must be an https address, or http only for localhost or 127.0.0.1.");
  }
  const key = process.env.IMPORT_REST_KEY?.trim();
  if (!key) throw new Error("Set IMPORT_REST_KEY in your shell to the database's key before running this.");
  return { rest: options.rest.replace(/\/+$/, ""), key, assets: resolve(options.assets), out: resolve(options.out) };
}

const PRIVATE_FOLDER = "sanity-backup";

async function* walk(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name !== PRIVATE_FOLDER) yield* walk(join(folder, entry.name));
    } else {
      yield join(folder, entry.name);
    }
  }
}

/** Lowercase, URL-decoded, with spaces and underscores as hyphens, so two spellings of a name meet. */
function normalise(name) {
  let decoded = name;
  try {
    decoded = decodeURIComponent(name);
  } catch {
    // A stray percent sign is part of the name.
  }
  return decoded.toLowerCase().replace(/[ _]+/g, "-");
}

async function indexAssets(folder) {
  const byName = new Map();
  for await (const path of walk(folder)) {
    const key = normalise(basename(path));
    byName.set(key, [...(byName.get(key) ?? []), path]);
  }
  return byName;
}

/** One PostgREST read. The key goes in both headers, as the old backend sent it, and nowhere else. */
async function getRows(url, key) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

const hash = (text) => createHash("sha1").update(text).digest("hex");

/** A key that is the same on every run, so importing twice does not renumber an array. */
const keyFor = (...parts) => hash(parts.join("/")).slice(0, 12);

/** A post's _id: derived from its slug, valid for Sanity, and free of dots, which would make it private. */
function postId(slug) {
  const safe = slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  if (safe === slug && slug.length <= 100) return `post-${slug}`;
  return `post-${safe.slice(0, 100)}-${hash(slug).slice(0, 12)}`;
}

const isEmpty = (value) =>
  value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);

function createConverter(assetIndex, organizationIds) {
  const report = { assets: [], unusedFiles: new Set(), dropped: [], missingReferences: [] };
  const usedFiles = new Set();
  for (const paths of assetIndex.values()) for (const path of paths) report.unusedFiles.add(path);

  /** `image@file:///…` when exactly one local file has this name, otherwise `image@<original url>`. */
  function asset(kind, value, where) {
    if (typeof value !== "string" || !/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
      report.dropped.push(`${where}: ${JSON.stringify(value)} is not an address, so it was left out`);
      return null;
    }
    let name = "";
    try {
      name = normalise(basename(new URL(value).pathname));
    } catch {
      // The original address is kept below and the importer will say if it cannot read it.
    }
    const matches = assetIndex.get(name) ?? [];
    if (matches.length === 1) {
      usedFiles.add(matches[0]);
      report.unusedFiles.delete(matches[0]);
      report.assets.push({ where, source: "file", detail: matches[0] });
      return { _type: kind, _sanityAsset: `${kind}@${pathToFileURL(matches[0]).href}` };
    }
    report.assets.push({
      where,
      source: "url",
      detail: matches.length > 1 ? `${value} (${matches.length} local files share the name, so none was used)` : value,
    });
    return { _type: kind, _sanityAsset: `${kind}@${value}` };
  }

  function field(kind, value, where, key) {
    if (isEmpty(value)) return undefined;
    if (kind === "value") return value;
    if (kind === "image" || kind === "file") return asset(kind, value, where) ?? undefined;
    if (kind === "imageList") {
      const items = (Array.isArray(value) ? value : [value])
        .map((item, index) => asset("image", item, `${where}[${index}]`))
        .filter(Boolean)
        .map((item, index) => ({ ...item, _key: keyFor(key, where, index) }));
      return items.length ? items : undefined;
    }
    if (kind === "reference") {
      if (!organizationIds.has(value)) {
        report.missingReferences.push(`${where}: no organization has the id ${value}, so the reference was left out`);
        return undefined;
      }
      return { _type: "reference", _ref: value };
    }
    // An array of one named inline object.
    const items = (Array.isArray(value) ? value : [])
      .map((item, index) => ({
        _type: kind.objects,
        _key: keyFor(key, where, index),
        ...fields(kind.fields, item ?? {}, `${where}[${index}]`, key),
      }));
    return items.length ? items : undefined;
  }

  function fields(schema, data, where, key) {
    const result = {};
    for (const [name, value] of Object.entries(data)) {
      if (!(name in schema)) {
        report.dropped.push(`${where}.${name}: the schema has no such field, so it was left out`);
        continue;
      }
      const converted = field(schema[name], value, `${where}.${name}`, key);
      if (converted !== undefined) result[name] = converted;
    }
    return result;
  }

  return { report, fields };
}

function printSummary(counts, posts, report) {
  const lines = ["", "Documents per type"];
  for (const [type, count] of Object.entries(counts)) lines.push(`  ${type.padEnd(18)} ${count}`);
  lines.push(`  ${"post".padEnd(18)} ${posts}`, "", "Images and files");
  for (const { where, source, detail } of report.assets) {
    lines.push(`  ${source === "file" ? "local file" : "URL       "}  ${where}  <-  ${detail}`);
  }
  if (report.assets.length === 0) lines.push("  none");

  lines.push("", "Local files no document used");
  for (const path of [...report.unusedFiles].sort()) lines.push(`  ${path}`);
  if (report.unusedFiles.size === 0) lines.push("  none");

  for (const [title, entries] of [
    ["Left out", [...report.dropped, ...report.missingReferences]],
    ["Images inside a post's Markdown, which stay at their old address", report.bodyImages],
  ]) {
    if (entries.length > 0) lines.push("", title, ...entries.map((entry) => `  ${entry}`));
  }
  console.log(lines.join("\n"));
}

async function main() {
  const { rest, key, assets, out } = parseArguments(process.argv.slice(2));
  const types = Object.keys(SCHEMA);

  const rows = await getRows(
    `${rest}/rest/v1/documents?select=id,type,data,sort_order&type=in.(${types.join(",")})&order=sort_order.asc,created_at.asc`,
    key
  );
  const posts = await getRows(
    `${rest}/rest/v1/posts?select=slug,title,summary,cover_url,tags,published_at,body_md&published=eq.true&order=published_at.desc`,
    key
  );

  const assetIndex = await indexAssets(assets);
  const organizationIds = new Set(rows.filter((row) => row.type === "organization").map((row) => row.id));
  const { report, fields } = createConverter(assetIndex, organizationIds);

  // The database returns rows in the studio's order. Creation times that rise in that order keep it
  // for rows that share a position, which the site reads oldest first.
  const origin = Date.now() - (rows.length + posts.length) * 1000;
  const createdAt = (index) => new Date(origin + index * 1000).toISOString();

  const documents = [];
  const counts = {};
  for (const row of rows) {
    const schema = SCHEMA[row.type];
    if (!schema) {
      report.dropped.push(`${row.id}: the type ${row.type} is not in the schema, so the document was left out`);
      continue;
    }
    counts[row.type] = (counts[row.type] ?? 0) + 1;

    const _id = row.type === "profile" ? PROFILE_ID : row.id;
    const document = { _id, _type: row.type, _createdAt: createdAt(documents.length) };
    if (schema.sorted !== false) document.sortOrder = Number.isFinite(row.sort_order) ? row.sort_order : 100;
    documents.push({ ...document, ...fields(schema.fields, row.data ?? {}, `${row.type} ${_id}`, _id) });
  }

  report.bodyImages = [];
  for (const post of posts) {
    const _id = postId(post.slug);
    const where = `post ${post.slug}`;
    const document = {
      _id,
      _type: "post",
      _createdAt: createdAt(documents.length),
      title: post.title,
      slug: { _type: "slug", current: post.slug },
    };
    if (post.summary) document.summary = post.summary;
    if (post.cover_url) {
      const cover = fields({ coverImage: "image" }, { coverImage: post.cover_url }, where, _id);
      if (cover.coverImage) document.coverImage = cover.coverImage;
    }
    if (post.published_at) document.publishedAt = post.published_at;
    const tags = Array.isArray(post.tags) ? post.tags.filter((tag) => typeof tag === "string" && tag) : [];
    if (tags.length > 0) document.tags = tags;
    if (post.body_md) document.body = post.body_md;
    for (const [, markdown, html] of (post.body_md ?? "").matchAll(
      /!\[[^\]]*\]\(\s*<?([^)\s>]+)|<img[^>]+src=["']([^"']+)/g
    )) {
      report.bodyImages.push(`${where}: ${markdown ?? html}`);
    }
    documents.push(document);
  }

  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, `${documents.map((document) => JSON.stringify(document)).join("\n")}\n`);
  printSummary(counts, posts.length, report);
  console.log(`\nWrote ${documents.length} documents to ${out}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
