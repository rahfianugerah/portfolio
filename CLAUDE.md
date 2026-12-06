# Rahfi's Portfolio

A personal portfolio, blog, and AI assistant at `rahfi.pro`.

@README.md

@PRD.md

@../docs/memory/memory.rules.md

## Rules Come From the Vault, Not From Here

`../docs/rules/` and `../docs/memory/` are the human-authored control plane, and they win on conflict with anything inferred from this code. Read the memory for decisions already made rather than re-deriving them.

Never read the whole vault to answer a question about this code. Read this file, then `PRD.md` for intent, then `README.md`, then the specific rule you need.

The rules this project deviates from are recorded as decision notes in the agentic memory, each with its reason. A deviation recorded there is a decision, not a gap to close.

## Before You Change Anything Here

Each of these has already cost time in this repository, and each fails silently.

**Never run `npm run build` while `npm run dev` is running against this checkout.** Both write to `.next/`, and the production build rewrites it underneath the dev server, corrupting its cache. The symptom is a 500 on `_app.js` together with `ENOENT` rename errors in `.next/cache/webpack/`, which points at webpack rather than at the cause. Verify with `npx tsc --noEmit`, `npm run lint`, and `npm test`, which touch nothing in `.next/`. Check first:

```bash
# The port shows as owned by Code because VS Code forwards it; match the command line.
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'next' }
```

**The two Sanity ids must be set when the site is built for production.** `NEXT_PUBLIC_SANITY_PROJECT_ID` and `NEXT_PUBLIC_SANITY_DATASET` are the only variables the build reads. Static pages are rendered during the build, with the content they find then. Unset, `src/lib/sanity-read.ts` logs `NEXT_PUBLIC_SANITY_PROJECT_ID or NEXT_PUBLIC_SANITY_DATASET is not set` for each read and the build still succeeds, with every section empty. Setting the variables afterwards changes nothing until the site is built again.

**Always `localhost`, never `127.0.0.1`.** The site and the Studio are `http://localhost:3000`, and the consulting site `http://localhost:3001`. In `next dev` the Studio stays at `http://localhost:3000/studio`, and the Sanity project lists `http://localhost:3000` as a CORS origin only while someone works on it. Under `next dev` the Studio mounts only on `localhost`: on `127.0.0.1` the page calls `window.location.replace` and sends the browser to `https://studio.rahfi.pro/studio`, the production Studio.

**A route handler reads its variables inside the request, never at import.** A module-level `process.env.X!` crashes the build when the variable is absent, and a missing one has to answer 503 with a sentence instead. Use `serverSupabase()`, `llmSettings()`, and `mailSettings()`, which return null.

**Never run `scripts/import-content.mjs` for real.** It builds the import file from the Sanity export in `../portfolio-assets/sanity-backup/` and the files in `scripts/import-data/`, with no key and no network request, and the owner imports the result with the Sanity CLI into the existing `production` dataset with `--replace`, after a backup export of it. The NDJSON holds absolute image paths, so it has to be built and imported on one machine. The README's Data section has the commands.

**A percentage height resolves against nothing when the parent is auto-sized.** This is why the analytics chart rendered at zero and read as an empty widget: its bars sat in a flex column that `items-end` never stretched. Any chart needs a definite height somewhere above it.

**`auto-rows-fr` is `minmax(0, 1fr)`, so a grid row's minimum is zero** and a row is allowed to be shorter than its content. Combined with cells that span two rows, which contribute half their height to each, it silently collapsed the signals grid. The bento uses an explicit minimum.

**Every bento span must be `lg:`-prefixed.** An unprefixed `col-span-2` inside a one-column grid makes the browser add a column, turning the mobile layout two-wide with half of it empty. The tiling must also cover its rows exactly: auto-placement is sparse, so a skipped slot is never backfilled and has no element to draw its border.

**Font weights come from a font's metadata, not its filename.** Copperplate CC keeps Goudy's naming, where *Heavy* is the upright regular at `usWeightClass` 400 and Bold is 700.

**No font file belongs in this repository at all.** Every face is served by Google Fonts, which is what keeps a bundled font's licence obligations from applying here.

## Where Things Live

