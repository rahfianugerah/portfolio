# Deployment Runbook: Rahfi's Portfolio

> [!important]
> This guide deploys the site only, by hand, on the Vercel project that already serves `rahfi.pro`. Vercel runs the Next application from `main`, so there is no container to build and no server to keep alive between requests. The site holds no server of its own: content lives in Sanity, visitor counts and the rate limiter in Supabase, and everything else is a route handler in this project. The Sanity Studio is served by the same project from its own host, `studio.rahfi.pro`, so that no script on the site can reach the editor's sign-in. The steps are in `README.md` and the intent in `PRD.md`.

**This is a switch, not a first deployment.** Both `main` branches were merged on 2026-12-06, so the live site already runs this code, while `production` still holds the documents of September 2026 in an older shape and the Studio has no host of its own yet. The Cutover section finishes the move in order: the SQL, the content import into `production`, the new variables, the new domain, and a redeploy, with the old variables coming out last.

Target domains: **`rahfi.pro`** (the apex), with `www.rahfi.pro` redirecting to it, both already pointing at this project, and **`studio.rahfi.pro`**, added to the same project by the Cutover. The consulting site is a Vercel project of its own at `consulting.rahfi.pro`, and reads the same Sanity project.

## What Runs Where

| Part | Where | Set up in |
| :- | :- | :- |
| The site and every route handler | This Vercel project, at `rahfi.pro` | This guide |
| The Studio, and nothing else | This Vercel project, at `studio.rahfi.pro/studio`. `rahfi.pro/studio` answers a 307 to it | Steps 3 and 5, and the Cutover |
| Content, posts, images, and PDFs | One Sanity project and dataset, shared with the consulting site | Step 3 below |
| Visitor counts and the rate limiter | One Supabase project, shared with the consulting site | Step 4 below |
| The model, the mail server, reCAPTCHA, and GitHub | Their own providers, through the variables in step 6 | Step 6 below |

## Branch to Environment

| Branch | Holds | Vercel environment | URL |
| :- | :- | :- | :- |
| `main` | The site and the Studio | Production, in this project | `rahfi.pro`, and `studio.rahfi.pro` for the Studio |
| `dev` | The site, where work lands first | None. It is not deployed | |

A change moves one way: `local work > dev > main`, through a pull request with a recorded human approval. Never push directly to `main`.

**Only `main` is deployed.** `vercel.json` sets `git.deploymentEnabled` to `false` for every branch except `main`, so a push to `dev` or to any other branch builds nothing and publishes nothing. Work is reviewed on the local server, and the first deployment a change gets is production.

## What Is Already in the Repository

| File | Purpose |
| :- | :- |
| `vercel.json` | Region, per-branch deployment, and security headers, with a separate set for the studio host |
| `next.config.mjs` | Unoptimized images from `cdn.sanity.io`, and the `/service` redirect |
| `src/proxy.ts` | The crawler gate, then the host rule: on the studio host only the Studio is served, and on every other host `/studio` is a 307 to it. `next dev` serves everything in place |
| `src/lib/studio-host.ts` | The Studio's address and the host rule, with no dependency of its own |
| `src/app/studio/[[...index]]/` | The Studio page, which mounts the Studio only on the studio origin |
| `src/app/robots.ts` | `robots.txt`, with `/api/` and `/studio` disallowed, and everything disallowed on the studio host |
| `supabase/schema.sql` | The visitor counters and the rate limiter. Run it again in Supabase after any change to it, and before deploying code that uses the change |
| `tests/` | `npm test`, which checks the host rule. Run it before a merge |
| `.env.example` | Every variable name. Its values are never committed |

`vercel.json` pins the region to `sin1` (Singapore). Every response carries `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`. A `rahfi.pro` response also carries `X-Frame-Options: SAMEORIGIN` and `X-Robots-Tag: noai, noimageai`, and **no Content-Security-Policy**. A `studio.rahfi.pro` response instead carries `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `X-Robots-Tag: noindex, nofollow, noai, noimageai`, and a Content-Security-Policy of only `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`. The two sets are selected by host and never overlap, so no response carries two `X-Frame-Options` values.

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

1. Use the project the live site already reads, from [sanity.io/manage](https://www.sanity.io/manage), and keep its id. Its `production` dataset is the one both sites read and the import fills, after a backup export.
2. Back up `production` and fill it from the Sanity export, per the Data section of `README.md`. The dataset has to be public, because the site reads without a token.
3. Under **API > CORS origins**, add these. Tick **Allow credentials** for the Studio's origin only:

| Origin | Allow credentials | When |
| :- | :- | :- |
| `https://studio.rahfi.pro` | Yes | Always. It is the only credentialed origin that stays |
| `https://consulting.rahfi.pro` | No | Only if a browser on the consulting site ever calls Sanity. Today none does, per the consulting site's `DEPLOY.md` |
| `http://localhost:3000` | Yes | Only while you work on the Studio locally |
| `https://rahfi.pro` | Yes | Only until Cutover step 9, because a rollback needs it |

