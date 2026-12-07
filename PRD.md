# PRD: Portfolio Visual Unification with Rahfi Consulting

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-08-26
- **Status:** Approved - built on `dev`

## Problem

One person operates two public sites - `rahfi.pro` (the portfolio) and `consulting.rahfi.pro` (the consulting practice) - and they look like they belong to two different people.

The portfolio is a light-or-dark themed surface of rounded, shadowed cards, headed in Bebas Neue, punctuated with a red accent, across three typefaces. The consulting site is flat pure black, has no rounded corner anywhere, draws every division with a single hairline border, uses white as its only accent, and runs on two typefaces. They share no color, no shape, no type, and no spacing rhythm.

The cost is credibility at the exact moment it matters most. A prospective client who arrives at the consulting site and follows a link to the portfolio to check who is behind it lands somewhere that reads as an unrelated property; the same happens in reverse when a recruiter or collaborator moves from the portfolio outward. The consulting site sells "transparency and precision" as the product, and a visual break between the two undercuts that claim before a word of copy is read. Every future change also costs twice: a decision made once has to be re-made in a second, incompatible vocabulary.

## Users

- **Prospective consulting clients** arriving from `consulting.rahfi.pro` to verify the person behind the practice. The highest-value visitor and the one the mismatch costs the most.
- **Recruiters and hiring managers** landing on the portfolio directly from a CV, LinkedIn, or a job platform, then following outward.
- **Collaborators and fellow engineers** reading the blog, the projects, and the GitHub activity.
- **Naufal Rahfi Anugerah**, the owner, who maintains both sites daily and currently pays the two-vocabulary tax on every change.

## What Is Built

Once this exists:

- A visitor moving between the two sites sees one continuous visual identity: the same black ground, the same hairline-border construction, the same square geometry, the same uppercase wide-tracked section labels, and the same body typeface.
- The portfolio reads as the richer, more formal of the two. It carries an engraved display face that the consulting site does not, used in one consistent role, so the two sites read as one identity at two levels of formality rather than as two designs.
- Every portfolio page - home, experience, projects, services, contact, blog, and blog post - reads in that one language, with no page left in the old vocabulary.
- The portfolio keeps everything it does today. Every rail, widget, animation, and interactive surface survives the change; only its appearance moves.
- The owner has a single set of design decisions to apply when either site changes next, instead of two.

## What Is Not Built

Explicitly out of scope, and why:

- **Light mode.** Retired, at the owner's direction. A black aesthetic that also has to work on white is two designs, not one, and the consulting site has no light mode to unify with. The theme toggle leaves the navigation.
- **Any accent color.** The palette is black and white only, at the owner's direction. The former red accent is retired entirely rather than being demoted to a status color.
- **A third voice for the display faces.** One engraved face carries headings, one body face carries everything else, and each has exactly one job. A face used for two jobs, or a third added for a one-off, is the failure mode this bounds against. A script face was tried for a brand accent and removed: on a black, square, engraved page it read as belonging to a different site.
- **Any content or copy change.** No heading is reworded, no project added, no description rewritten. This change is appearance only, so that anything that looks different is a design decision and not a content edit hiding inside one.
- **Any change to the resume data.** The structured data behind the site is untouched.
- **Any layout or information-architecture change.** The multi-rail responsive layout, the page set, the navigation targets, and the widget ordering all stay exactly as they are. The bottom floating navigation stays, restyled, at the owner's direction. Restructuring at the same time as re-skinning would make a regression impossible to attribute.
- **Any framework or dependency upgrade.** The site stays on its current Next.js, React, and Tailwind majors. Chasing the consulting site's newer versions is a separate piece of work with its own risk.
- **Merging consulting content into the portfolio.** No pricing tiers, no engagement process, no consulting service copy moves across. The two sites stay separate products that look related.
- **A shared component library or monorepo.** Two sites that agree on how they look do not yet justify the cost of a package that both consume. Revisit if a third surface appears.
- **Re-skinning the embedded CMS studio.** It ships its own interface and is an authoring tool, not a visitor-facing page. Phase 7 later gave it a black look of its own.
- **Fixing the font exposure on the consulting site.** That site serves its display font from a publicly browsable path. It is a real issue and it is recorded here, but it is a change to a different repository and is not made as part of this work.
- **New pages, new features, or new integrations.** Nothing is added.

