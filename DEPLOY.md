# Deployment Runbook: Rahfi's Portfolio

> [!important]
> This guide deploys the site only, by hand, on the Vercel project that already serves `rahfi.pro`. Vercel runs the Next application from `main`, so there is no container to build and no server to keep alive between requests. The site holds no server of its own: content lives in Sanity, visitor counts and the rate limiter in Supabase, and everything else is a route handler in this project. The steps are in `README.md` and the intent in `PRD.md`.

**This is a switch, not a first deployment.** The project is live today and serves the old `main` branch: a Sanity Studio on the old `production` dataset, Supabase for visitor counts, and `check_chat_rate_limit` for its chatbot. Merging this work into `main` replaces that site, so the new variables, the new dataset, and the new SQL go in first, and the old ones come out last.

Target domain: **`rahfi.pro`** (the apex), with `www.rahfi.pro` redirecting to it, both already pointing at this project. The consulting site is a Vercel project of its own at `consulting.rahfi.pro`, and reads the same Sanity project.

## What Runs Where

| Part | Where | Set up in |
| :- | :- | :- |
| The site, the Studio at `/studio`, and every route handler | This Vercel project | This guide |
| Content, posts, images, and PDFs | One Sanity project and dataset, shared with the consulting site | Step 3 below |
| Visitor counts and the rate limiter | One Supabase project, shared with the consulting site | Step 4 below |
| The model, the mail server, reCAPTCHA, and GitHub | Their own providers, through the variables in step 6 | Step 6 below |

## Branch to Environment

| Branch | Holds | Vercel environment | URL |
| :- | :- | :- | :- |
| `main` | The site | Production, in this project | `rahfi.pro` |
| `dev` | The site, where work lands first | None. It is not deployed | |

A change moves one way: `local work > dev > main`, through a pull request with a recorded human approval. Never push directly to `main`.

**Only `main` is deployed.** `vercel.json` sets `git.deploymentEnabled` to `false` for `dev`, so a push to `dev` builds nothing and publishes nothing. Work is reviewed on the local server, and the first deployment a change gets is production.

## What Is Already in the Repository

| File | Purpose |
| :- | :- |
| `vercel.json` | Region, per-branch deployment, and security headers. Nothing in it needs a change for the Studio |
| `next.config.mjs` | Unoptimized images from `cdn.sanity.io`, and the `/service` redirect |
| `src/proxy.ts` | The crawler gate, which lets a browser reach `/studio` and every route |
| `src/app/robots.ts` | `robots.txt`, with `/api/` and `/studio` disallowed |
| `supabase/schema.sql` | The visitor counters and the rate limiter, run once in Supabase |
| `.env.example` | Every variable name. Its values are never committed |

`vercel.json` pins the region to `sin1` (Singapore) and sets `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `X-Robots-Tag: noai, noimageai` on every response. The Studio runs under all of them: it does not frame itself, it asks for no camera, microphone, or location, and no Content-Security-Policy is set.

## First-Time Setup

> [!warning]
> Every step below needs an authenticated session. Run them yourself; they cannot be run on your behalf, and no secret should ever be pasted into a chat.

### 1. Authenticate

```bash
vercel login
```

### 2. Link the repository

From the root of this checkout:

```bash
vercel link
```

Choose the scope, then select the existing project for `rahfi.pro`. This writes `.vercel/`, which is gitignored. In the dashboard, under **Settings > General**, set the Node.js version to 22.x: Sanity's tooling needs 22.12 or newer. Under **Settings > Git**, set the production branch to `main`. Without it Vercel treats its own default as production and a push to the wrong branch goes live.

### 3. The Sanity project

1. Use the project the live site already reads, from [sanity.io/manage](https://www.sanity.io/manage), and keep its id. Its `production` dataset holds the old documents and stays untouched.
2. Create the dataset and fill it, per the Data section of `README.md`. The dataset has to be public, because the site reads without a token.
3. Under **API > CORS origins**, add these three. Tick **Allow credentials** for the first two, which are the Studio's origins:

| Origin | Allow credentials |
| :- | :- |
| `http://localhost:3000` | Yes |
| `https://rahfi.pro` | Yes |
| `https://consulting.rahfi.pro` | No |

Add `http://localhost:3000` with credentials only while you work on the Studio locally, and remove it when you finish: every project served on that port shares the browser's storage, so a leftover origin lets another local project reach the Studio's session.

The Studio at `https://rahfi.pro/studio` stays on its sign-in screen, with a CORS error in the browser console, until `https://rahfi.pro` is listed.

### 4. The Supabase project

