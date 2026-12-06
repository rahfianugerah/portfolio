import { defineField, defineType } from "sanity";

/**
 * A blog post. Publishing is Sanity's own draft and publish, so there is no published flag: a
 * draft is not readable by the site, which reads the published perspective only.
 */
export const post = defineType({
  name: "post",
  title: "Posts",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Title", type: "string", validation: (rule) => rule.required() }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      description: "The address of the post: /blog/the-slug.",
      options: { source: "title", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "summary", title: "Summary", type: "text" }),
    defineField({ name: "coverImage", title: "Cover image", type: "image" }),
    defineField({ name: "tags", title: "Tags", type: "array", of: [{ type: "string" }] }),
    defineField({ name: "publishedAt", title: "Published at", type: "datetime" }),
    defineField({
      name: "body",
      title: "Body",
      type: "text",
      description: "Markdown, rendered by the site's own Markdown renderer.",
      rows: 30,
    }),
  ],
  orderings: [
    { name: "publishedAtDesc", title: "Newest first", by: [{ field: "publishedAt", direction: "desc" }] },
  ],
  preview: { select: { title: "title", subtitle: "publishedAt", media: "coverImage" } },
});
