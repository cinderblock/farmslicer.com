import { test, expect } from "@playwright/test";

// The built site as Workers static assets serves it (`bun run preview`, which
// is `wrangler dev` with wrangler.jsonc and public/_headers).

test("serves the home page with the security headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+/);
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("answers an unknown path with the not-found page and a 404", async ({
  request,
}) => {
  for (const path of ["/nonexistent-page", "/deep/nonexistent-page"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text(), path).toContain("<h1>404</h1>");
  }
});

test("revalidates assets, so a missing one's 404 isn't kept", async ({
  request,
}) => {
  // public/_headers explains why /assets/ isn't cached as immutable.
  const html = await (await request.get("/")).text();
  const asset = html.match(/\/assets\/[^"]+\.js/)?.[0];
  expect(asset).toBeDefined();
  const found = await request.get(asset!);
  expect(found.status()).toBe(200);
  expect(found.headers()["cache-control"]).toContain("max-age=0");
  const etag = found.headers()["etag"];
  expect(etag).toBeTruthy();
  const revalidated = await request.get(asset!, {
    headers: { "If-None-Match": etag! },
  });
  expect(revalidated.status()).toBe(304);

  const missing = await request.get("/assets/does-not-exist.js");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["cache-control"]).not.toContain("immutable");
  expect(missing.headers()["cache-control"]).toContain("max-age=0");
});

test("redirects to URLs without .html or a trailing slash", async ({
  request,
}) => {
  const response = await request.get("/index.html", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers()["location"]!, "http://x").pathname).toBe(
    "/",
  );
});

test("doesn't serve _headers itself", async ({ request }) => {
  expect((await request.get("/_headers")).status()).toBe(404);
});
