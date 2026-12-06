/** Where the Sanity Studio runs and which requests may reach it; imports nothing, so `node --test` loads it as is. */

/** The Studio's own origin. Its sign-in token sits in this origin's storage, so no site page may be served from it. */
export const STUDIO_URL = "https://studio.rahfi.pro";

const STUDIO_HOST = new URL(STUDIO_URL).host;

/** True under `next dev`, which serves every path in place; a deployment on Vercel never is. */
export const LOCAL_DEV = process.env.NODE_ENV === "development" && !process.env.VERCEL;

/** The two request headers that name the host the browser typed, as they arrived. */
export type HostSignals = { host: string | null; forwardedHost: string | null };

export type StudioRoute =
  | { kind: "pass" }
  | { kind: "redirect"; location: URL }
  | { kind: "notFound" };

function normalizeHost(signal: string): string {
  return signal.trim().toLowerCase().replace(/:\d*$/, "").replace(/\.$/, "");
}

/** Whether a request is for the Studio's host; one signal naming it is enough, whatever another says. */
export function namesStudio({ host, forwardedHost }: HostSignals): boolean {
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
 * What the proxy does with a request: every path passes under `dev`. The Studio's host serves only
 * /studio and the root, which leads there; any other host sends /studio to it and passes the rest.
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