## Success Measure

Checkable after the change:

- Loading any portfolio page in a fresh browser produces a pure black background, with no light theme reachable by any control, setting, or system preference.
- A search of the source for the retired red accent value returns nothing, and no color outside black, white, and the grays between them is rendered anywhere a visitor can see.
- No rounded corner is visible on any card, badge, button, input, or panel outside the deliberate exceptions recorded in the plan.
- One display face, one body face and one monospace face are served, each in one role, and no other family is requested by any page.
- No licensed font file is reachable at a browsable URL on the deployed site.
- A person shown both sites side by side, without being told they are related, identifies them as belonging to the same owner, and identifies the portfolio as the more formal of the two.
- The production build completes with no new errors or warnings, and every page renders correctly at mobile, tablet, and the widest desktop breakpoint.
- Every interactive element remains reachable and visibly focused by keyboard, text meets its contrast floor against black, and reduced-motion preferences are still honored.

## Constraints

- **Nothing may stop working.** The chatbot, contact form and its spam protection, visitor analytics, GitHub activity, blog and CMS, and every rail widget must behave exactly as they do today.
- **The multi-breakpoint rail layout must survive intact**, including its sticky offsets and scroll containers at the widest breakpoint.
- **Code blocks keep a monospace face.** The consulting site has no code on it and therefore no monospace need; the portfolio does, so a monospace family is retained for that use only. This is a recorded, deliberate deviation.
- **Display font licensing binds the implementation.**
  - The engraved heading face is under the SIL Open Font License 1.1, which permits modification and redistribution but requires the copyright notice and the licence to travel with every copy. A licence file therefore ships beside the font. Because the upstream package omits the copyright line from its licence file, the notice is taken from the font's own embedded metadata rather than written by hand.
  - It is not subset, because subsetting would make it a Modified Version that may no longer use its reserved name.
  - No font sits in the publicly served directory. The licence in force no longer requires this, but one rule for every font is less to get wrong than a rule per licence.
- **A font's weights are mapped from its embedded metadata, never from its filename.** The engraved face keeps its original naming, in which the upright regular weight is the one called "Heavy". Reading the filename would map it to the wrong weight and leave the browser synthesising a face that already exists.
- **Every additional font must have its licence confirmed before it ships**, with the terms recorded, in the same way this one was.
- **The embedded CMS studio renders its own interface** and cannot be brought into the design language. Phase 7 later set its palette and font through the Studio's own theme.
- **Accessibility is not a place to economize.** Contrast, focus visibility, touch target size, and reduced-motion handling are requirements, not preferences.
- The visual design follows the consulting site's language, at the owner's direction, so both sites read as one practice.

## Data

No change. Nothing about what the site reads or writes moves:

- Visitor analytics, blog content, GitHub activity, contact delivery, and the AI assistant all keep their current sources, destinations, and behavior.
- No new data is collected, and no new personal data is introduced, stored, or transmitted.
- The only assets added to the repository are font files, held outside the publicly served directory.

## Open Questions

- **When is this promoted past `dev`?** The work is built and verified on `dev`. Promotion to `main` is the owner's decision, through a pull request with a recorded approval. Nothing has been pushed.
- **When is the font exposure on the consulting site fixed?** That site serves its display font from a publicly browsable path, which its licence does not permit. Recorded here because it was found during this work; it is a one-file move in a different repository and needs its own change.

The question this document opened with - the licence and provenance of the engraved display face - is answered, and the terms it turned out to carry are recorded under Constraints.

# PRD Phase 2: Full-Width Layout and Top Navigation

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-08-26
- **Status:** Built on `dev` on 2026-09-15 as a full-width landing page. The navigation kept its existing routes, and `/experience` stayed as the full history behind the home page's list

## Problem

Phase 1 changed how the portfolio looks but deliberately left how it is arranged alone. That arrangement is now the thing holding it back.

The site is built as a narrow centre column flanked by up to four sticky rails. The main content is fixed at 440px on the widest screens, so on a 1920px monitor the writing a visitor actually came to read occupies under a quarter of the width while eight widget cards compete for the rest. Everything is a peer: analytics sit at the same visual weight as the work history.

Navigation compounds it. The primary navigation is a floating dock at the bottom of the screen, which is unusual enough that visitors look for a top bar first and do not find one. The consulting site has a conventional fixed top bar, so the two sites still navigate differently even though they now look alike.

