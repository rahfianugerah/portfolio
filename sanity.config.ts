"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";

import { sanityTarget } from "./src/sanity/env";
import { schemaTypes } from "./src/sanity/schemaTypes";

// The profile is one document for the whole site. It is listed once, opened by its fixed id,
// and cannot be created again, deleted, duplicated or unpublished.
const SINGLETON = "profile";

// Without both ids the Studio cannot load a dataset. A placeholder keeps the build from
// crashing, and the log says why the Studio then shows an error.
const target = sanityTarget();
if (!target) {
  console.error("NEXT_PUBLIC_SANITY_PROJECT_ID or NEXT_PUBLIC_SANITY_DATASET is not set: the Studio cannot load.");
}
const SINGLETON_ACTIONS = ["unpublish", "delete", "duplicate"];

export default defineConfig({
  name: "default",
  title: "Rahfi",
  projectId: target?.projectId ?? "unset",
  dataset: target?.dataset ?? "unset",
  basePath: "/studio",
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title("Content")
          .items([
            S.listItem()
              .title("Profile")
              .id(SINGLETON)
              .child(S.document().schemaType(SINGLETON).documentId(SINGLETON)),
            S.divider(),
            ...S.documentTypeListItems().filter((item) => item.getId() !== SINGLETON),
          ]),
    }),
  ],
  schema: {
    types: schemaTypes,
    templates: (templates) => templates.filter(({ schemaType }) => schemaType !== SINGLETON),
  },
  document: {
    actions: (actions, { schemaType }) =>
      schemaType === SINGLETON
        ? actions.filter(({ action }) => !action || !SINGLETON_ACTIONS.includes(action))
        : actions,
  },
});
