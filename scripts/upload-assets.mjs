#!/usr/bin/env node
/**
 * Uploads every image in a folder to the dataset, keeping each original filename. Run by the
 * owner from a shell, after the content import:
 *
 *   node scripts/upload-assets.mjs --assets ../portfolio-assets
 *
 * Sanity deduplicates by content, so an image the import already uploaded is not stored twice,
 * and this adds only the images no document uses. The token is read from the environment and
 * never printed:
 *
 *   SANITY_API_WRITE_TOKEN, NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET
 */
import { createClient } from "@sanity/client";
import { createReadStream } from "node:fs";
import { readdir } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg"]);
const PRIVATE_FOLDER = "sanity-backup";

function parseArguments(argv) {
  if (argv.length !== 2 || argv[0] !== "--assets" || !argv[1] || argv[1].startsWith("--")) {
    throw new Error("Usage: node scripts/upload-assets.mjs --assets <folder>");
  }
  return resolve(argv[1]);
}

function settings() {
  const names = ["SANITY_API_WRITE_TOKEN", "NEXT_PUBLIC_SANITY_PROJECT_ID", "NEXT_PUBLIC_SANITY_DATASET"];
  const missing = names.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) throw new Error(`Set these in your shell first: ${missing.join(", ")}`);
  return {
    token: process.env.SANITY_API_WRITE_TOKEN.trim(),
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID.trim(),
    dataset: process.env.NEXT_PUBLIC_SANITY_DATASET.trim(),
  };
}

async function* images(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== PRIVATE_FOLDER) yield* images(path);
    } else if (IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
      yield path;
    }
  }
}

async function main() {
  const folder = parseArguments(process.argv.slice(2));
  const { token, projectId, dataset } = settings();
  const client = createClient({ projectId, dataset, token, apiVersion: "2025-12-01", useCdn: false });

  let uploaded = 0;
  const failed = [];
  for await (const path of images(folder)) {
    try {
      const asset = await client.assets.upload("image", createReadStream(path), { filename: basename(path) });
      uploaded += 1;
      console.log(`${basename(path)}  ->  ${asset._id}`);
    } catch (error) {
      // The message of a failed upload names the file and the reason, never the token.
      failed.push(basename(path));
      console.error(`${basename(path)}  failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  console.log(`\n${uploaded} image(s) in ${dataset}. Images already there were matched by content, not stored twice.`);
  if (failed.length > 0) {
    console.error(`${failed.length} failed: ${failed.join(", ")}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