- **`src/lib/content.ts` is the only thing that reads documents, and `src/data/blog.ts` the only thing that reads posts.** Both go through `src/lib/sanity-read.ts`, which reads the published perspective with no token, a 60-second revalidate, and turns a Sanity document back into the row shape `{ id, type, sort_order, data }` the pages already used: an image or file becomes its `cdn.sanity.io` URL, a reference becomes its target id, and `_key` and `_type` are stripped from array items. Every page and every widget goes through them. A client component cannot, so it reads `/api/content` or `/api/blog`, the two route handlers that only reshape the reads.
- **An image is a Sanity asset on `cdn.sanity.io`, uploaded in the Studio.** A document stores an `image` or `file` value, and `sanity-read.ts` builds the URL from the asset reference with no second request. Do not commit an image.
- **The schema and the Studio live here and only here.** `src/sanity/schemaTypes/` holds the nineteen types in `documents.ts`, the field kinds in `fields.ts`, and the `post` type. `sanity.config.ts` makes the profile a singleton with the fixed id `profile`. The Studio is `src/app/studio/[[...index]]/page.tsx`, with `StudioGate.tsx` mounting it only on its own origin, outside the `(site)` group, so the shell, the theme, `CopyGuard`, and `globals.css` never reach it. The consulting site reads the same dataset and defines no schema.
- **A content type is added in `documents.ts`, in the reader in `src/lib/content.ts`, and in the `SCHEMA` table of `scripts/import-content.mjs` if it is imported.** Field names keep their old names, and every type but `profile` and `post` has `sortOrder`.
- **This site has its own route handlers, all on the Node.js runtime and all reading their variables per request.** `POST /api/assistant/chat` is Ashley, with her prompt in `src/lib/ashley.ts` and the model call in `src/lib/llm.ts`. `POST /api/contact` is the form, with its rules and its mail in `src/lib/contact-mail.ts`. `GET /api/analytics` returns the visitor numbers and changes nothing. A visit or a project click is a `POST /api/analytics` from the site's own origin, through the request guard, and is counted in Supabase through `src/lib/analytics.ts`. `GET /api/github/stats` is the GitHub card. A component calls them by a relative path, never an absolute one.
- **Supabase holds only the visitor counts and the rate limiter.** `supabase/schema.sql` is the one idempotent file that creates them, run by the owner in the SQL editor, and run again after any change to it, before the code that uses the change is deployed. `src/lib/site-rate-limit.ts` spends an allowance through `check_site_rate_limit` with a SHA-256 digest of the visitor's address, and fails closed with 503. The consulting site calls the same function. A limit is changed in the SQL function, never passed as an argument. The contact form spends `contact_verify` before the reCAPTCHA check, 10 an hour per address with no ceiling, and the function refuses a bucket it does not know.
- **Every secret is a server-side variable of this Vercel project, listed in `.env.example`, and none is ever read or written into a document, per [[env.rules.md]].** Only `NEXT_PUBLIC_SANITY_PROJECT_ID` and `NEXT_PUBLIC_SANITY_DATASET` carry the `NEXT_PUBLIC_` prefix, because the Studio runs in the browser and both are public by design. No other variable may be given it. `RECAPTCHA_SITE_KEY` reaches the contact page as a prop from the server.
- **Every link a visitor sees is a document.** The social links come from the profile, each naming an icon in `src/components/social-icon.tsx`. `getProfile()` turns the profile's `cv` file into the social link named `CV`, and `getHirePlatforms()` reads the `hirePlatform` documents for the contact page, each with an optional `logo` image that shows before the icon and the first letter. Do not write a link or a profile URL into a component.
- **The Studio is served from `https://studio.rahfi.pro/studio`, not from the site's origin.** Its sign-in token sits in the browser's storage for that origin, so no site page may be served from it. `src/lib/studio-host.ts` holds the address and the host rule, and `src/proxy.ts` applies it after the crawler check: on the studio host only `/studio` is served, the root is a 307 to `/studio`, and every other path is a 404, and on any other host `/studio` is a 307 to the studio host. `next dev` serves everything in place. `vercel.json` sends the studio host its own headers: `X-Frame-Options: DENY`, a Content-Security-Policy of only `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`, `Cross-Origin-Opener-Policy`, and `noindex`. `src/app/robots.ts` disallows `/studio` and `/api/`. Sanity signs the editor in, and nothing on this site needs signing in. `npm test` runs `node --test` on `tests/`, which checks the host rule.
- **The old backend, the VPS, and the old console are gone.** Nothing here calls them, reads `BACKEND_URL`, or writes `data-backend-url`, and nothing reads `db.rahfi.pro`. No database dump survives, so the content import reads a Sanity export instead. `scripts/upload-assets.mjs` is deleted, and the import attaches the images in `../portfolio-assets` itself.
- **`src/data/resume.tsx` is deleted.** Every piece of content is a document, edited in the Studio. `src/data/site.ts` holds the origin and the navigation, which are configuration rather than content.
- **Nothing has a fallback, on purpose.** A fallback would be a second copy of the content in the repository. An empty section means an empty dataset or a failed read, and the server log says which. Do not add one back.
- **`src/lib/group-roles.ts` collapses the flat role list into one entry per company.** It was written out three times across two pages before, and the copies had begun to disagree about what "Present" meant. Use it rather than grouping again.
- **`src/data/site.ts` is the single source for navigation and the origin.**
- **Fonts are defined in `app/layout.tsx` and not exported.** A layout may only export a default component and Next's own route fields; any other named export fails the generated type check, which is what the font exports there used to do.
- **`src/app/components/widgets/widget.tsx`** is the frame every signals cell sits in. Use it rather than a cell drawing its own label and padding.

## Two Things Not to Do

- **Do not add a card.** There is no `Card` component; it was deleted rather than left for something to reach for. Lists are divided by one hairline between rows, and grids share each edge between two cells.
- **Do not reintroduce a colour.** The palette is black, white, and the greys between. Status reads from a label, never from a hue.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
