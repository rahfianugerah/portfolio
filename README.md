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

The personal site of Naufal Rahfi Anugerah at [rahfi.pro](https://rahfi.pro): a resume, a project catalogue, a blog, a contact form, and Ashley, an AI assistant that answers questions about the work. **Every piece of content is a Sanity document, edited in a Studio embedded at `/studio`, and the site is the only server there is.**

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

**2. Install.** Node 22.12 or newer, which the Studio's tooling requires.

```bash
npm ci
```

**3. The Sanity project.** Create a project at [sanity.io/manage](https://www.sanity.io/manage) and note its project id. The dataset is created in the Data section below. Then open the project's **API** tab, under **CORS origins**, and add these three origins:

| Origin | Allow credentials | Why |
| :- | :- | :- |
| `http://localhost:3000` | Yes | The Studio running locally signs in with a cookie. Add it only while working on the Studio, and remove it afterwards: every project served on that port shares the browser's storage |
| `https://rahfi.pro` | Yes | The Studio in production |
| `https://consulting.rahfi.pro` | No | The consulting site reads the same dataset |

Always use `localhost`, never `127.0.0.1`. A browser treats them as two different sites, so the origin above would not match and the Studio would stay on its sign-in screen.

**4. The Supabase project.** Create a project at [supabase.com](https://supabase.com), open **SQL Editor**, paste the whole of `supabase/schema.sql`, and run it. It creates the visitor counters and the rate limiter. It is safe to run again, because every statement is guarded.

**5. Configuration.** Copy the template and fill it in by hand. `.env.local` is gitignored and nobody reads it for you.

```bash
cp .env.example .env.local
```

Set at least `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY`. Each variable, where its value comes from, and whether it is a secret are in the Configuration section.

**6. Start the site.**

```bash
npm run dev
```

The site is at `http://localhost:3000` and the Studio at `http://localhost:3000/studio`. **The site starts with an empty dataset and renders every section empty.** The console says which read returned nothing. Fill the dataset with the Data section below, or write documents in the Studio.

## Usage

Open `http://localhost:3000/studio`, sign in with the Sanity account that owns the project, create a **Profile**, and publish it. The home page shows it within a minute, because a read is cached for 60 seconds.

| Route | What it shows |
| :- | :- |
| `/` | The landing page and the live signals grid |
| `/experience`, `/project`, `/project/[slug]` | The work history, the project catalogue, and one project |
| `/blog`, `/blog/[slug]` | Every published post, and one post rendered from its Markdown |
| `/chat` | Ashley, the assistant |
| `/contact` | The contact form and the platforms Rahfi can be hired through |
| `/studio` | The Sanity Studio, where every page's content is edited |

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

Every variable the project reads. Names only, never a real value; see [[env.rules.md]]. Set them in `.env.local` and, for production, in Vercel. A route whose variable is missing answers 503 with a sentence rather than failing the build.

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
| `RECAPTCHA_SITE_KEY` | No | No | Read on the server and handed to the contact page. Without it the form keeps its honeypot and its rate limit |
| `RECAPTCHA_SECRET_KEY` | No | Yes | Verifies the form's token. Without it the check is skipped. With it set, `RECAPTCHA_SITE_KEY` has to be set too, because a request with no token is refused |
| `GITHUB_TOKEN` | For the GitHub card | Yes | A token with no scopes, to lift GitHub's rate limit |
| `SANITY_API_WRITE_TOKEN` | Only for `scripts/upload-assets.mjs` | Yes | An Editor token. Set in the shell that runs that script, never in Vercel. The site never reads it |
| `IMPORT_REST_KEY` | Only for `scripts/import-content.mjs` | Yes | The old database's key, sent to its REST address. Set in the shell that runs that script, never in a file or in Vercel. The site never reads it |

Only the two Sanity ids carry the `NEXT_PUBLIC_` prefix, because a prefixed value is compiled into the JavaScript the browser downloads. No secret may ever be given it.

## Data

Content moves from the old database into Sanity once, with two scripts the owner runs. **Do this while the old database still answers over its REST address and before the Google Cloud Storage bucket is deleted**, because the first script reads the database and the import downloads every image from the bucket. Both scripts only read the old system and write a file or upload to the dataset named, and neither is part of the site.

The project's existing `production` dataset still holds the documents of September 2026, under these same type names and in an older shape. `../portfolio-assets/sanity-backup/` holds their exports. Do not import into it: create a new, empty, public dataset instead. The commands below name it `content`.

1. Sign in to Sanity from this folder.

```bash
npx sanity login
```

2. Create the empty public dataset. The site reads without a token, so it has to be public.

```bash
npx sanity dataset create content --visibility public
```

3. Build the import file. `--rest` is the database's REST address, `https://db.rahfi.pro`, and a Supabase project URL works the same way. The key goes in the shell variable `IMPORT_REST_KEY`, the same key the old backend sent in both its `apikey` and `Authorization: Bearer` headers. The script never prints it. `--assets` is the folder of local images. The script matches an image to a local file when exactly one file has the same name, ignoring case, URL escapes, spaces, and underscores, and otherwise keeps the old address. Posts keep their tags. It prints what it did, and which local files nothing used. `sanity-import/` is gitignored.

```bash
export IMPORT_REST_KEY=<the database key>
node scripts/import-content.mjs --rest https://db.rahfi.pro --assets ../portfolio-assets --out sanity-import/content.ndjson
```

4. Read the summary, then import. `--replace` overwrites a document that has the same id, so running this again is safe. The import downloads and uploads each image.

```bash
npx sanity dataset import sanity-import/content.ndjson content --replace
```

5. Upload the images no document uses, so they sit in the dataset for later. Sanity matches by content, so an image the import already uploaded is not stored twice. Set the three variables in the shell, not in `.env.local`, and never paste the token into a file.

```bash
export SANITY_API_WRITE_TOKEN=<an Editor token from sanity.io/manage, API, Tokens>
export NEXT_PUBLIC_SANITY_PROJECT_ID=<the project id>
export NEXT_PUBLIC_SANITY_DATASET=content
node scripts/upload-assets.mjs --assets ../portfolio-assets
```

In PowerShell, set each with `$env:NAME = "value"` instead of `export`.

6. Point the site at the new dataset: set `NEXT_PUBLIC_SANITY_DATASET=content` in `.env.local` and in Vercel, then redeploy. Open `/studio` and check that every type holds what it held before.

| Item | Location | Notes |
| :- | :- | :- |
| Content and posts | The Sanity dataset | Edited in `/studio`. Nothing is committed |
| Images and PDFs | The Sanity dataset's assets, on `cdn.sanity.io` | Uploaded in the Studio. No image is committed to this repository |
| Visitor counts and rate limits | Supabase, the tables in `supabase/schema.sql` | Written by the route handlers |
| The import file | `sanity-import/` | Gitignored. Produced by step 3 and safe to delete afterwards |

## Project Structure

```text
sanity.config.ts            # The Studio's configuration, with the profile as a singleton
sanity.cli.ts               # The Sanity CLI's project and dataset
next.config.mjs             # Unoptimized images, and the /service redirect
vercel.json                 # Region, branch deployment, and response headers
supabase/schema.sql         # Visitor counters and the rate limiter, run once
scripts/                    # import-content.mjs and upload-assets.mjs, run by the owner
src/
  proxy.ts                  # The crawler gate
  sanity/                   # The schema, one file of fields and one of the nineteen types
  app/
    layout.tsx              # Fonts and metadata
    robots.ts               # robots.txt, with /api/ and /studio disallowed
    studio/[[...index]]/    # The embedded Studio, outside the site's shell
    (site)/                 # Home, project, blog, contact, experience, chat
    api/                    # content, blog, assistant, contact, analytics, github
    components/             # Page-level components and the signals widgets
  components/               # Shared components, magicui, ui primitives
  data/                     # site.ts and blog.ts
  lib/                      # sanity-read, content, ashley, llm, contact-mail, analytics, crawlers
```

**`src/lib/content.ts` is the only thing that reads documents, and `src/data/blog.ts` the only thing that reads posts.** Both go through `src/lib/sanity-read.ts`, which turns a published Sanity document into the row the pages already used. A client component reads `/api/content` or `/api/blog` instead.

## Development

```bash
npm run dev           # the site and the Studio, on http://localhost:3000
npx tsc --noEmit      # type check, touches nothing
npm run lint          # ESLint
npm run build         # production bundle
```

**Never run `npm run build` while `npm run dev` runs against the same checkout.** Both write to `.next/`, and the build rewrites it under the dev server, which then fails with a 500 and `ENOENT` rename errors in `.next/cache/webpack/`. Verify with the type check and the lint, which touch nothing.

A new content type goes in four places: `src/sanity/schemaTypes/documents.ts`, the reader in `src/lib/content.ts`, the `SCHEMA` table in `scripts/import-content.mjs` if it is to be imported, and, when the consulting site reads it, that site's own reader. The schema lives here and only here.

## Known Limitations

- **The site is empty until the dataset is filled.** Every section renders with nothing in it, with no fallback copy, on purpose: a fallback would be a second copy of the content. The console says which read returned nothing.
- **A change shows within a minute, not at once.** Reads are cached for 60 seconds, so a publish in the Studio appears on the next read after that. A draft never appears, because the site reads the published perspective only.
- **Images inside a post's Markdown still point at the old bucket.** The Markdown body is plain text, so the import cannot turn those addresses into Sanity assets. The import summary lists each one. Upload the image in the Studio, replace the address in the post, and do it before the bucket is deleted.
- **The profile is one document with the fixed id `profile`.** The import gives it that id so the Studio can open it directly. Every other document keeps its old id, so references between organizations and roles survive.
- **Visitor counts can undercount.** A visit is read, then written, so two simultaneous visits can count as one. A SQL function would make it exact.
- **Each bucket except `contact_verify` also has a ceiling across every visitor.** Over the same one-hour window, `assistant` and `consulting` stop at 300 calls, `contact` at 30, and `analytics` at 3000, however many addresses they come from. It caps what a flood can cost, and it means a flood can lock real visitors out of that bucket until the hour passes. `contact_verify` is spent before the reCAPTCHA check, allows 10 an hour per address, and has no ceiling, so failed requests cannot lock the form for other visitors. The consulting site shares the function, but each bucket is counted separately, so one site's traffic can use up the other's allowance only within a bucket, and `assistant` and `consulting` are different buckets.
- **The Studio shares the site's origin.** Sanity's default sign-in keeps the owner's session token in the browser's localStorage on `rahfi.pro`, so a script injected anywhere on the site could read it. Serving the Studio from its own origin, or adding a Content-Security-Policy, is the owner's open decision.
- **The rate limit is a weak control.** The Supabase `anon` key is a secret held on the server, and the browser never receives it. If it leaks, whoever holds it can call the limiter with any key and use up other visitors' allowances. It stops an ordinary visitor from spending a model call, a mail, or a write, not a determined one. Rotate the key if it is ever exposed.
- **The dataset is public, so every file in it is public.** Anyone can list and download every file uploaded in the Studio, including files attached only to drafts and versions that were later replaced. Nothing confidential belongs in the dataset.
- **Ashley's questions leave this site.** A message to Ashley, with up to 12 earlier turns, goes to the provider that `LLM_BASE_URL` names, currently Ollama Cloud, which is a third-party processor.
- **A contact message goes by email.** It is sent through the SMTP provider and stored nowhere else.
- **The rate limit keeps a pseudonym, not nothing.** It stores a SHA-256 digest of the visitor's address, which is pseudonymous rather than anonymous. Rows older than a day are deleted on the next rate-limited request, so a row can outlive a day when no one makes one.
- **There is no privacy note on the chat and contact pages yet.** The owner still has to write one that names the providers, their region, how long they keep messages, and whether they train on them.
- **Only crawlers that identify themselves are refused.** A scraper that sends a browser's `User-Agent` reads everything a visitor can. `curl` and `wget` are refused too, so use a browser to check a route. Nothing served to the public can be made uncopyable.
- **Images are served at the size they were uploaded.** A large upload weighs on every page that shows it. Sanity's CDN resizes with `?w=` and `?auto=format` if image weight ever shows up in load time.
- **There is no `dev` deployment.** The first deployment a change gets is production, so check a page that shows content as soon as a deployment finishes, and promote the previous one if it fails.
- **Ashley keeps no memory between sessions.** The transcript is in `sessionStorage` and only the last twelve turns are sent back.
- **The GitHub activity graph is decorative.** The squares are randomised, not real contribution data.
- **There is no test suite.** Frontend regressions are caught by review only.
- **TypeScript and ESLint are held a major behind.** typescript-eslint supports TypeScript up to 6.0, and the React, import, and accessibility plugins in eslint-config-next do not yet run on ESLint 10.

## License

None. This is a personal site, and the code is not offered for reuse: all rights are reserved by Naufal Rahfi Anugerah.