The content is also split across more destinations than it needs. Experience lives on its own page holding a list the home page already shows a truncated copy of, so the same history is maintained in two places and a visitor has to leave home to see all of it.

## Users

The same four as Phase 1. This phase matters most to the **prospective client and the recruiter**, who arrive cold, scan once, and leave: they are the ones paying the cost of a 440px column and a navigation bar that is not where they looked.

## What Is Built

- The site fills the screen. Content spans a full-width container with the same bordered construction as the consulting site, instead of a fixed narrow column with rails beside it.
- A conventional fixed top navigation bar carries the whole site: **Home, Projects, Services, Writing, Contact**, plus a distinct entry into the assistant.
- The home page opens with the name and description on the left and an image beside it, and carries the résumé, GitHub, and LinkedIn links directly beneath that description, so the three things a recruiter wants are above the fold.
- Home reads as one scrollable narrative with anchored sections - about, experiences, projects - reachable both from the hero and by deep link.
- The **complete** experience list is on the home page. It is no longer truncated, and it is no longer duplicated on a separate page.
- Every analytics and information card that exists today survives, gathered into one full-width dashboard section on the home page rather than scattered down four rails.
- The assistant becomes its own full-height page laid out like a conversational app, reached from the top bar and from the hero, instead of a small floating panel.

## What Is Not Built

- **No content or copy rewriting.** Sections move and are re-arranged; their words are not rewritten. Same discipline as Phase 1.
- **No change to the résumé data.** The structured data is untouched, and the new navigation is defined in its own module rather than driven from it.
- **No new pages beyond the assistant.** Projects, Services, Writing, and Contact keep their existing pages; only Experience is absorbed into home.
- **No redesign of the visual language.** Phase 1's palette, typography, geometry, and borders carry over unchanged. This phase moves boxes, it does not restyle them.
- **No dark and light theming, no accent colour.** Still black and white.
- **No framework or dependency upgrade**, and no change to any API route, server action, or data source.
- **No responsive rewrite beyond what full width requires.** The layout must work at mobile, tablet, and desktop, but no new breakpoint system is introduced.
- **No mega-menu, no mobile drawer animation library, no scroll-spy library.** Anchor navigation is anchors.

## Success Measure

- On a 1920px display, the main content occupies the full container width rather than a 440px column, and no sticky rail remains.
- Every page's primary navigation is the same fixed top bar, and the floating dock is gone from the codebase.
- The home page lists every work entry the résumé data holds, and no separate experience page remains.
- Every card that exists before this phase still renders after it. None is dropped.
- The hero shows the name, the description, and the résumé, GitHub, and LinkedIn links without scrolling, at desktop and at mobile.
- Clicking a hero anchor scrolls to the matching section, and loading that anchor as a URL directly lands on it.
- The assistant page fills the viewport height, keeps its scroll position at the latest message, and behaves the same as the panel it replaces.
- The production build completes with no new errors, every route still serves, and keyboard focus remains visible throughout.

## Open Questions

- **Does the writing section keep its `/blog` URL, or move to `/writing` to match its label?** Moving is tidier but changes published URLs, so it needs redirects. Owner to decide; the recommendation is to move and redirect, so no existing link breaks.

# PRD Phase 3: One CMS, and a Schema With a History

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-09-06
- **Status:** Approved and built. Supersedes the Google Cloud Storage media CMS described in the version of this phase dated 2026-08-26. Its choice of Sanity was reversed by Phase 4, and Sanity was chosen again by Phase 6, which is the phase that describes the system as it runs.

## Problem

Two kinds of content cost a deploy to change, and the database had no record of its own shape.

Photographs lived in `public/` and were referenced by raw GitHub URLs baked into `src/data/resume.tsx`. Adding one meant committing a binary and waiting for a build. The same was true of every project image and every certificate.

The database had the same problem in reverse. The analytics schema was two `.sql` files at the repository root that contradicted each other, one disabling row-level security and the other enabling it, and which was true depended on which had been pasted into the Supabase console last.

The first version of this phase answered the content half by building a second CMS: an owner-only upload page writing to a Google Cloud Storage bucket, with the file metadata in a Supabase table. That worked, and it was a mistake. The project already had a CMS. Running two meant two authentication paths, two places to look for a file, a service-account key that was the most dangerous secret in the repository, and an upload pipeline of magic-byte checks, re-encoding, and EXIF stripping that Sanity performs on its own.