Use the Supabase project the live site already uses, open **SQL Editor**, paste the whole of `supabase/schema.sql`, and run it. **It is safe to run while the old site is live**: it only creates what is absent, and it touches nothing the old site uses. The old site's `chat_requests` table and `check_chat_rate_limit` function stay where they are, and **must stay until the new deployment is live**, because the old chatbot calls them. Run the file again after any change to it, and before deploying the code that uses the change. Running it again is safe, and changes nothing that already matches. From **Project Settings > API**, copy the project URL and the `anon` key for the next step. The consulting site uses the same project and the same function, so one run of the file covers both.

### 5. Add the domain

**The live site already answers at `rahfi.pro`, so this step is done unless the domain has been removed from the project.** The commands and the records are here for that case.

```bash
vercel domains add rahfi.pro
vercel domains add www.rahfi.pro
```

Under **Settings > Domains**, assign `rahfi.pro` to **Production** and redirect `www.rahfi.pro` to it. Vercel then shows the DNS records it wants. **Use the exact values Vercel shows for your project**, which are the ones to enter; the table is the shape to expect, and Vercel may show a different address or a project-specific target.

At the registrar, Spaceship, open the domain's **DNS records** and add:

| Host | Type | Value |
| :- | :- | :- |
| `@` (the apex, `rahfi.pro`) | `A` | The address Vercel shows for the apex |
| `www` | `CNAME` | The target Vercel shows for `www` |

Delete any existing `A`, `AAAA`, or `CNAME` record on those two hosts first, because a host cannot hold two conflicting records. The `consulting` record is a different project's and stays as it is. Vercel shows **Valid Configuration** beside each domain once DNS has propagated, which can take from minutes to a few hours.

### 6. Environment variables

Under **Settings > Environment Variables**, or with `vercel env add <NAME> production`, make these changes for **Production**. `dev` is not deployed, so there is no preview environment to fill. What each new variable holds, and where its value comes from, is in `.env.example`. A value is never written into a document, per [[env.rules.md]].

**Add these first, before the merge.** The old site ignores names it does not read, so adding them changes nothing it does.

| Variable | Secret | Notes |
| :- | :- | :- |
| `SUPABASE_URL` | No | The same project as the old `NEXT_PUBLIC_SUPABASE_URL`. Server only |
| `SUPABASE_ANON_KEY` | Yes | The same key as the old `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Server only |
| `LLM_API_KEY` | Yes | The value of the old `OLLAMA_API_KEY`. Without it Ashley answers `The assistant is not configured yet.` |
| `LLM_BASE_URL` | No | The value of the old `OLLAMA_BASE_URL`. Default `https://ollama.com/v1` |
| `LLM_MODEL` | No | The value of the old `OLLAMA_MODEL`. Default `gpt-oss:120b` |
| `SMTP_HOST` | No | Default `smtp.gmail.com` |
| `SMTP_PORT` | No | Default `587`, over STARTTLS |
| `SMTP_USER` | No | The value of the old `GMAIL_USER` |
| `SMTP_PASSWORD` | Yes | The value of the old `GMAIL_APP_PASSWORD`, an app password |
| `CONTACT_TO` | No | Default `SMTP_USER` |
| `RECAPTCHA_SITE_KEY` | No | The value of the old `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`. Read on the server and handed to the contact page. Set it whenever `RECAPTCHA_SECRET_KEY` is set |

**Change these two** when the new dataset exists, in the same step as the merge:

| Variable | Change |
| :- | :- |
| `NEXT_PUBLIC_SANITY_DATASET` | From the old `production` to the new dataset, `content` in the README |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Unchanged: the same project. Both ids are read at build time as well, so redeploy after changing either |

**Keep these**, which the new site reads under the same names: `RECAPTCHA_SECRET_KEY` and `GITHUB_TOKEN`.

**Delete these only after the new deployment is confirmed working**, per the verification section below. Until then the old site, and a rollback to it, still read them:

| Variable | Why it goes |
| :- | :- |
| `OLLAMA_API_KEY`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Replaced by `LLM_API_KEY`, `LLM_BASE_URL`, and `LLM_MODEL` |
| `NEXT_PUBLIC_SANITY_API_VERSION` | The version is fixed in the code now |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Replaced by `SUPABASE_URL` and `SUPABASE_ANON_KEY`, which are server only. A `NEXT_PUBLIC_` value is public the moment it ships |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Replaced by `SMTP_USER` and `SMTP_PASSWORD` |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Replaced by `RECAPTCHA_SITE_KEY`, read on the server |

**`SANITY_API_WRITE_TOKEN` and `IMPORT_REST_KEY` are not set in Vercel.** Only the two import scripts read them, from the owner's shell. The site never does.

Variables other than the two Sanity ids are read when a request arrives, so changing one takes effect on the next deployment, and a route whose variable is missing answers 503 with a sentence.

