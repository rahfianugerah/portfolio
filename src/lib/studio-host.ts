/**
 * Where the Sanity Studio runs, and which requests may reach it. Imports nothing, so the proxy,
 * the Studio page and a plain `node --test` run all load it as it is.
 */

/** The Studio's own origin. Its sign-in token sits in this origin's storage, so no site page may be served from it. */
export const STUDIO_URL = "https://studio.rahfi.pro";

const STUDIO_HOST = new URL(STUDIO_URL).host;

/** The two request headers that name the host the browser typed, as they arrived. */
export type HostSignals = { host: string | null; forwardedHost: string | null };

export type StudioRoute =
  | { kind: "pass" }
  | { kind: "redirect"; location: URL }
  | { kind: "notFound" };

function normalizeHost(signal: string): string {
  return signal.trim().toLowerCase().replace(/:\d*$/, "").replace(/\.$/, "");
}

// A signal naming the Studio makes the request a Studio request even if another says otherwise.
function namesStudio({ host, forwardedHost }: HostSignals): boolean {
  const signals = [host, ...(forwardedHost?.split(",") ?? [])];
  return signals.some((signal) => signal !== null && normalizeHost(signal) === STUDIO_HOST);
}

/** The Studio's address for a path and query. The origin is the constant, so a request cannot choose it. */
export function studioLocation(pathname: string, search: string): URL {
  const location = new URL(STUDIO_URL);
  location.pathname = pathname;
  location.search = search;
  return location;
}

/**
 * What the proxy does with a request. With `dev` true every path passes. On the Studio's host
 * only /studio (and the root, which leads there) is served; on any other host /studio is sent
 * to the Studio's host and everything else passes.
 */
export function studioRoute(
  signals: HostSignals,
  pathname: string,
  search: string,
  dev: boolean
): StudioRoute {
  if (dev) return { kind: "pass" };

  // Repeated slashes must not hide a Studio path, as in //studio or /studio//x.
  const path = pathname.replace(/\/{2,}/g, "/");
  const isStudioPath = path === "/studio" || path.startsWith("/studio/");

  if (namesStudio(signals)) {
    if (isStudioPath) return { kind: "pass" };
    if (path === "/") return { kind: "redirect", location: studioLocation("/studio", search) };
    return { kind: "notFound" };
  }

  if (isStudioPath) return { kind: "redirect", location: studioLocation(path, search) };
  return { kind: "pass" };
}
