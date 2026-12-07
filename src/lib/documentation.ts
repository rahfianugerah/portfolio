// An uploaded documentation file: which address may be fetched, and the capped fetch itself.

/** The largest file the page will read, in bytes. */
export const MAX_DOCUMENTATION_BYTES = 1024 * 1024;

export type SanityTarget = { projectId: string; dataset: string };

// A stored file is <sha1 hex>.<extension>, so anything after the prefix beyond that is refused.
const FILE_NAME = /^[A-Za-z0-9]+\.[a-z0-9]+$/;

/** True only for a file in this project's dataset on the Sanity CDN, over https. */
export function isDocumentationUrl(url: unknown, target: SanityTarget): url is string {
  const { projectId, dataset } = target;
  if (typeof url !== "string" || !projectId || !dataset) return false;

  const prefix = `https://cdn.sanity.io/files/${projectId}/${dataset}/`;
  return url.startsWith(prefix) && FILE_NAME.test(url.slice(prefix.length));
}

/** The file's text, or null when the address is not allowed, the file is too large, or the read fails. */
export async function fetchDocumentation(url: unknown, target: SanityTarget): Promise<string | null> {
  if (!isDocumentationUrl(url, target)) return null;

  try {
    // A redirect would leave the address the check just approved.
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000), next: { revalidate: 3600 } });
    if (!response.ok) {
      console.error(`Documentation ${url}: the CDN returned ${response.status}`);
      return null;
    }

    const declared = Number(response.headers.get("content-length"));
    if (declared > MAX_DOCUMENTATION_BYTES) {
      console.error(`Documentation ${url}: ${response.status}, over the ${MAX_DOCUMENTATION_BYTES} byte limit`);
      return null;
    }

    const reader = response.body?.getReader();
    if (!reader) return null;

    // The declared length can be missing or wrong, so the bytes actually read are counted too.
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_DOCUMENTATION_BYTES) {
        await reader.cancel();
        console.error(`Documentation ${url}: ${response.status}, over the ${MAX_DOCUMENTATION_BYTES} byte limit`);
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }

    text += decoder.decode();
    return text.trim() ? text : null;
  } catch (error) {
    console.error(`Documentation ${url} could not be fetched:`, error instanceof Error ? error.message : error);
    return null;
  }
}
