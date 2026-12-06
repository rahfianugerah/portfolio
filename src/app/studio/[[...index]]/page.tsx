import { NextStudio } from "next-sanity/studio";

import config from "../../../../sanity.config";

/**
 * The editing environment, at /studio. It sits outside the (site) group on purpose: the site's
 * shell, theme, intro and CopyGuard never wrap it, and Sanity brings its own styles.
 */
export const dynamic = "force-static";

export { metadata, viewport } from "next-sanity/studio";

export default function StudioPage() {
  return <NextStudio config={config} />;
}