**The end state is exactly one credentialed origin, `https://studio.rahfi.pro`**: no wildcard, no `http://localhost:3333`, and `http://localhost:3000` only while you work. Remove `http://localhost:3000` when you finish: every project served on that port shares the browser's storage, so a leftover origin lets another local project reach the Studio's session. A credentialed origin may act as any signed-in editor, which is why the list stays short.

The Studio at `https://studio.rahfi.pro/studio` stays on its sign-in screen, with a CORS error in the browser console, until `https://studio.rahfi.pro` is listed with credentials.

### 4. The Supabase project

Use the Supabase project the live site already uses, open **SQL Editor**, paste the whole of `supabase/schema.sql`, and run it. **It is safe to run while the old site is live**: it only creates what is absent, and it touches nothing the old site uses. The old site's `chat_requests` table and `check_chat_rate_limit` function stay where they are, and **must stay until the new deployment is live**, because the old chatbot calls them. **Run the file again after any change to it, and before deploying the code that uses the change.** Running it again is safe, and changes nothing that already matches. The contact form's `contact_verify` bucket, 10 an hour per address with no ceiling, is such a change: the function refuses an unknown bucket, so until the file has run, every contact submission is turned away. From **Project Settings > API**, copy the project URL and the `anon` key for the next step. The consulting site uses the same project and the same function, so one run of the file covers both.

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

**The Studio's domain is added the same way, in Cutover step 4.** In **Settings > Domains**, add `studio.rahfi.pro` and assign it to **Production**. Never connect it to a Git branch: a branch deployment would serve a build that has not been through the merge. Vercel then shows the `CNAME` target for this project, which is unique to it and shown only there, so the domain comes before the DNS record. At Spaceship, add a `CNAME` with host `studio` and that target, and leave `@`, `www`, and `consulting` alone.

**Delete the `studio` record and the Vercel domain together**, whenever the Studio is rolled back or retired. A `CNAME` left pointing at Vercel for a domain no project holds is a name anyone with a Vercel account could claim.

### 6. Environment variables

Under **Settings > Environment Variables**, or with `vercel env add <NAME> --environment production`, make these changes for **Production**. The CLI then asks for a type: Secret for a secret, Config for the rest. `dev` is not deployed, so there is no preview environment to fill. What each new variable holds, and where its value comes from, is in `.env.example`. A value is never written into a document, and the full variable list is in [[README.md]].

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

**Leave these two as they are.** The import fills `production`, so the dataset name does not change:

| Variable | Value |
| :- | :- |
| `NEXT_PUBLIC_SANITY_DATASET` | Stays `production` |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Unchanged: the same project. Both ids are read at build time as well, so the next build picks up a change to either. In the Cutover that build is step 7 |

**Keep these**, which the new site reads under the same names: `RECAPTCHA_SECRET_KEY` and `GITHUB_TOKEN`.

**Delete these only after the new deployment is confirmed working**, per the verification section below. Until then the old site, and a rollback to it, still read them:

| Variable | Why it goes |
| :- | :- |
| `OLLAMA_API_KEY`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Replaced by `LLM_API_KEY`, `LLM_BASE_URL`, and `LLM_MODEL` |
| `NEXT_PUBLIC_SANITY_API_VERSION` | The version is fixed in the code now |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Replaced by `SUPABASE_URL` and `SUPABASE_ANON_KEY`, which are server only. A `NEXT_PUBLIC_` value is public the moment it ships |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Replaced by `SMTP_USER` and `SMTP_PASSWORD` |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Replaced by `RECAPTCHA_SITE_KEY`, read on the server |

Variables other than the two Sanity ids are read when a request arrives, so changing one takes effect on the next deployment, and a route whose variable is missing answers 503 with a sentence.

**Only the two Sanity ids may carry the `NEXT_PUBLIC_` prefix.** A prefixed value is compiled into the bundle the browser downloads, so a secret given the prefix is public the moment it ships.

