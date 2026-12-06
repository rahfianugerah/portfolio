"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { STUDIO_URL, studioLocation } from "@/lib/studio-host";

function subscribe() {
  return () => {};
}

function isStudioOrigin(origin: string): boolean {
  if (origin === STUDIO_URL) return true;
  return process.env.NODE_ENV === "development" && new URL(origin).hostname === "localhost";
}

/** Mounts the Studio only on its own origin, and sends the browser there from any other. */
export function StudioGate({ children }: { children: ReactNode }) {
  // null while rendering on the server, so the static page holds nothing of the Studio.
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => null
  );
  const allowed = origin !== null && isStudioOrigin(origin);

  useEffect(() => {
    if (origin !== null && !allowed) {
      window.location.replace(studioLocation(window.location.pathname, window.location.search));
    }
  }, [origin, allowed]);

  return allowed ? children : null;
}