## Users

- **Naufal Rahfi Anugerah**, the only person who will ever sign in. There is no second editor, no invitation flow, and no role model.
- **Every visitor**, indirectly: they see the images and read the posts.

## What Is Built

- Every image, document, and post is a Sanity document, edited at `/studio`, with no commit, build, or deploy involved.
- One CMS, one sign-in, one place a file can be.
- The schema is a set of ordered migration files applied automatically on a merge to `main`, so what is deployed and what is in the database cannot drift.
- No image is committed to this repository, and the carousels have no fallback content: an empty studio shows an empty frame rather than a picture nobody chose to publish.

## What Is Not Built

- **No second CMS.** The Google Cloud Storage bucket, its upload routes, its media table, and its service-account key are removed. `0004_drop_media.sql` drops the table rather than editing the migration that created it, because migrations are forward-only.
- **No second editor, no roles, no permissions model.** One identity, allowlisted by address.
- **No password.** Authentication into `/admin` is a magic link, so there is no credential to store, leak, phish, or rotate.
- **No upload endpoint of our own.** The studio is one. Writing a second would mean re-implementing validation Sanity already does.
- **No move of the skills lists or the summary.** Everything else left `src/data/resume.tsx`: work, education, leadership, achievements, projects and certificates are documents. What remains in that file is the fallback the query layer returns when Sanity is empty, plus the skills and the social links, which are UI configuration rather than resume content.

## Success Measure

- A photograph can be replaced without a commit, and the site shows the new one without a deploy.
- No image file, and no font file, exists anywhere in this repository.
- The only route that can write to a content store is the one-time migration button, and it rejects an unauthenticated request.
- No access token is present in `localStorage` or `sessionStorage` at any point.
- A migration that fails stops the deploy rather than shipping an app against a half-applied schema.

## Constraints

- **One identity source and one identity key.** Supabase Auth, keyed on its stable user UUID rather than the email address, which can change. No bespoke user or password table.
- **The browser holds an `HttpOnly` cookie and nothing else.** No token in `localStorage` or `sessionStorage`, which would expose it to any XSS on the page.
- **Every `/admin` route requires authentication.** There are no open CMS routes.
- **The Sanity read client never carries a token.** It is imported by modules that reach the browser bundle. The write token lives in a separate client used by one server route.
- **Migrations are forward-only and additive.** Add a column, backfill, and drop in a later migration, never in the same one. A migration that fails aborts the deploy.
- **`main` is the first place a migration runs.** There is no staging branch to rehearse against, a cost the owner accepted. What is pending is read before the merge.

### Photographs are served without authentication

Photographs are public and are served from the CDN without authentication, because a portfolio's photographs are for every visitor and serving them behind authentication would mean no visitor could see them.

They are Sanity assets on Sanity's CDN: server-generated names that cannot be guessed, no directory listing, and nothing executable. The files are public by intent, so the read path needs no authentication.

## Data

**In Supabase Postgres:** visitor analytics only. `counters`, `daily_stats`, and `sessions`. The `media` table is dropped.

**In Sanity:** every image, document, and post, with the bytes and the metadata together.

**Personal data:** the resume contains a name, contact details, and an employment history. It is currently a link to Google Drive held in the resume data, which is a known limitation: replacing it is a commit, and the previous file stays reachable.

## Open Questions

- **Do the skills lists move too?** They are a fixed set of chips rather than something edited weekly, so the cost of a schema may exceed the cost of a commit. Left open deliberately.
- **Should the resume download become a Sanity document?** It would make replacing the CV an upload rather than a commit, which is the same argument that moved everything else.

# PRD Phase 4: A Studio of My Own

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-10-05
- **Status:** Superseded by Phase 6 on 2026-12-06. Kept as the record of why content left Sanity once, and why it came back.

## Problem

Content, files, and the assistant's keys lived in places shaped for someone else's workflow.

- **Posts are not written the way the owner writes.** The owner writes in Markdown, and Sanity's block editor wanted them re-entered.
- **Files had no home.** Images were attached one at a time inside individual documents, with no single place to see every file.
- **Changing the model cost two deploys.** The model name and its key were environment variables in two Vercel projects, named after one provider.
- **Both sites depended on a hosted CMS the owner did not control.** Its plan and its limits bound both.