### 7. Turn on the firewall's bot rules

Under **Firewall**, **Rules**, **Bot Management**, set **Bot Protection** to **Challenge** and **AI Bots** to **Deny**. Bot Protection serves a JavaScript challenge to a client that does not behave like a browser, and leaves verified search engines such as Google alone. To watch what would be challenged before anyone is, set Bot Protection to **Log** for a day first. This makes scraping harder, not impossible.

## Cutover

Both `main` branches were merged on 2026-12-06 before these steps, so the live builds ran before the import and before the new variables, and `rahfi.pro/studio` already answers a 307 to `https://studio.rahfi.pro/studio`, which does not exist until step 5. The owner's steps, in this order, with the content and the Supabase steps among them:

1. **Supabase: run `supabase/schema.sql`** in the live project, per step 4. The new contact form needs the file to have run.
2. **Sanity: back up `production` and import into it**, per steps 1 to 9 of the Data section of `README.md`. Steps 7 and 8 here replace its step 10. The import carries `--replace`, so the backup export of its step 2 is the way back.
3. **Vercel, portfolio, Production: add the new variables**, per step 6. `NEXT_PUBLIC_SANITY_DATASET` stays `production`, and the old variables stay for now.
4. **Vercel: add the `studio.rahfi.pro` domain** to the portfolio project, for **Production only** and never a Git branch, per step 5. Copy the `CNAME` target Vercel shows.
5. **Spaceship: add the `CNAME` `studio`** with that target. Wait for **Valid Configuration** and the certificate.
6. **Sanity CORS: add `https://studio.rahfi.pro` with Allow credentials**, per step 3: `npx sanity cors add https://studio.rahfi.pro --credentials`.
7. **Redeploy the portfolio's latest production deployment once**, under **Deployments**, the latest, **Redeploy**, because its static pages were built before the import and the variables. Then run the checks in Verification After a Deployment, which include the studio host checks and the security checks. If one fails, promote the previous deployment, per Rollback.
8. **Consulting: set its variables** in the consulting Vercel project, for Production, per step 3 of its `DEPLOY.md`, with `NEXT_PUBLIC_SANITY_DATASET` at `production`. Redeploy its latest production deployment once, and run its Verification After a Deployment. `https://consulting.rahfi.pro/studio/posts` lands on `https://studio.rahfi.pro/studio/posts`.
9. **In the same session, delete `https://rahfi.pro` from Sanity CORS**: `npx sanity cors delete https://rahfi.pro`. The site reads Sanity on the server only, so it needs no origin of its own. Re-add it only with a rollback to the old site, which brings the Studio back to that address.
10. **Clear `rahfi.pro` site data in every browser profile and on every device that ever signed in at `rahfi.pro/studio`**, which removes any leftover `__studio_auth_token_<projectId>` key. Until sign-out is confirmed to revoke the token, any copy not cleared counts as live.

**A redeploy after the import and the variables is what makes the pages show content.** Static pages are rendered during the build, so a build that ran before them shipped every page empty.

**After step 10**, once both sites are confirmed working, delete the old variables listed in step 6. Remove `chat_requests` and `check_chat_rate_limit` from Supabase only after that, and only if the old site will not come back.

## Routine Deployment

Once linked, Vercel builds on every push to `main`.

| Action | Result in this project |
| :- | :- |
| Push to `dev` | Nothing is built or deployed |
| Merge `dev` into `main` | Production deployment, at `rahfi.pro` and `studio.rahfi.pro` |

To deploy manually:

```bash
vercel            # preview
vercel --prod     # production
```

Content, posts, and images are not part of a deployment. A publish in the Studio shows on the site within a minute, with no commit and no build.

## Verification After a Deployment

Use a browser for every check that is not marked otherwise. `curl` is one of the scraping tools the site turns away, and the gate covers `/api` as well, so it receives 403 on every path except `/robots.txt`.

1. Every route returns 200 and shows content: `/`, `/project`, `/blog`, `/experience`, `/contact`, `/chat`. `/service` redirects to `consulting.rahfi.pro/#services`. Content proves the two Sanity ids were set when the site was built.
2. `https://rahfi.pro/studio/structure` lands on `https://studio.rahfi.pro/studio/structure`. The Studio is black with white text, signs in, lists the content types, and has no Releases tool, and a published edit shows on `rahfi.pro` within a minute. A CORS error in the console means `https://studio.rahfi.pro` is not in the project's CORS origins with credentials.
3. `https://studio.rahfi.pro/` lands on `/studio`, and `/api/content`, `/blog`, and `/contact` on that host answer 404.
4. These never show a site page, and the last two never render the Studio on `rahfi.pro`:
   - `https://studio.rahfi.pro/robots.txt.html`
   - `https://studio.rahfi.pro/studio/..%2Fblog`
   - `https://rahfi.pro//studio`
   - `https://rahfi.pro/%73tudio`
