// The request gate: turns away self-identified crawlers, then applies the Studio host rule.
import { NextResponse, type NextRequest } from "next/server";

import { isBlockedCrawler } from "@/lib/crawlers";
import { LOCAL_DEV, studioRoute } from "@/lib/studio-host";

/** Answers 403 to a blocked crawler, and otherwise routes the request by the Studio host rule. */
export function proxy(request: NextRequest) {
  if (isBlockedCrawler(request.headers.get("user-agent"))) {
    return new NextResponse("Automated access to this site is not permitted.", { status: 403 });
  }

  const { pathname, search } = request.nextUrl;
  const route = studioRoute(
    {
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
    },
    pathname,
    search,
    LOCAL_DEV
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