## What Was Decided

The owner chose a private studio of their own, a FastAPI backend behind both sites, Supabase for the content, and Google Cloud Storage for files, and removed Sanity from both repositories at once. Posts became Markdown, and the model, mail, and storage credentials moved into the studio. None of that runs any more: Phase 5 moved the pieces to other hosts, and Phase 6 retired them.

## What Stayed True

- **Posts are Markdown.** A post's body is Markdown, rendered by the site's own renderer.
- **One store feeds both sites.** `rahfi.pro` and `consulting.rahfi.pro` read the same content, so a change made once shows on both.
- **Crawlers that identify themselves as AI collectors or scraping tools are refused.** Search engines and link previews are not, because the sites are meant to be found and shared.
- **Neither site has an icon.** No favicon is served, and a browser is told not to ask for one.
- **No environment file is read, printed, or copied** by any tool or agent.

# PRD Phase 5: One Cloud Behind Both Sites

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-10-18
- **Status:** Superseded by Phase 6 on 2026-12-06. Kept as the record of what was built between Phase 4 and Phase 6.

## Problem

Four things that were separate products were tangled into two repositories and one site: the backend shared a repository with the portfolio, the studio lived inside one of the two sites it ran, the CV had no place of its own, and the data sat on a hosted database whose plan and limits bound both sites.

## What Was Decided

The owner split the work into four products, each in its own repository: the portfolio, the consulting site, a console, and one backend, and moved the database to a server of their own. Both sites also began to discourage copying: text and pictures resist selection, copying, dragging, and the context menu, except where a visitor types or reads code, and a client that does not behave like a browser is challenged before it reaches either site. The CV became an upload of its own on the profile.

The backend, the console, the server, and the storage bucket are gone as of Phase 6. The repositories of the backend and the console are deleted.

## What Stayed True

- **The CV is a file of its own on the profile.** Replacing it is one upload, and the CV button and the dock read it from there.
- **Both sites discourage copying and challenge bots**, as above. There is no protection against screenshots, and no lock against copying: a scraper driving a real browser still reads every word. Search engines are not challenged. Phase 7 later added a print and Print Screen deterrent, which still prevents nothing.
- **The sites keep the same black, white, and grey design language**, and nothing about what either site shows changed.

# PRD Phase 6: Sanity Behind Both Sites

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-12-06
- **Status:** Approved by the owner, and built on `dev`. It supersedes Phase 4 and Phase 5, and it chooses Sanity again after Phase 3, with the Studio embedded in the portfolio. Amended by the owner on 2026-12-06: the Studio moved to its own origin, `studio.rahfi.pro/studio`, so that no script on `rahfi.pro` can read its sign-in token, and the import reads the Sanity export of 2026-09-06, because the old database server was emptied and switched off and no dump of it survives. Merged to `main` on 2026-12-06, and the import goes into `production` after a backup export.

## Problem

Content, the two assistants, the contact form, and the visitor counts ran on a backend and a console that the owner hosts and keeps alive.

- **The cost is a server and two applications to run.** A FastAPI backend on a Vercel function, a PostgreSQL database on a rented server, a storage bucket, and a console of their own, for one person editing one site and one practice.
- **Every part is something to patch, back up, and keep reachable.** The sites render empty whenever the backend is down, because every page reads its content from it.
- **A hosted CMS does the same job for less.** Sanity edits, stores, versions, and serves images and documents, and the owner already wrote the earlier version of this site on it.

## Users

- **Naufal Rahfi Anugerah**, the only person who signs in to the Studio. Edits both sites' content, posts, and images.
- **Visitors to both sites**, indirectly: they read what the Studio publishes, talk to the assistants, and send a message.

## What Is Built

Once this exists:

- **One Sanity project and dataset hold everything both sites show**: the nineteen content types and the posts, with every image and PDF. The schema and the Studio live in the portfolio only, at `studio.rahfi.pro/studio`. The consulting site reads the same dataset and defines no schema.
- **A post is a Sanity document** with a Markdown body, published with Sanity's own draft and publish. There is no published flag.
- **The portfolio has its own route handlers** for Ashley, the contact form, the visitor counts, and the GitHub card, and the browser calls them at a relative path on its own origin. `/api/content` and `/api/blog` keep serving client components.
- **One Supabase project holds the visitor counts and the rate limiter.** `supabase/schema.sql` is the one file that creates them, safe to run again, and the consulting site calls the same limiter.
- **Every secret is a variable of the site's own Vercel project**, read on the server when a request arrives. A route whose variable is missing answers 503 with a sentence. Only the two Sanity ids carry the `NEXT_PUBLIC_` prefix, because the Studio runs in the browser and both are public by design.
- **The content moves once, from the Sanity export of 2026-09-06 into the existing `production` dataset, after a backup export of it**, with one script the owner runs and Sanity's own import. The import adds the resume edits of 2026-09-22, the hire platforms and the consulting copy the old database was seeded with, and every image in `portfolio-assets` that a document uses, attached to that document, and it removes the duplicated paragraphs from the blog posts. Documents keep their ids from the export, so the references between organizations, roles, and courses survive. The old database is gone with no dump, so anything edited only there after September 2026 is lost.

## What Is Not Built

- **No backend, no console, no database server, and no storage bucket.** The repositories of the backend and the console are deleted, and nothing in the portfolio calls their addresses or reads `BACKEND_URL`.
- **No sign-in of our own.** The Studio's sign-in is Sanity's. There is one editor, no roles, and no invitations.
- **No second copy of the content.** The site has no fallback copy, so an unreachable Sanity renders an empty section and the console says why.
- **No continuous sync with the old system.** Existing content is copied once, and nothing keeps the two in step.
- **No change to what either site shows or how it looks.**
- **No schema in the consulting site**, and no second Studio.

## Success Measure

- A post published in the Studio at `studio.rahfi.pro/studio` is readable at `rahfi.pro/blog` within one minute, with no commit and no deploy.
- A search of the code for `BACKEND_URL` and `cloud.rahfi.pro` finds nothing, and the site has no dependency on either deleted repository.
- After the import, no section that the export of 2026-09-06 or the seeded documents fill is empty, every role and course still shows its organization, and no blog post repeats a paragraph.
- Ashley answers from the resume in Sanity, the contact form sends and rejects a bot, the visitor counter and the GitHub card fill in, and a missing variable answers 503 with a sentence instead of failing the build.
- A request announcing itself as a known AI crawler receives a refusal, and `robots.txt` disallows `/api/` and `/studio`.
- `npx tsc --noEmit` and `npm run lint` pass.

## Constraints

- **Platforms set by the owner:** Sanity for content and files, Supabase for the visitor counts and the rate limiter, and Vercel for hosting, with the portfolio as one Vercel project that deploys `main` only. The reason is cost.
- **The Studio is embedded**, with `next-sanity` and `sanity`, at `/studio` on its own origin, `studio.rahfi.pro`, outside the site's shell, so that no script on `rahfi.pro` can read its sign-in token. The portfolio's one Vercel project serves both hosts and routes by host: `studio.rahfi.pro` serves the Studio only, and `/studio` on any other host, `rahfi.pro/studio` included, redirects there. The site's theme, its copy guard, and its global styles never reach it.
- **The site reads the published perspective only, with no token.** A draft cannot reach a page, and the read client holds no secret. Neither the site nor the import script holds a write token: the import is written by the Sanity CLI the owner signs in to, from a shell.
- **The Supabase `anon` key is a secret held on the server.** It is read on the server only, the browser never receives it, and row-level security and the rate-limit function decide what it may do if it leaks. The limiter stores a SHA-256 digest of a visitor's address, never the address.
- **The import overwrites `production`, after a backup export.** The project's `production` dataset holds documents of September 2026 under the same type names in an older shape, so the owner exports it first, and the import with `--replace` overwrites every document with the same id and creates the rest. Both sites keep reading `production`.
- **No environment file is read, printed, or copied** by any tool or agent, as [[AGENTS.md]] sets out.
- **Both repositories change:** the portfolio, for the Studio, the schema, and the route handlers, and the consulting site, for its own reads and its assistant, against the shared contract.

## Data