5. In DevTools, Network, the Studio document carries `X-Frame-Options: DENY`, the Content-Security-Policy, `Cross-Origin-Opener-Policy: same-origin`, and a `noindex` `X-Robots-Tag`. A `rahfi.pro` page keeps `X-Frame-Options: SAMEORIGIN` and sends no Content-Security-Policy. The console shows no policy violation.
6. In DevTools, Application, `https://rahfi.pro` holds no `__studio_auth_token_` key, and `https://studio.rahfi.pro` holds one once signed in, unless the browser let Sanity use its cookie instead.
7. `/api/blog` and `/api/content` respond. The visitor counter and the GitHub card on the home page fill in, which proves Supabase and the GitHub token work.
8. The assistant answers at `/chat`, which proves the model key and base URL are accepted.
9. One real contact submission succeeds. It proves `supabase/schema.sql` ran, because the `contact_verify` bucket is refused until it has, and that the two reCAPTCHA keys are a pair and the mail values work. The hire platforms beside the form are listed.
10. No icon is served: `/favicon.ico` returns 404 in a browser.
11. A crawler that names itself is refused, `robots.txt` stays readable, and it disallows `/api/` and `/studio`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -A "GPTBot" https://rahfi.pro/
curl -s https://rahfi.pro/robots.txt
```

The first prints `403`. The second lists the AI crawlers under `Disallow: /`.

12. Security headers are present:

```bash
curl -sI https://rahfi.pro/robots.txt | grep -i "strict-transport\|x-frame\|x-content-type\|x-robots-tag"
```

13. A project with an uploaded file shows it as its documentation, and a project marked private shows a Private tag and no source link. Printing a site page, with Ctrl+P, shows one line instead of the page. The Studio prints as usual.

## Rollback

Vercel keeps every deployment. In the dashboard, open **Deployments**, find the last good one, and choose **Promote to Production**. Instant, no rebuild.

To roll back in git as well, revert the merge commit on `main` through a pull request rather than force pushing. `main` is never force pushed.

> [!warning]
> A rollback of this project rolls back the site and nothing else. Promoting the previous deployment brings back the old site only while the old variables and the old `check_chat_rate_limit` still exist, which is why they are deleted last. It also brings the Studio back to `rahfi.pro/studio`, so `https://rahfi.pro` goes back into the CORS origins with credentials, and the `studio` `CNAME` and the `studio.rahfi.pro` Vercel domain are deleted together, because the old build serves every page on any host it is given. The import overwrote the old documents of `production`, so the previous deployment also needs them back: `npx sanity dataset import "$HOME/production-before-import.tar.gz" --dataset production --replace`, from the backup that step 2 of the Data section in `README.md` made. The restore brings back the 127 replaced and 3 deleted documents and leaves the 34 the import created (30 seeds, 3 resume creates, and `profile`), which the old site does not read. The Sanity dataset and the Supabase tables are shared across deployments, and with the consulting site: the content, the posts, the images, and the visitor counts stay as they are. A change to the schema in `src/sanity/schemaTypes/` takes effect in the Studio with the deployment, and documents already saved keep the fields they have.

## Known Gaps

| Gap | Consequence |
| :- | :- |
| There is no rehearsal before production | No `dev` branch is deployed, so a wrong variable first shows in production. A promoted rollback is the safety net |
| The two Sanity ids are read at build time | A build without them succeeds and ships empty pages. The console carries the only warning |
| The Studio needs the CORS origin | Without `https://studio.rahfi.pro` listed with credentials, the Studio loads and cannot sign in |
| The Studio's Content-Security-Policy is partial, and the site sends none | The studio host lacks `default-src 'self'`, and `rahfi.pro` has no policy. A strict nonce-based policy, run as Report-Only first, is required next. Reviewed on 2027-01-06, per the README's Known Limitations |
| Branch protection is not configured on the remote | The promotion path is a convention, not enforced. Set it under **Settings > Branches** on GitHub |
| No CI runs lint or the type check before a merge | Vercel's build failing is the only current signal |
