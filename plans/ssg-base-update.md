# farmslicer.com: update to the latest ssg-base

## Goal

Bring farmslicer.com up to date with ssg-base master (`c1faa1f`, then `18c40d7`), adopting what
fits the site and adapting what clashes. Prepare the repo side of moving hosting
from Cloudflare Pages to Workers static assets, without breaking the live Pages
deploy, and write down (not apply) the ops and dashboard steps for the cutover.
Requested 2026-12-10.

## Environment

- Worktree `C:\Users\camer\.t3\worktrees\farmslicer.com\ssg-base-update-2918bddcf4e3dcba`,
  branch `ssg-base-update`, from local `master` (`d95c606`). Public repo.
- Template: `C:\Users\camer\git\Personal Projects\ssg-base` at `18c40d7`
  (read only; `18c40d7` is local, not pushed yet). Its `plans/template-modernization.md`, `image-optimisation.md`,
  and `workers-static-assets.md` explain each change.
- Ops: `C:\Users\camer\git\Personal Projects\ops`, read only here.
- Checks: `bun run fmt:check`, `typecheck`, `build`, `test`, through `srmctl`.

## Decisions already made (don't re-ask)

- Don't change Cloudflare, ops, ssg-base, or the live site. Ask before pushing
  (pushing `master` deploys the live site through Pages).
- No business content in this public repo. The dashboard link below uses
  `<account-id>`, as ssg-base's README does.

## How it deploys today

