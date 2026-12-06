/**
 * The project and dataset both sites read. Public by design: the Studio runs in the browser,
 * and a public dataset answers anyone who asks anyway. Read here, not at import, so a missing
 * variable fails the one read that needs it rather than the build.
 */
export const apiVersion = "2025-12-01";

export function sanityTarget(): { projectId: string; dataset: string } | null {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
  return projectId && dataset ? { projectId, dataset } : null;
}
