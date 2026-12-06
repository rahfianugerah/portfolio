import { loadEnvConfig } from "@next/env";
import { defineCliConfig } from "sanity/cli";

// The CLI does not read .env.local by itself, and the two ids live there beside the site's
// other variables. Nothing is printed.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", { info: () => null, error: console.error });

export default defineCliConfig({
  api: {
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
    dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  },
});
