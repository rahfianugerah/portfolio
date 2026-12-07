// A project's documentation as sanitized Markdown, from a repository README or an uploaded file.
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import { inRepo } from "@/lib/github-readme";

/** A project's documentation as Markdown, with relative URLs resolved against `repo` when one is given. */
export function DocumentationMarkdown({ children, repo }: { children: string; repo: string | null }) {
  const resolve = (url: string | undefined, kind: "raw" | "blob") => (repo ? inRepo(url, repo, kind) : url);

  return (
    <article className="readme prose mt-5 max-w-none wrap-break-word text-sm dark:prose-invert">
      {/*
       * The Markdown's own HTML renders as it does on GitHub: rehype-raw parses it, then
       * rehype-sanitize cleans it with its default schema. The text comes from outside this
       * codebase, so nothing skips the sanitizer.
       */}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={{
          // next/image needs a configured host and the text points anywhere, so these stay plain
          // img elements, keeping the width, height, and align it gave them. react-markdown also
          // passes its syntax node, which is not an attribute.
          img: ({ node, src, alt, ...attributes }) => {
            void node;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img {...attributes} src={resolve(typeof src === "string" ? src : undefined, "raw")} alt={alt ?? ""} />
            );
          },
          a: ({ node, href, children: label, ...attributes }) => {
            void node;
            return (
              <a {...attributes} href={resolve(href, "blob")} target="_blank" rel="noreferrer">
                {label}
              </a>
            );
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </article>
  );
}
