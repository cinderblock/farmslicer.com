import { defineConfig } from "cf/config";

// The Worker that `cf` deploys. A static site on Workers static assets: no
// Worker script (no "entrypoint"), so every request is an asset request. The
// deploy scripts pass the prerendered site, build/client, as the directory.
//
// `bun run preview` still serves the build with wrangler, from wrangler.jsonc.
// Keep the settings they share in step.
export default defineConfig({
  worker: {
    // The site's Worker, which the ops repo provisions.
    name: "farmslicer-com",
    compatibilityDate: "2026-12-09",
    // The custom domain is managed in the ops repo, not here. Production is
    // served only there; branches get workers.dev Preview URLs.
    workersDev: false,
    previewUrls: true,
    assets: {
      // Unknown paths get build/client/404.html with a 404 status.
      notFoundHandling: "404-page",
      // React Router's URLs have no trailing slash: /about is
      // about/index.html, and /about/ redirects to /about.
      htmlHandling: "drop-trailing-slash",
    },
  },
});
