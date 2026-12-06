// robots.txt: the site's rules on rahfi.pro, and a refusal of every crawler on the Studio's host.
import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { SITE_URL } from "@/data/site";
import { AI_CRAWLERS } from "@/lib/crawlers";
import { LOCAL_DEV, namesStudio } from "@/lib/studio-host";

/** Search engines may index the site and AI crawlers may not; the Studio's host admits nobody. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  // Reading the request headers makes this route dynamic, so each host gets its own answer.
  const requestHeaders = await headers();
  const onStudioHost = namesStudio({
    host: requestHeaders.get("host"),
    forwardedHost: requestHeaders.get("x-forwarded-host"),
  });
  if (onStudioHost && !LOCAL_DEV) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/api/", "/studio"] },
    ],
    host: SITE_URL,
  };
}