- **Sanity:** every document of the nineteen types, every post with its Markdown, and every image and PDF, with the bytes and the metadata together.
- **Supabase Postgres:** the visitor counts, `counters`, `daily_stats`, and `sessions`, and the rate limiter's events.
- **Personal data:** the resume's name, contact details, and employment history, as before.
- **Ashley's questions** go, with up to 12 earlier turns, to the provider that `LLM_BASE_URL` names, currently Ollama Cloud, a third-party processor. Nothing is stored on this site.
- **A contact message** goes by email through the SMTP provider, and is stored nowhere else. Its sender's address appears in that mail.
- **The rate limiter** stores a SHA-256 digest of the visitor's address, which is pseudonymous rather than anonymous. Rows older than a day are deleted on the next rate-limited request, so they can outlive a day.

## Open Questions

- **What does the privacy note say?** The chat and contact pages have none yet. Owner to write one that names the providers, their region, how long they retain messages, and whether they train on them.
- **When is the backup export deleted?** `production-before-import.tar.gz` is the way back if the site is rolled back to the old deployment. Recommended: after both sites have run from the imported content for a week.

# PRD Phase 7: Studio Look and Project Documentation

- **Owner:** Naufal Rahfi Anugerah
- **Date:** 2026-12-07
- **Status:** Approved by the owner, and built on `dev`. It adds to Phase 6: the Studio is re-skinned, a project may carry its own documentation, and both sites discourage screenshots.

## Problem

The owner writes the documentation of a project as a Markdown file, and the site could only show the GitHub README. A private repository had no README to show and no way to say so. The Studio looked like every other Sanity Studio, and offered Releases and Scheduling that nobody uses. A visitor could print or capture a page with no hindrance at all.

## Users

- **Naufal Rahfi Anugerah**, who edits the Studio and writes the documentation.
- **Visitors to both sites**, who read a project or an engagement and its documentation.
- **Prospective clients**, who follow an engagement from the consulting site to read more or to visit the client's own product.

## What Is Built

- **The Studio is pitch black with white text, in Google Sans, and always in its dark scheme.** Danger, warning, and success keep Sanity's own colours. Releases, Scheduling, and scheduled publishing are switched off. Every type, field, and option label is in Title Case.
- **A project gains `documentation`**, a Markdown file dragged into the Studio. When set, the project page shows it instead of the GitHub README, and the README itself is never changed.
- **A project gains `privateRepository`.** It shows a Private tag and hides every source code link and every link to GitHub, and the documentation still shows. A private project with no upload says so and never calls GitHub.
- **A client engagement gains `slug`, `link`, and `documentation`**, which the consulting site reads for its own `/project/[slug]` page.
- **Uploaded documentation is fetched on the server only**, from `cdn.sanity.io/files/<project>/<dataset>/` with only one file name of letters and digits and its extension after it, given up on after five seconds, refused over 1 MB, cached for an hour, and sanitized like a README. A relative image path in it does not resolve.
- **Printing shows one line instead of the page, and the Print Screen key empties the clipboard and blanks the page for about 1.5 seconds**, on both sites and never in the Studio.

## What Is Not Built

- **No protection against a screenshot.** The Snipping Tool and a phone still work, and the deterrent is all that is built.
- **No private storage for documentation.** The file is public, like every asset in the public dataset, so a private project's documentation is private only in that nothing links to the source.
- **No rewrite of the README a project shows.** The upload replaces it on the page and nothing writes to the repository.
- **No change to the content types beyond the fields above**, and no second Studio.

## Success Measure

- A Markdown file dragged into a project in the Studio is the project's documentation on `rahfi.pro/project/<slug>`, and a project with none keeps showing its README.
- A private project shows a Private tag, no source link, and no request to GitHub.
- The Studio stays black and white when the browser asks for a light scheme, and shows no Releases tool.
- A page printed from either site prints one line.
- `npx tsc --noEmit` and `npm run lint` pass.

## Constraints

- **The fetch is allowed from one address only**: `cdn.sanity.io/files/<project>/<dataset>/` for the configured project and dataset, over `https`, with no redirect followed.
- **The Studio's look reaches the Studio only.** The site's theme, its copy guard, and its global styles never touch it, and the screenshot deterrent never mounts there.
- **Nothing confidential goes in the dataset**, because every asset in it is public.

## Data

- **Sanity:** the `documentation` file on a `project` and on a `clientProject`, and the `slug`, `link`, and `privateRepository` fields beside it.
- **No personal data is added.** The documentation is whatever the owner writes, and it is public.

## Open Questions

- **Does a private project need documentation that is not public?** Today the file is public by address. A private dataset or a signed address would change that, at the cost of a token on the site.