**Only the two Sanity ids may carry the `NEXT_PUBLIC_` prefix.** A prefixed value is compiled into the bundle the browser downloads, so a secret given the prefix is public the moment it ships.

### 7. Turn on the firewall's bot rules

Under **Firewall**, **Rules**, **Bot Management**, set **Bot Protection** to **Challenge** and **AI Bots** to **Deny**. Bot Protection serves a JavaScript challenge to a client that does not behave like a browser, and leaves verified search engines such as Google alone. To watch what would be challenged before anyone is, set Bot Protection to **Log** for a day first. This makes scraping harder, not impossible.

## The First Run, in Order

1. **Run `supabase/schema.sql`** in the live Supabase project, per step 4. The old site keeps working.
2. **Create the Sanity CORS origins and the new dataset**, per step 3, and fill it with the migration in the Data section of `README.md`. Run the import while the old database still answers over its REST address.
3. **Add the new variables** and change `NEXT_PUBLIC_SANITY_DATASET`, per step 6. Do not delete the old ones.
4. **Merge `dev` into `main`.** The new site builds and replaces the old one.
5. **Verify the deployment**, per the section below. If it fails, promote the previous deployment, which still has its old variables.
6. **Delete the old variables**, per step 6, once the new deployment is confirmed working. Remove `chat_requests` and `check_chat_rate_limit` from Supabase only after that, and only if the old site will not come back.

**Step 3 has to come before step 4.** Static pages are rendered during the build, so a build that runs before the new dataset is named ships every page empty, and the project has to be deployed again after it is set.

## Routine Deployment

Once linked, Vercel builds on every push to `main`.

| Action | Result in this project |
| :- | :- |
| Push to `dev` | Nothing is built or deployed |
| Merge `dev` into `main` | Production deployment, at `rahfi.pro` |

To deploy manually:

```bash
vercel            # preview
vercel --prod     # production
```

Content, posts, and images are not part of a deployment. A publish in the Studio shows on the site within a minute, with no commit and no build.

## Verification After a Deployment

Use a browser for every check that is not marked otherwise. `curl` is one of the scraping tools the site turns away, and the gate covers `/api` as well, so it receives 403 on every path except `/robots.txt`.

1. Every route returns 200 and shows content: `/`, `/project`, `/blog`, `/experience`, `/contact`, `/chat`. `/service` redirects to `consulting.rahfi.pro/#services`. Content proves the two Sanity ids were set when the site was built.
2. `/studio` opens the Sanity Studio and, after signing in, lists the content types. A CORS error in the console means `https://rahfi.pro` is not in the project's CORS origins with credentials.
3. `/api/blog` and `/api/content` respond. The visitor counter and the GitHub card on the home page fill in, which proves Supabase and the GitHub token work.
4. The assistant answers at `/chat`, which proves the model key and base URL are accepted.
5. The contact form sends, which proves the two reCAPTCHA keys are a pair and the mail values work. The hire platforms beside it are listed.
6. No icon is served: `/favicon.ico` returns 404 in a browser.
7. A crawler that names itself is refused, `robots.txt` stays readable, and it disallows `/api/` and `/studio`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -A "GPTBot" https://rahfi.pro/
curl -s https://rahfi.pro/robots.txt
```

The first prints `403`. The second lists the AI crawlers under `Disallow: /`.

8. Security headers are present:

```bash
curl -sI https://rahfi.pro/robots.txt | grep -i "strict-transport\|x-frame\|x-content-type\|x-robots-tag"
```

## Rollback

Vercel keeps every deployment. In the dashboard, open **Deployments**, find the last good one, and choose **Promote to Production**. Instant, no rebuild.

To roll back in git as well, revert the merge commit on `main` through a pull request rather than force pushing. `main` is never force pushed.

> [!warning]
> A rollback of this project rolls back the site and nothing else. Promoting the previous deployment brings back the old site only while the old variables and the old `check_chat_rate_limit` still exist, which is why they are deleted last. The Sanity dataset and the Supabase tables are shared across deployments, and with the consulting site: the content, the posts, the images, and the visitor counts stay as they are. A change to the schema in `src/sanity/schemaTypes/` takes effect in the Studio with the deployment, and documents already saved keep the fields they have.

## Known Gaps

| Gap | Consequence |
| :- | :- |
| There is no rehearsal before production | No `dev` branch is deployed, so a wrong variable first shows in production. A promoted rollback is the safety net |
| The two Sanity ids are read at build time | A build without them succeeds and ships empty pages. The console carries the only warning |
| The Studio needs the CORS origin | Without `https://rahfi.pro` listed with credentials, `/studio` loads and cannot sign in |
| Branch protection is not configured on the remote | The promotion path is a convention, not enforced. Set it under **Settings > Branches** on GitHub |
| No CI runs lint or the type check before a merge | Vercel's build failing is the only current signal |
