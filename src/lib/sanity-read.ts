import { createClient, type SanityClient } from "next-sanity";

import { apiVersion, sanityTarget } from "@/sanity/env";

/**
 * Every read from Sanity, and the one place a Sanity document becomes the row the site's code
 * already uses: { id, type, sort_order, data }. Only published documents are visible, with no
 * token, so a draft cannot reach a page even by mistake and nothing here can write.
 *
 * A failed read returns null or an empty list rather than throwing, because a missing section
 * is not a reason to fail a page. The console says which read it was.
 */

// A minute is short enough that a publish in the Studio shows up without a deploy and long
// enough that a visitor is not paying for a round trip per request.
const REVALIDATE = 60;

export type Row = { id: string; type: string; sort_order: number; data: Record<string, unknown> };

export type PostRow = {
  slug: string;
  title: string;
  summary: string | null;
  cover_url: string | null;
  tags: string[];
  published_at: string | null;
  body_md?: string;
};

type Target = { projectId: string; dataset: string };
type Json = Record<string, unknown>;

function client(target: Target): SanityClient {
  return createClient({ ...target, apiVersion, useCdn: true, perspective: "published" });
}

const IMAGE_REF = /^image-(.+)-(\d+x\d+)-([a-z0-9]+)$/;
const FILE_REF = /^file-([A-Za-z0-9]+)-([a-z0-9]+)$/;

/** Where every asset address starts. */
export const SANITY_CDN = "https://cdn.sanity.io/";

/** The CDN address of an asset, built from its reference with no second request. */
function assetUrl({ projectId, dataset }: Target, ref: string): string | null {
  const image = IMAGE_REF.exec(ref);
  if (image) return `${SANITY_CDN}images/${projectId}/${dataset}/${image[1]}-${image[2]}.${image[3]}`;
  const file = FILE_REF.exec(ref);
  if (file) return `${SANITY_CDN}files/${projectId}/${dataset}/${file[1]}.${file[2]}`;
  return null;
}

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A field's value as the site's code expects it: images and files as URLs, references as ids. */
function plain(target: Target, value: unknown): unknown {
  if (Array.isArray(value)) {
    // An image with no asset is an empty slot in the Studio, not something to draw.
    return value.map((item) => plain(target, item)).filter((item) => item !== null);
  }
  if (!isObject(value)) return value;

  if (value._type === "image" || value._type === "file") {
    const ref = isObject(value.asset) ? value.asset._ref : null;
    return typeof ref === "string" ? assetUrl(target, ref) : null;
  }
  if (value._type === "reference") return typeof value._ref === "string" ? value._ref : null;

  // The _key and _type of an array item belong to the Studio, not to the fields.
  return fieldsOf(target, value, ["_key", "_type"]);
}

function fieldsOf(target: Target, object: Json, left: string[]): Json {
  return Object.fromEntries(
    Object.entries(object)
      .filter(([name]) => !left.includes(name))
      .map(([name, field]) => [name, plain(target, field)])
  );
}

function toRow(target: Target, document: Json): Row {
  const { _id, _type, sortOrder } = document;
  return {
    id: String(_id),
    type: String(_type),
    sort_order: typeof sortOrder === "number" ? sortOrder : 100,
    data: fieldsOf(target, document, ["_id", "_type", "_rev", "_createdAt", "_updatedAt", "sortOrder"]),
  };
}

/** One read, with the target checked and a failure logged and turned into the fallback. */
async function read<T>(
  what: string,
  fallback: T,
  query: (sanity: SanityClient, target: Target) => Promise<T>
): Promise<T> {
  const target = sanityTarget();
  try {
    if (!target) throw new Error("NEXT_PUBLIC_SANITY_PROJECT_ID or NEXT_PUBLIC_SANITY_DATASET is not set");
    return await query(client(target), target);
  } catch (error) {
    console.error(`Reading ${what} from Sanity failed:`, error);
    return fallback;
  }
}

const cached = { next: { revalidate: REVALIDATE } };

const DOCUMENTS = `*[_type in $types] | order(coalesce(sortOrder, 100) asc, _createdAt asc)`;

/** Every published document of the given types, in the studio's order. */
export function readDocuments(types: string[]): Promise<Row[]> {
  return read(types.join(", "), [], async (sanity, target) =>
    (await sanity.fetch<Json[]>(DOCUMENTS, { types }, cached)).map((document) => toRow(target, document))
  );
}

const POST_FIELDS = `title, "slug": slug.current, summary, coverImage, tags, publishedAt`;
const POSTS = `*[_type == "post" && defined(slug.current)] | order(coalesce(publishedAt, _createdAt) desc){${POST_FIELDS}}`;
const POST = `*[_type == "post" && slug.current == $slug][0]{${POST_FIELDS}, body}`;

function toPost(target: Target, post: Json): PostRow {
  const cover = plain(target, post.coverImage);
  return {
    slug: String(post.slug),
    title: typeof post.title === "string" ? post.title : "",
    summary: typeof post.summary === "string" ? post.summary : null,
    cover_url: typeof cover === "string" ? cover : null,
    tags: Array.isArray(post.tags) ? post.tags.filter((tag): tag is string => typeof tag === "string") : [],
    published_at: typeof post.publishedAt === "string" ? post.publishedAt : null,
    ...(typeof post.body === "string" ? { body_md: post.body } : {}),
  };
}

/** Every published post, newest first, without its body. */
export function readPosts(): Promise<PostRow[]> {
  return read("the posts", [], async (sanity, target) =>
    (await sanity.fetch<Json[]>(POSTS, {}, cached)).map((post) => toPost(target, post))
  );
}

/** One published post with its Markdown, or null when there is none. */
export function readPost(slug: string): Promise<PostRow | null> {
  return read(`the post ${slug}`, null, async (sanity, target) => {
    const post = await sanity.fetch<Json | null>(POST, { slug }, cached);
    return post ? toPost(target, post) : null;
  });
}
