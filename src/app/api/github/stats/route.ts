import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GITHUB_USER = "rahfianugerah";
const HOUR = 3600;

/** The GitHub card: the profile and the five most recently updated repositories. */
export async function GET() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.error("GITHUB_TOKEN is not set");
    return apiError(503, "The server is not configured for this yet.");
  }

  const base = `https://api.github.com/users/${GITHUB_USER}`;
  const init = {
    headers: { Authorization: `token ${token}`, Accept: "application/vnd.github+json", "User-Agent": "rahfi-portfolio" },
    next: { revalidate: HOUR },
    signal: AbortSignal.timeout(10_000),
  };

  try {
    const [user, repos] = await Promise.all([
      fetch(base, init),
      fetch(`${base}/repos?sort=updated&direction=desc&per_page=5`, init),
    ]);
    if (!user.ok || !repos.ok) {
      console.error(`GitHub answered ${user.status} and ${repos.status}`);
      return apiError(502, "GitHub could not be reached.");
    }

    const profile = await user.json();
    const list = await repos.json();
    // Only what the card draws. GitHub's whole object carries more than a visitor needs, an email
    // address among it when the account shows one.
    const card = {
      user: {
        login: profile.login,
        avatar_url: profile.avatar_url,
        html_url: profile.html_url,
        public_repos: profile.public_repos,
      },
      repos: (Array.isArray(list) ? list : []).map((repo) => ({
        name: repo.name,
        description: repo.description,
        html_url: repo.html_url,
        language: repo.language,
        stargazers_count: repo.stargazers_count,
      })),
      // public_repos is repeated at the top level because the projects counter reads it there.
      public_repos: profile.public_repos,
    };
    return NextResponse.json(card, {
      headers: { "Cache-Control": `public, max-age=0, s-maxage=${HOUR}, stale-while-revalidate=300` },
    });
  } catch (error) {
    console.error("GitHub could not be reached:", error instanceof Error ? error.name : error);
    return apiError(502, "GitHub could not be reached.");
  }
}