`ops/cloudflare/config/projects/farmslicer.yaml`: `farmslicer.com` has
`pages: { repo: cinderblock/farmslicer.com, production_branch: master,
build_command: bun run build, build_output_dir: build/client }`. That's a
git-connected Pages project named `farmslicer-com` (ops derives the name from
the repo: `farmslicer.com` → `farmslicer-com`). It builds every push: `master`
to production, other branches to previews (no `preview_deployment_setting`, so
Cloudflare's default, all branches). `www: redirect`; `slicer.farm`,
`slic3r.farm`, and their `www` hosts redirect through ops redirect rules, which
the cutover doesn't touch. `.github/workflows/ci.yml` only checks.

## Adopt / adapt / skip

Adopted as in the template:

- **`.gitattributes` `* text=auto eol=lf`** (`6a285ca`). The
  worktree checked out CRLF and the files are now LF on disk.
- **Dependencies at latest stable**: react-router 8.5, React 19.3, Vite 8.4,
  TypeScript 7.0, Playwright 1.64, oxfmt 0.82 (one release past the
  template's 0.74; no formatting changes), plus vite-imagetools, wrangler, and
  `@types/bun`.
- **`scripts/check-build.ts`** after `react-router build`, unchanged.
- **`pageMeta()`** in `app/site.ts` and typed `Route.MetaFunction`s. The home
  page keeps its own title (`FarmSlicer: <tagline>`) and gains `og:site_name`
  and the og:image size.
- **Vite `resolve.tsconfigPaths`** for the `~/*` alias.
- **`<Picture>`, `app/images.d.ts`, the `?picture` preset, the `img` CSS
  rule**, and the `<Picture>` component tests.
- **Hosting files**: `wrangler.jsonc` (name `farmslicer-com`),
  `public/_headers`, `preview` = `wrangler dev`, `deploy` = `wrangler deploy`,
  `.wrangler/` ignored, the `hosting` Playwright project and
  `tests/hosting.spec.ts` (its `<h1>404</h1>` matches this site's 404 page).
  As of ssg-base `18c40d7`, `_headers` has no year-long `immutable` rule for
  `/assets/*`: a `_headers` rule also covers a missing asset's 404, which a
  page can hit just after a deploy, and the browser would keep it. Assets
  revalidate with an ETag instead (tested: 304 on `If-None-Match`, and the
  404 isn't immutable).
- **CI**: `actions/checkout@v7`, the Playwright report artifact on failure,
  and `--project=hosting`.

Adapted:

- **Theme color**: the template's light/dark pair, with this site's own
  backgrounds (`#f6f8fc` light, `#1a1a2e` dark) instead of one `#1a1a2e`.
- **`scripts/icons.ts`**: without the template's social-card example output.
  Its square apple-touch-icon trick targets `#bg`, which here is the gradient,
  not the tile, so it flattens `:root > rect` instead. PNGs regenerated and
  compared by eye with the old resvg renders: the same images.
- **Picture tests**: the template's home-page `<Picture>` test is dropped (the
  site has no such image).
- **CI comment and README Deployment**: say Pages today, Workers after the
  cutover, rather than the template's Workers-only text.
- **`react-router.config.ts` comment**: names both hosts.
- **Vite `server`** keeps the site's `host: 0.0.0.0` and `allowedHosts`.

Skipped:

- **The template's home page and social-card image**: placeholder content.
- **`<Picture>` on existing images**: the site has no raster images in pages.
  The only `<img>` is the SVG logo, which has `width` and `height`, and the
  build check passes. Nothing to convert.
- **`public/icon-192.png`**: not in the template, and nothing references it
  (no manifest). Left alone; delete it or add a manifest separately.
- **Ports 5173 / 4173**: kept as the template has them (see Findings).

## Merging before the cutover is safe

Merging to `master` makes Pages build the new code. What changes on the live
site, and why it can't break it:

- `wrangler.jsonc` has no `pages_build_output_dir`. Cloudflare's docs say
  such a file is for local development only and Pages doesn't use it as
  config (https://developers.cloudflare.com/pages/functions/wrangler-configuration/,
  "Projects with existing Wrangler file"). They describe a warning, not a
  failure, but only for `wrangler pages deploy`, hence the gate below.
- `public/_headers` lands in `build/client`, and Pages applies it: the
  security headers go live on Pages too (assets keep the default
  revalidating cache). They're the same headers the `hosting` tests check under
  `wrangler dev`, and the site embeds nothing they block.
- `bun run build` now also runs `check-build.ts` and vite-imagetools (sharp).
  The Pages v3 image's default Bun is 1.4.4, the version used here.
- **Gate:** push `ssg-base-update` first (not `master`). Pages builds it as a
  preview (`https://ssg-base-update.farmslicer-com.pages.dev`); merge only if
  that build succeeds and the preview serves `/` 200, `/nonexistent-page` 404,
  and the `_headers` headers.

## Cutover to Workers static assets (not applied)

Precedent: tomsawyerlabs.com moved from Pages to a Worker the same way (ops
`9d50620a` provisioned the worker on a staging hostname, `fc4d2ef1` moved the
apex and tombstoned the Pages project). Ops sync applies deletes before
creates, so the Pages CNAME goes before the Worker custom domain is attached
(a gap of seconds).

### 1. Ops: provision the Worker (no traffic moves) ✅ done

Applied 2026-12-10 7:20 PM PST (03:20Z) as ops `3fae9f35` (approved): CI
"Created worker: farmslicer-com", verify 0 to change. farmslicer.com still
answers 200 from Pages.

In `cloudflare/config/projects/farmslicer.yaml`, after the `farmslicer.com`
entry:

```diff
     - source: 'www.slic3r.farm/*'
       target: 'https://slicer.farm${1}'
+
+# The site's next host: an assets-only Worker (wrangler.jsonc in
+# cinderblock/farmslicer.com), built and deployed by Workers Builds from that
+# repo. ops provisions the empty worker; farmslicer.com moves here from Pages
+# in a later change.
+- worker:
+    name: farmslicer-com
+    external: true
+    provision: true
+
 # Public demo (plans/demo.md in the FarmSlicer repo): where it runs isn't
```

Applied by the ops push (its pre-push dry run should show one create: worker
`farmslicer-com`). The worker answers 503 until its first deploy, and has no
hostname, so nobody sees it.

### 2. GitHub app access

Already in place: Pages builds this repo through the same **Cloudflare Workers
and Pages** app. Nothing to do.

### 3. Dashboard: connect Workers Builds

`https://dash.cloudflare.com/<account-id>/workers/services/view/farmslicer-com/production/settings`,
then **Build**, then **Connect**:

| Setting                                        | Value                               |
| ---------------------------------------------- | ----------------------------------- |
| Git account                                    | `cinderblock`                       |
| Repository                                     | `farmslicer.com`                    |
| Production branch                              | `master`                            |
| Disable builds                                 | off                                 |
| Build command                                  | `bun run build`                     |
| Deploy command                                 | `bunx wrangler deploy`              |
| Previews Base tab: Builds for Preview branches | on                                  |
| Previews Base tab: Preview command             | `bunx wrangler preview`             |
| Advanced: Path (root directory)                | `/`                                 |
| Advanced: API token (dropdown)                 | `Workers Builds - 2026-09-23 01:27` |
| Advanced: Variables                            | none                                |
| Advanced: Build caching                        | on                                  |

Set the Previews Base settings before any branch builds: a branch's Preview
copies them on its first build and keeps them.

### 4. First Worker deploy, checked before traffic moves

Connecting doesn't build. The next push to `master` (merging this branch, once
the gate above passes) builds on both Pages (live) and Workers Builds
(the Worker, still without a hostname). Check it with the ops builds CLI
(`bun builds farmslicer-com` in `ops/cloudflare`) and the commit's
`Workers Builds: farmslicer-com` check run. To see it serve, push any branch:
its Preview URL (`<branch>-farmslicer-com.<subdomain>.workers.dev`) is in the
deploy log; check `/` 200, `/nonexistent-page` 404, and the headers there.

### 5. Ops: move farmslicer.com to the Worker

```diff
 # FarmSlicer: open-source slicer and print-farm manager
 # (github.com/cinderblock/FarmSlicer)
-# Canonical: farmslicer.com, the project site (Cloudflare Pages, repo
-# cinderblock/farmslicer.com). slicer.farm redirects there, and slic3r.farm
-# redirects to slicer.farm.
+# Canonical: farmslicer.com, the project site (repo cinderblock/farmslicer.com),
+# served by the farmslicer-com Worker (Workers static assets) and built and
+# deployed by Workers Builds from that repo; ops provisions the empty worker and
+# attaches the hostname. slicer.farm redirects there, and slic3r.farm redirects
+# to slicer.farm.

 - domain: farmslicer.com
-  pages:
-    repo: cinderblock/farmslicer.com
-    production_branch: master
-    build_command: bun run build
-    build_output_dir: build/client
+  worker:
+    name: farmslicer-com
+    external: true
+    provision: true
   www: redirect
   # Objects, not the string shorthand: slic3r.farm's target isn't this domain.
   redirects:
@@
     - source: 'www.slic3r.farm/*'
       target: 'https://slicer.farm${1}'
-
-# The site's next host: an assets-only Worker (wrangler.jsonc in
-# cinderblock/farmslicer.com), built and deployed by Workers Builds from that
-# repo. ops provisions the empty worker; farmslicer.com moves here from Pages
-# in a later change.
-- worker:
-    name: farmslicer-com
-    external: true
-    provision: true
+
+# The old site's Pages project, replaced by the farmslicer-com Worker above.
+# Drop this entry once it's gone.
+- delete:
+    pages-project: [farmslicer-com]

 # Public demo (plans/demo.md in the FarmSlicer repo): where it runs isn't
```

The pre-push dry run should list deletes of the `farmslicer-com` Pages domain,
its `farmslicer.com` CNAME, and the Pages project (tombstoned, so pushed with
`ALLOW_DELETES=1` after reading them), and one create: the Worker custom
domain. Once the project is gone, a later ops commit drops the `delete:` entry.

Staged 2026-12-13 as ops `16ed4f38` (local only, branch `farmslicer-cutover`
in `C:/Users/camer/.t3/worktrees/ops/farmslicer-worker`, on `origin/master`
`dd55ace6`). Dry run: "1 to create, 0 to update, 3 to delete": `+
worker-domain:farmslicer-com:farmslicer.com`; `- farmslicer-com` (Pages
project), `- farmslicer.com -> farmslicer-com.pages.dev` (Pages domain),
`- CNAME farmslicer.com -> farmslicer-com.pages.dev`.

Applied 2026-12-13 (approved) as ops `ad2b6f87` (rebased; pushed with
`ALLOW_DELETES=1`, same dry run in the pre-push hook). Cloudflare run
49180944421 created the Worker domain and deleted the Pages domain and CNAME,
but the Pages project delete failed (see Findings), so the run failed and
`farmslicer-com` (Pages) still exists. No rerun was needed: the next ops push
(another session's `f072ac95`, Cloudflare run 49181022404) deleted the project
("Deleted pages-project: farmslicer-com"), and its sync-verify found 0 changes.
Ops `05b7c21b` dropped the tombstone, and `30ca0743` logs the ordering bug in
ops `ISSUES.md`.

### 6. Verify, then update this repo ✅ verified 2026-12-13

- `https://farmslicer.com/` 200 with the `_headers` headers;
  `/nonexistent-page` 404 with the not-found page; `/index.html` 307 to `/`
  (Workers; Pages answered 308), `https://www.farmslicer.com/` and
  `https://slicer.farm/` still redirect.
- In this repo: README "Deployment" and the CI comment say Workers only;
  `bun run deploy` now has a Worker.

## Plan / steps

1. [x] `.gitattributes` and an LF checkout.
2. [x] Dependencies to latest.
3. [x] Build check (`scripts/check-build.ts`).
4. [x] Meta: `pageMeta()`, typed `Route.MetaFunction`, theme colours.
5. [x] Image pipeline (`<Picture>`, vite-imagetools, check).
6. [x] Icons script.
7. [x] Hosting files, hosting tests, CI, README. All checks pass: fmt:check,
       typecheck, build (check passed), Playwright 41/41 (chromium, firefox,
       webkit, hosting), and `wrangler deploy --dry-run` (25 files, no bindings).
8. [x] Cutover steps written (above).
9. [x] ssg-base `18c40d7`: dropped the immutable `/assets/*` rule, took the
       revalidation test.
10. [x] Pushed `ssg-base-update` (approved 2026-12-10). Pages built `cdf8587`
        as a preview and the gate passed (see Findings).
11. [x] Merged to `master` as a fast-forward (approved 2026-12-10); Pages
        deploys the live site from it.
12. [x] Cutover steps 1–6. Step 1 (ops `3fae9f35`) and step 3
        (Workers Builds connected 2026-12-11, trigger read back from the API:
        `master`, `bun run build`, `bunx wrangler deploy`, root `/`, token
        `Workers Builds - 2026-09-23 01:27`, caching on) and step 4 (first
        `master` deploy `3e476ca`, probes on the Preview and production
        version URLs, 2026-12-13), step 5 (ops `ad2b6f87`; the Pages project
        went in the next sync) and step 6 (live probes pass; docs `a2988c3`
        on `master` `8372699`, Workers Builds 1646d262 and CI passed) are
        done.
13. [x] Pushed (approved 2026-12-13) ops `05b7c21b` (drop the tombstone; dry
        run 0 changes, Cloudflare run 49183829437 passed) and `30ca0743`
        (ISSUES entry), and the plan to `master` (`c908c3d`, Workers Builds
        and CI passed).

## Findings / gotchas

- The worktree checked out every file CRLF (`core.autocrlf=true`, no
  `.gitattributes`). After adding it, `git rm -r --cached . && git reset --hard`
  (clean worktree) rewrote them LF.
- The template's `scripts/icons.ts` square trick (`#bg { rx: 0 }`) left the
  apple-touch-icon with transparent rounded corners here, because this
  favicon's `#bg` is the gradient. Fixed with `:root > rect`.
- Test ports collide with sibling sessions: every ssg-base site uses 5173 (dev)
  and 4173 (preview), and Playwright's `reuseExistingServer` (on outside CI)
  silently tests whatever already listens there. Another session held 4173
  during this work. Checks here ran with `CI=1` (no reuse; a taken port fails
  loudly) and `--retries=0`. The user's rules also say dev servers shouldn't use
  5173; that's a template-wide change, left for ssg-base.
- The Worker and the Pages project share the name `farmslicer-com`; they're
  separate namespaces (tomsawyerlabs-com had both at once).
- The headers commit's checks: fmt:check, typecheck, build pass; Playwright
  40/41 on noook, all hosting tests included. The one failure, and a later
  rerun's, were webkit dev-server tests timing out with noook at 100% CPU
  ("Test timeout of 30000ms exceeded"; the snapshot shows the 404 heading did
  render). On sentinel, chromium, firefox, and hosting pass 29/29; webkit can't
  launch there ("Host system is missing dependencies to run browsers", system
  packages not installed). Nothing in this commit reaches the dev server.
- Preview gate, 2026-12-10 5:09 PM PST (01:09Z): Pages built `cdf8587`
  ("Deploy successful",
  https://ssg-base-update.farmslicer-com.pages.dev). Probed: `/` 200 with
  og:site_name and both theme colours; `/nonexistent-page` 404 with
  `<h1>404</h1>`; `/index.html` 308 to `/`; favicon, og.png and
  apple-touch-icon 200; the `_headers` security headers present; an asset
  answers `max-age=0, must-revalidate` with an ETag and 304 on
  `If-None-Match`; a missing asset is 404 with `no-store`. So Pages ignores
  `wrangler.jsonc` in Git builds, and the build (with `check-build.ts` and
  sharp) passes there.
- Live, 2026-12-10 7:12 PM PST (03:12Z), `71e6be9` on `master`: the Pages
  check reported only the branch preview at first (both refs were pushed
  together); production followed within a minute. `https://farmslicer.com/`
  200 with og:site_name, both theme colours and the security headers;
  `/nonexistent-page` 404; `/index.html` 308 to `/`; an asset 304 on
  `If-None-Match`; a missing asset 404 with `no-store`. GitHub CI on `master`
  passed (run 48703899376).
- On `farmslicer.com` (not on `pages.dev`) assets answer
  `Cache-Control: public, max-age=14400, must-revalidate`, not `max-age=0`:
  the zone's Browser Cache TTL (4 hours, not set in ops) raises it. Harmless
  for content-hashed files, and a missing asset's 404 stays `no-store`, so it
  doesn't bring back the pinned-404 problem ssg-base `18c40d7` fixed.
- First Worker Preview build, 2026-12-11 (`0c667cc` on `ssg-base-update`,
  build 610ca964): build and the build check passed on Workers Builds, and
  `wrangler preview` uploaded 23 files, but "This Preview deployment has no
  active URLs": `preview_urls: true` in `wrangler.jsonc` only reaches the
  Worker with a `wrangler deploy`, and the provisioned Worker has never had
  one. The first `master` build (step 4) sets it; later branch pushes then get
  a Preview URL.
- First Worker deploy, 2026-12-13 3:07 PM PST (23:07Z), `3e476ca` on `master`
  (approved; plan-only commits), build a72cdbea: `bunx wrangler deploy`
  uploaded the Worker ("No targets deployed", as expected with no hostname and
  `workers_dev: false`), version c5dfbddc. wrangler warned the Worker "was last
  updated via the script API" (ops' empty provision); expected once. Pages, CI,
  and the Workers Builds check all passed; `https://farmslicer.com/` still 200
  from Pages. Pushing the same SHA to `ssg-base-update` started no second
  build, so the Preview needs a new branch commit.
- Worker Preview, `14c4709` on `ssg-base-update` (build 2526fc5f):
  https://ssg-base-update-farmslicer-com.isozilla.workers.dev. `/` 200 with
  og:site_name, both theme colours and the `_headers` headers; `/index.html`
  307 to `/`; icons 200; an asset `max-age=0, must-revalidate` with an ETag
  and 304 on `If-None-Match`. But unknown paths get a bare 9-byte
  `Not found` (404, `text/html`), not the site's 404 page, although the
  Preview deployment's config (read from the Previews API) says
  `not_found_handling: "404-page"`. The production version's own URL
  (https://c5dfbddc-farmslicer-com.isozilla.workers.dev) does it right:
  `/nonexistent-page` 404 with `<h1>404</h1>`, a missing asset 404 with
  `max-age=0, must-revalidate`, `/index.html` 307. So it's the `wrangler
  preview` (open beta) serving path, not this repo; the custom domain will
  serve the production version.
- Ops applies the `- delete: pages-project` before the Pages domain delete in
  the same run, and Cloudflare refuses: "Failed to delete farmslicer-com: 400
  ... code 8000028 ... To delete your project, you must first delete all
  custom domains associated with your pro[ject]". The domain and CNAME deletes
  and the Worker domain create then succeeded, so traffic moved; only the
  project survived, and sync-verify failed on it ("1 to delete"). An ops
  ordering bug (pages-domain deletes should run before pages-project deletes);
  tomsawyerlabs-com probably dodged it by deleting in a later commit.
- Live on the Worker, 2026-12-13 4:00 PM PST (00:00Z): `https://farmslicer.com/`
  200 with og:site_name, both theme colours, and the `_headers` headers;
  `/nonexistent-page` 404 with `<h1>404</h1>`; `/index.html` 307 to `/` (the
  Workers answer; Pages gave 308); an asset 304 on `If-None-Match` and
  `max-age=0, must-revalidate` (the zone's 4-hour Browser Cache TTL no longer
  shows); a missing asset 404 with `max-age=0, must-revalidate`; www,
  slicer.farm, and slic3r.farm 301 as before.

## Open questions

1. ~~Push `ssg-base-update` for the preview gate?~~ Approved and done
   2026-12-10; the gate passed.
2. ~~Then merge to `master`?~~ Approved and merged 2026-12-10.
3. ~~The cutover (ops steps 1 and 5, dashboard step 3)?~~ Approved change by
   change and applied 2026-12-11 to 2026-12-13, except the Pages project
   delete.
4. ~~Rerun ops Cloudflare run 49180944421?~~ Approved, then not needed: the
   next ops sync deleted the project.
5. ~~Push the docs commit to `master`?~~ Approved and pushed (`8372699`).
6. ~~Push the ops cleanup and this plan to `master`?~~ Approved and pushed
   2026-12-13.
