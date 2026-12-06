import { NextResponse, type NextRequest } from "next/server";

import { isBlockedCrawler } from "@/lib/crawlers";

/**
 * Crawlers that identify themselves are turned away; crawlers.ts says what that is worth.
 *
 * Nothing here needs signing in. /studio passes through like any other path: Sanity signs
 * the editor in itself, and a browser's user agent is not on the list.
 */
export function proxy(request: NextRequest) {
  if (isBlockedCrawler(request.headers.get("user-agent"))) {
    return new NextResponse("Automated access to this site is not permitted.", { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  // Static assets carry no content worth guarding, and robots.txt has to stay readable by
  // the crawlers it is addressed to.
  matcher: ["/((?!_next/static|_next/image|robots.txt).*)"],
};
