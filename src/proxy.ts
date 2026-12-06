import { NextResponse, type NextRequest } from "next/server";

import { isBlockedCrawler } from "@/lib/crawlers";
import { studioRoute } from "@/lib/studio-host";

/**
 * Crawlers that identify themselves are turned away; crawlers.ts says what that is worth.
 * The Studio has its own origin so no site script can read its token; studio-host.ts holds the rules.
 */
export function proxy(request: NextRequest) {
  if (isBlockedCrawler(request.headers.get("user-agent"))) {
    return new NextResponse("Automated access to this site is not permitted.", { status: 403 });
  }

  const { pathname, search } = request.nextUrl;
  const dev = process.env.NODE_ENV === "development" && !process.env.VERCEL;
  const route = studioRoute(
    {
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
    },
    pathname,
    search,
    dev
  );

  if (route.kind === "redirect") {
    const response = NextResponse.redirect(route.location, 307);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (route.kind === "notFound") {
    return new NextResponse("Not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.next();
}

export const config = {
  // Every path is checked for its host, so only the build's own files and robots.txt are left
  // out: robots.txt has to stay readable by the crawlers it is addressed to. [.] matches only a dot.
  matcher: ["/((?!_next/static/|robots[.]txt$).*)"],
};
