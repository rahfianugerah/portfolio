# Rahfi's Portfolio

![Next](https://img.shields.io/badge/Next-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Sanity](https://img.shields.io/badge/Sanity-6-F03E2F?logo=sanity&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-2-3FCF8E?logo=supabase&logoColor=white)
![Node](https://img.shields.io/badge/Node-22-5FA04E?logo=nodedotjs&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deploy-000000?logo=vercel&logoColor=white)
![Status](https://img.shields.io/badge/Status-Active-2EA043)
![License](https://img.shields.io/badge/License-Proprietary-750014)

The personal site of Naufal Rahfi Anugerah at [rahfi.pro](https://rahfi.pro): a resume, a project catalogue, a blog, a contact form, and Ashley, an AI assistant that answers questions about the work. **Every piece of content is a Sanity document, edited in a Studio served from its own address, `studio.rahfi.pro`, and the site is the only server there is.**

It exists so that content, the assistant, the contact form, and the visitor counts live in two hosted services and one Vercel project, with no server of its own to patch, back up, or keep alive. Intent is in `PRD.md`, and the Vercel and DNS steps are in `DEPLOY.md`.

## Table of Contents

1. [Setup](#setup)
2. [Usage](#usage)
3. [Configuration](#configuration)
4. [Data](#data)
5. [Project Structure](#project-structure)
6. [Development](#development)
7. [Known Limitations](#known-limitations)
8. [License](#license)

## Setup

Steps 1 and 2 are done on a machine that already has the repository. A returning reader starts at step 3 when the Sanity project and the Supabase project already exist.

**1. Clone and pick a branch.** Two branches hold the site: `main`, which Vercel deploys, and `dev`, where work lands first. A change moves one way, `local work > dev > main`, through a pull request with the owner's approval. Work on `dev` or a branch cut from it.

```bash
git clone https://github.com/rahfianugerah/portfolio.git
cd portfolio
git switch dev
```

**2. Install.** Node 22.18 or newer: `npm test` loads a `.ts` module directly, which Node runs without a flag only from 22.18.

```bash
npm ci
```

**3. The Sanity project.** Create a project at [sanity.io/manage](https://www.sanity.io/manage) and note its project id. The `production` dataset is filled in the Data section below. Then open the project's **API** tab, under **CORS origins**, and add these origins:

| Origin | Allow credentials | Why |
| :- | :- | :- |
| `https://studio.rahfi.pro` | Yes | The Studio in production. It is the only credentialed origin that stays |
| `https://consulting.rahfi.pro` | No | Only if a browser on the consulting site ever calls Sanity. Today none does, per the consulting site's `DEPLOY.md` |
| `http://localhost:3000` | Yes | The Studio running locally signs in with a cookie. Add it only while working on the Studio, and remove it afterwards: every project served on that port shares the browser's storage |

Never add a wildcard origin or `http://localhost:3333`: a credentialed origin may act as any signed-in editor. `https://rahfi.pro` stays only until the Cutover step in `DEPLOY.md` that removes it, and comes back only with a rollback to the old site, because the site itself needs none: it reads Sanity on the server only.

Always use `localhost`, never `127.0.0.1`. Under `next dev` the Studio mounts only on `localhost`: on `127.0.0.1` the page calls `window.location.replace` and sends the browser to `https://studio.rahfi.pro/studio`, the production Studio.

**4. The Supabase project.** Create a project at [supabase.com](https://supabase.com), open **SQL Editor**, paste the whole of `supabase/schema.sql`, and run it. It creates the visitor counters and the rate limiter. It is safe to run again, because every statement is guarded. **Run it again after any change to the file, and before deploying code that uses the change.** The contact form's `contact_verify` bucket is one such change: the function refuses an unknown bucket, so until the file has run, every contact submission is turned away.

**5. Configuration.** Copy the template and fill it in by hand. `.env.local` is gitignored and nobody reads it for you.

```bash
cp .env.example .env.local
```

Set at least `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY`. Each variable, where its value comes from, and whether it is a secret are in the Configuration section.

**6. Start the site.**

```bash
npm run dev
```

The site is at `http://localhost:3000` and the Studio at `http://localhost:3000/studio`. **In `next dev` the Studio stays on `localhost`**, so it needs the `http://localhost:3000` CORS origin from step 3 and nothing else. In production it is `https://studio.rahfi.pro/studio`, and the proxy answers every other address's `/studio` with a 307 to it. **The site starts with an empty dataset and renders every section empty.** The console says which read returned nothing. Fill the dataset with the Data section below, or write documents in the Studio.

## Usage

Open `http://localhost:3000/studio` locally, or `https://studio.rahfi.pro/studio` in production, sign in with the Sanity account that owns the project, create a **Profile**, and publish it. The home page shows it within a minute, because a read is cached for 60 seconds.

The Studio is pitch black with white text, set in Google Sans, and stays in its dark scheme whatever the browser asks for. Its Releases tool, Scheduling, and scheduled publishing are switched off, and every type, field, and option label is in Title Case. Status colours such as danger, warning, and success keep Sanity's defaults.

A project takes four optional settings. **Icon** is a square PNG with no background, 512 pixels or larger, shown in the grid, in the moving names, and on the project page; one that is only readable on white takes a second file in **Icon for Dark Theme**. **Byline** follows the title, such as `by Maharum Group`: with one, the title is set in Inter and the byline in Montserrat. **Documentation** is a Markdown file dragged into the field: when set, the project page shows it instead of the GitHub README, which is never changed. **Private Repository** shows a Private tag and hides every source code link, and the documentation still shows. A private project with no upload says so on its page and never calls GitHub.

A client engagement takes a **Slug**, a **Client Link**, and the same Documentation field. The consulting site reads them for its `/project/[slug]` page.

| Route | What it shows |
| :- | :- |
| `/` | The landing page and the live signals grid |
| `/experience`, `/project`, `/project/[slug]` | The work history, the project catalogue, and one project with its documentation, which is the uploaded file or the repository's README |
| `/blog`, `/blog/[slug]` | Every published post, and one post rendered from its Markdown |
| `/chat` | Ashley, the assistant |
| `/contact` | The contact form and the platforms Rahfi can be hired through |
| `/studio` | The Sanity Studio, where every page's content is edited. In production only `studio.rahfi.pro` serves it, and `rahfi.pro/studio` answers a 307 to that host. On the studio host nothing else is served |

The route handlers the pages call, all on this site:

| Route | Does |
| :- | :- |
| `GET /api/content`, `GET /api/blog` | Reshape the published content for client components |
| `POST /api/assistant/chat` | Streams Ashley's answer from the resume in Sanity |
| `POST /api/contact` | Validates the form, checks reCAPTCHA, and mails the owner |
| `GET /api/analytics` | Returns the visitor numbers and changes nothing |
| `POST /api/analytics` | Counts a visit, once per session, or a project click, from this site only |
| `GET /api/github/stats` | The GitHub card, cached for an hour |

## Configuration

Every variable the project reads. Names only, never a real value. Set them in `.env.local` and, for production, in Vercel. [[AGENTS.md]] sets out how agents handle them. A route whose variable is missing answers 503 with a sentence rather than failing the build.

| Variable | Required | Secret | Description |
| :- | :- | :- | :- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Yes | No | The project id, from sanity.io/manage. Public by design: the Studio runs in the browser |
| `NEXT_PUBLIC_SANITY_DATASET` | Yes | No | The dataset the site reads and the Studio edits |
| `SUPABASE_URL` | Yes | No | Supabase project URL. Server only |
| `SUPABASE_ANON_KEY` | Yes | Yes | Supabase `anon` key. A secret held on the server only: the browser never receives it. Row-level security and the rate-limit function decide what it may do if it leaks |
| `LLM_API_KEY` | For Ashley | Yes | The model provider's key. Without it Ashley answers `The assistant is not configured yet.` |
| `LLM_BASE_URL` | No | No | Any OpenAI-compatible base URL, with or without `/v1`. Default `https://ollama.com/v1` |
| `LLM_MODEL` | No | No | The model name. Default `gpt-oss:120b` |
| `SMTP_USER`, `SMTP_PASSWORD` | For contact | `SMTP_PASSWORD` | The account the contact mail is sent from, and its password. For Gmail, an app password |
| `SMTP_HOST`, `SMTP_PORT` | No | No | The mail server and its STARTTLS port. Defaults `smtp.gmail.com` and `587` |
| `CONTACT_TO` | No | No | Where contact messages arrive. Default `SMTP_USER` |
| `RECAPTCHA_SITE_KEY` | No | No | Read on the server and handed to the contact page. Without it the form keeps its honeypot and its rate limit. Register the production key pair for `rahfi.pro` only. Register a separate pair for `localhost` and put it in `.env.local`, so the production key never accepts a token from a local machine |
| `RECAPTCHA_SECRET_KEY` | No | Yes | Verifies the form's token. Without it the check is skipped. With it set, `RECAPTCHA_SITE_KEY` has to be set too, because a request with no token is refused |
| `GITHUB_TOKEN` | For the GitHub card | Yes | A token with no scopes, to lift GitHub's rate limit |

Only the two Sanity ids carry the `NEXT_PUBLIC_` prefix, because a prefixed value is compiled into the JavaScript the browser downloads. No secret may ever be given it.

## Data

Content moves into Sanity once, with one script the owner runs on their own machine. **Its source is a Sanity export of the old `production` dataset**, `../portfolio-assets/sanity-backup/reset-organization.tar.gz`, taken on 2026-09-06. The old server is switched off and emptied and no database dump survives, so nothing reads `db.rahfi.pro` any more, and the script needs no key and makes no network request. It is not part of the site.

On top of the export, the script adds the resume edits of 2026-09-22 from `scripts/import-data/content-updates.json`, the 7 hire platforms and the consulting copy from `scripts/import-data/seed-documents.json`, and the images in `../portfolio-assets` that `scripts/import-data/asset-map.json` assigns to a document. `github.png` is left out because no document uses it. It removes the paragraphs the export repeats in some posts. **It refuses to write anything when one input is inconsistent**: it prints `Nothing was written.` and the reason, and leaves `--out` as it was.

The import goes into the existing `production` dataset, the one both sites read, and **it overwrites**. `--replace` replaces every document that has the same id as one in the file (127 of the export's 130) and creates the 34 new ones: the seed documents, the resume edits, and the new `profile`. So the dataset is backed up first, in step 2, and the backup is the way back.

1. Sign in to Sanity from this folder.

```bash
npx sanity login
```

2. Back up `production` first, and **stop unless the command prints `backup OK`**: nothing is overwritten before the backup is known to be whole. This archive is what the restore command in `DEPLOY.md` Rollback reads, so keep it until no rollback to the old documents is needed.

```bash
npx sanity dataset export production "$HOME/production-before-import.tar.gz" && echo "backup OK"
```

3. Extract the export into a new folder outside both repositories. `tar` ships with Windows 10 and later. The archive holds one folder, `production-export-2026-09-06t15-37-25-026z`, with `data.ndjson`, `assets.json`, `images/`, and `files/` in it.

```bash
mkdir -p "$HOME/sanity-reset-export"
tar -xzf ../portfolio-assets/sanity-backup/reset-organization.tar.gz -C "$HOME/sanity-reset-export"
```

4. Build the import file. Remove an earlier `sanity-import/content.ndjson` first, so a stale file is never imported. `--export` is the extracted folder and `--assets` the folder of local images. `sanity-import/` is gitignored. The script prints what it did: the documents per type, the resume edits, the seed documents, every image attached and where it came from, the files left out, the duplicated blocks removed per post, the spaces inserted at run-on joins, the project slugs changed, and the drafts dropped. Its last line is `Wrote <n> documents to` the full path of `--out`.

```bash
rm -f sanity-import/content.ndjson
node scripts/import-content.mjs --export "$HOME/sanity-reset-export/production-export-2026-09-06t15-37-25-026z" --assets ../portfolio-assets --out sanity-import/content.ndjson
```

**Import on the machine that built the file, with the extracted export still in place.** The image paths in the NDJSON are absolute `file://` addresses, and the Sanity CLI reads each one from disk while it uploads. On another machine, or after the export folder is deleted, the import fails on the first image.

5. Check that nothing in `production` changed after the export of 2026-09-06 15:37 UTC that the import is built from. The query must print `[]`. Anything it lists was created or edited after 2026-09-06, so `--replace` would overwrite the edit or leave the document behind. Settle each one before importing: its current version is in the step 2 backup, so it can be re-applied in the Studio after the import, or deleted. Skip this check when repeating a half-failed import, because the first run's own documents would be listed.

```bash
npx sanity documents query --dataset production --api-version v2021-06-07 "*[!(_id in path('_.**')) && _updatedAt > '2026-09-06T15:37:25Z']{_id, _type, _updatedAt}"
```

6. The site reads without a token, so `production` has to be public. **On a public dataset anyone can read every published document and list every asset with its URL and original filename**, including assets that only the replaced documents used. Drafts stay private. Review the assets first. The old site read `production` with no token, so it is most likely public already and this step changes nothing. If the second command prints `private`, run the third.

```bash
npx sanity documents query --dataset production --api-version v2021-06-07 "*[_type in ['sanity.imageAsset', 'sanity.fileAsset']]{originalFilename, url}"
npx sanity dataset visibility get production
npx sanity dataset visibility set production public
```

7. Read the summary, then import into `production`. **The command carries `--replace`**, so it overwrites each document that has the same id, and any edit made in the Studio to such a document is lost. **Running the same command again after a half-failed import is safe**, because `--replace` overwrites what the first run wrote. The CLI still accepts the dataset as a second positional argument, and warns that it is deprecated.

```bash
npx sanity dataset import sanity-import/content.ndjson --dataset production --replace
```

8. Delete the three documents of the export that the import does not rewrite: `profile-main`, which the new `profile` replaces, and two drafts that equal their published versions. Nothing references them.

```bash
npx sanity documents delete --dataset production profile-main drafts.education-mercu-buana-university-bachelor-s-degree-of-computer-science drafts.role-leadership-asah-led-by-dicoding-in-association-with-accenture-capstone-project-manager
```

9. Check. The first query prints `161`, and the second prints `1` and also proves that an anonymous read works.

```bash
npx sanity documents query --dataset production --api-version v2021-06-07 "count(*[!(_type in ['sanity.imageAsset', 'sanity.fileAsset']) && !(_id in path('_.**'))])"
npx sanity documents query --dataset production --anonymous "count(*[_type == 'profile'])"
```

If the first query prints more than `161`, a document was made after the check in step 5 came back `[]`. List the documents made since with this query, which leaves out the asset documents, because the 25 images the import uploads carry the import day as `_createdAt`, and decide on each in the Studio. The other imported documents keep a `_createdAt` of 2026-09-06.

```bash
npx sanity documents query --dataset production --api-version v2021-06-07 "*[!(_type in ['sanity.imageAsset', 'sanity.fileAsset']) && !(_id in path('_.**')) && _createdAt > '2026-09-06T15:37:25Z']{_id, _type, _createdAt}"
```

10. Redeploy both Vercel projects once, because their static pages were built before the import. `NEXT_PUBLIC_SANITY_DATASET` stays `production` in both. In the Cutover in `DEPLOY.md`, steps 7 and 8 are those deployments. Open the Studio and check that every type holds what the summary counted.

**Some fields stay empty because no source for them survives.** The CV file and the certificate PDFs, the avatar and the profile logo, every post's cover image, and 5 achievement images. Each certificate keeps its external link, and the CV is a social link. The owner adds any of these in the Studio, from the Google Cloud Storage bucket download that `../docs-vps/REVERT.md` makes before it deletes the bucket.

| Item | Location | Notes |
| :- | :- | :- |
| Content and posts | The Sanity dataset | Edited in the Studio. Nothing is committed |
| Images and PDFs | The Sanity dataset's assets, on `cdn.sanity.io` | Uploaded by the import or in the Studio. No image is committed to this repository |
| Project and engagement documentation | The Sanity dataset's assets, on `cdn.sanity.io/files/<project>/<dataset>/` | A Markdown file uploaded on a `project` or a `clientProject`. `src/lib/documentation.ts` fetches it on the server, only from that address and only one file name of letters and digits with its extension after it, gives up after five seconds, refuses a file over 1 MB, and caches it for an hour. It is sanitized like a README. The consulting site reads the engagement's file the same way |
| Visitor counts and rate limits | Supabase, the tables in `supabase/schema.sql` | Written by the route handlers |
| The Sanity export and the images | `../portfolio-assets` | Outside this repository. The import reads them and writes nothing there |
| The import file | `sanity-import/` | Gitignored. Produced by step 4 and safe to delete after the import |
| The import's inputs | `scripts/import-data/` | Committed: the resume edits, the seed documents, and the image map |

## Project Structure

```text
sanity.config.ts            # The Studio's configuration, with the profile as a singleton
sanity.cli.ts               # The Sanity CLI's project and dataset
next.config.mjs             # Unoptimized images, and the redirects
vercel.json                 # Region, branch deployment, and response headers, with the studio host's own set
supabase/schema.sql         # Visitor counters and the rate limiter, run again after any change
scripts/                    # import-content.mjs and its inputs in import-data/, run by the owner
tests/                      # node --test: the studio host rules, the crawler gate, the documentation fetch, visibleLinks, and the Studio palette
src/
  proxy.ts                  # The crawler gate and the studio host rule
  sanity/                   # The schema, one file of fields and one of the nineteen types, and theme.ts, the Studio's black palette and font
  app/
    layout.tsx              # Fonts and metadata
    robots.ts               # robots.txt, with /api/ and /studio disallowed, and everything on the studio host
    studio/[[...index]]/    # The embedded Studio, outside the site's shell, mounted only on its own origin
    (site)/                 # Home, project, blog, contact, experience, chat
    api/                    # content, blog, assistant, contact, analytics, github
    components/             # Page-level components and the signals widgets
  components/               # Shared components, magicui, ui primitives, and documentation-markdown.tsx, the sanitized Markdown renderer
  data/                     # site.ts and blog.ts
  lib/                      # sanity-read, content, documentation, studio-host, ashley, llm, contact-mail, analytics, crawlers
```

**`src/lib/content.ts` is the only thing that reads documents, and `src/data/blog.ts` the only thing that reads posts.** Both go through `src/lib/sanity-read.ts`, which turns a published Sanity document into the row the pages already used. A client component reads `/api/content` or `/api/blog` instead.

## Development

```bash
npm run dev           # the site and the Studio, on http://localhost:3000
npx tsc --noEmit      # type check, touches nothing
npm run lint          # ESLint
npm test              # node --test on tests/: studio host, crawlers, documentation fetch, visibleLinks, Studio palette
npm run build         # production bundle
```

**Never run `npm run build` while `npm run dev` runs against the same checkout.** Both write to `.next/`, and the build rewrites it under the dev server, which then fails with a 500 and `ENOENT` rename errors in `.next/cache/webpack/`. Verify with the type check, the lint, and `npm test`, which touch nothing in `.next/`.

**The Studio's look is `src/sanity/theme.ts`.** `sanity.config.ts` builds a legacy theme from it, which fixes the Studio to one scheme. A new type, field, or option label is written in Title Case, and its description in sentence case.

A new content type goes in four places: `src/sanity/schemaTypes/documents.ts`, the reader in `src/lib/content.ts`, the `SCHEMA` table in `scripts/import-content.mjs` if it is to be imported, and, when the consulting site reads it, that site's own reader. The schema lives here and only here.

## Known Limitations

- **The site is empty until the dataset is filled.** Every section renders with nothing in it, with no fallback copy, on purpose: a fallback would be a second copy of the content. The console says which read returned nothing.
- **A change shows within a minute, not at once.** Reads are cached for 60 seconds, so a publish in the Studio appears on the next read after that. A draft never appears, because the site reads the published perspective only.
- **Some fields are empty after the import.** The CV file, the certificate PDFs, the avatar, the profile logo, every post's cover image, and 5 achievement images have no source: the old database is gone and the export holds none of them. A certificate keeps its external link, and the CV is a social link. Add any of them in the Studio, from the bucket download that `../docs-vps/REVERT.md` makes.
- **The import runs once, from one machine.** The NDJSON names each image by an absolute path, so the import has to run where the file was built, with the extracted export still in place. It replaces by id, so a second run overwrites every document it carries, and any Studio edit to one of them with it. Run it again only to repair a half-failed import, and back up `production` first.
- **The profile is one document with the fixed id `profile`.** The import gives it that id so the Studio can open it directly. Every other document keeps the id it has in the export, so references between organizations and roles survive.
- **Visitor counts can undercount.** A visit is read, then written, so two simultaneous visits can count as one. A SQL function would make it exact.
- **Each bucket except `contact_verify` also has a ceiling across every visitor.** Over the same one-hour window, `assistant` and `consulting` stop at 300 calls, `contact` at 30, and `analytics` at 3000, however many addresses they come from. It caps what a flood can cost, and it means a flood can lock real visitors out of that bucket until the hour passes. `contact_verify` is spent before the reCAPTCHA check, allows 10 an hour per address, and has no ceiling, so failed requests cannot lock the form for other visitors. The consulting site shares the function, but each bucket is counted separately, so one site's traffic can use up the other's allowance only within a bucket, and `assistant` and `consulting` are different buckets.
- **A flood from many addresses still costs reCAPTCHA assessments.** `contact_verify` allows 10 an hour per address and has no ceiling, so a flood spread over many addresses can trigger any number of assessments, and up to 240 limiter rows per address per day. Accepted, to be reviewed on 2027-01-06.
- **The studio host sends a weaker Content-Security-Policy than it should.** It sends only `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`, with no `default-src 'self'`, because the Studio page is built once and a nonce needs a page rendered per request. A strict nonce-based policy, run as Report-Only first, is the planned follow-up, and it is required, not optional. Accepted until 2027-01-06, when it is reviewed.
- **The site itself sends no Content-Security-Policy.** Moving the Studio off `rahfi.pro` keeps its sign-in token away from a script on the site, but a page there still has no policy of its own. Accepted, to be reviewed on 2027-01-06.
- **The rate limit is a weak control.** The Supabase `anon` key is a secret held on the server, and the browser never receives it. If it leaks, whoever holds it can call the limiter with any key and use up other visitors' allowances. It stops an ordinary visitor from spending a model call, a mail, or a write, not a determined one. Rotate the key if it is ever exposed.
- **The dataset is public, so every file in it is public.** Anyone can list and download every file uploaded in the Studio, including files attached only to drafts and versions that were later replaced. Uploaded documentation is such a file, so a private project's documentation is readable by anyone who has its address. Nothing confidential belongs in the dataset.
- **Uploaded documentation has three limits.** A file over 1 MB, or one the CDN takes more than five seconds to send, is not shown, a relative image path in it does not resolve because there is no repository to resolve it against, so use a full `https` address, and an address outside `cdn.sanity.io/files/<project>/<dataset>/` is ignored.
- **A private repository only hides what the project says.** The Private Repository setting hides every link drawn with the source code icon and every link to `github.com` or a subdomain of it, whatever its icon, and skips the README fetch. A repository address on another host, or written into the description, still shows. **The link stays readable in the public dataset**, so anyone can list it through Sanity's API. A repository whose name must stay secret should have no GitHub link and no `readmeRepo` at all.
- **Ashley's questions leave this site.** A message to Ashley, with up to 12 earlier turns, goes to the provider that `LLM_BASE_URL` names, currently Ollama Cloud, which is a third-party processor.
- **A contact message goes by email.** It is sent through the SMTP provider and stored nowhere else.
- **The rate limit keeps a pseudonym, not nothing.** It stores a SHA-256 digest of the visitor's address, which is pseudonymous rather than anonymous. Rows older than a day are deleted on the next rate-limited request, so a row can outlive a day when no one makes one.
- **There is no privacy note on the chat and contact pages yet.** The owner still has to write one that names the providers, their region, how long they keep messages, and whether they train on them.
- **A screenshot cannot be prevented.** Printing and Save as PDF show one line instead of the page, and the Print Screen key empties the clipboard and blanks the page for about 1.5 seconds. The Snipping Tool, a phone camera, and a browser that refuses the clipboard are not stopped. The Studio is not guarded.
- **Only crawlers that identify themselves are refused.** A scraper that sends a browser's `User-Agent` reads everything a visitor can. `curl` and `wget` are refused too, so use a browser to check a route. Nothing served to the public can be made uncopyable.
- **Images are served at the size they were uploaded.** A large upload weighs on every page that shows it. Sanity's CDN resizes with `?w=` and `?auto=format` if image weight ever shows up in load time.
- **There is no `dev` deployment.** The first deployment a change gets is production, so check a page that shows content as soon as a deployment finishes, and promote the previous one if it fails.
- **Ashley keeps no memory between sessions.** The transcript is in `sessionStorage` and only the last twelve turns are sent back.
- **The GitHub activity graph is decorative.** The squares are randomised, not real contribution data.
- **The test suite covers five things.** `npm test` checks the studio host rules, the crawler gate, the documentation fetch and its address check, `visibleLinks`, and the Studio palette. Page, component, and route regressions are caught by review only.
- **The Studio theme uses `buildLegacyTheme`.** Sanity 6.27.0 marks it deprecated and its next major version removes it, so upgrading Sanity means redoing `src/sanity/theme.ts`.
- **TypeScript and ESLint are held a major behind.** typescript-eslint supports TypeScript up to 6.0, and the React, import, and accessibility plugins in eslint-config-next do not yet run on ESLint 10.

## License

None. This is a personal site, and the code is not offered for reuse: all rights are reserved by Naufal Rahfi Anugerah.
