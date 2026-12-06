import { readPost, readPosts, type PostRow } from "@/lib/sanity-read";

/**
 * Posts, read from Sanity. Each is Markdown, written in /studio.
 *
 * Only a published post can be read here: the read uses the published perspective with no
 * token, so a draft is not something this file could return even by mistake.
 */

// Emoji, and the joiners and variation selectors that dress them, are stripped from every post
// as it is read. They are in the text in the studio; this is the one place the site reads it, so
// the words keep their meaning and nothing has to be edited twice.
const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}️‍]/gu;

const withoutEmoji = (value: string): string =>
  value.replace(EMOJI, "").replace(/[ \t]{2,}/g, " ").trim();

export type PostMetadata = {
  title: string;
  publishedAt: string;
  summary: string;
  image: string | null;
};

export type PostSummary = { slug: string; metadata: PostMetadata };

export type Post = PostSummary & { content: string };

const today = () => new Date().toISOString().split("T")[0];

function toSummary(row: PostRow): PostSummary {
  return {
    slug: row.slug,
    metadata: {
      title: withoutEmoji(row.title),
      publishedAt: row.published_at?.split("T")[0] ?? today(),
      summary: withoutEmoji(row.summary ?? ""),
      image: row.cover_url || null,
    },
  };
}

/** Every published post, newest first, without its body. */
export async function getBlogPosts(): Promise<PostSummary[]> {
  return (await readPosts()).map(toSummary);
}

/** One published post by its slug, with its Markdown. Null when there is none. */
export async function getPost(slug: string): Promise<Post | null> {
  const row = await readPost(slug);
  if (!row) return null;

  // Only the emoji go. Collapsing whitespace across a whole body would flatten the
  // indentation a code block and a nested list are made of.
  return { ...toSummary(row), content: (row.body_md ?? "").replace(EMOJI, "") };
}
