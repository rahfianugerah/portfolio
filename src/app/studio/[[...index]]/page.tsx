import { NextStudio } from "next-sanity/studio";

import config from "../../../../sanity.config";
import { StudioGate } from "./StudioGate";

/**
 * The editing environment. StudioGate keeps it off any other origin, and the page sits outside
 * (site) so the site's shell never wraps it.
 */
export const dynamic = "force-static";

export { metadata, viewport } from "next-sanity/studio";

export default function StudioPage() {
  return (
    <StudioGate>
      <NextStudio config={config} />
    </StudioGate>
  );
}
