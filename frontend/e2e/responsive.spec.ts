import { expect, test } from "@playwright/test";

const ROUTES = [
  { name: "home", path: "/" },
  { name: "search", path: "/search" },
  { name: "data-platform", path: "/data-platform" },
  { name: "dashboard", path: "/dashboard" },
  { name: "landing", path: "/landing" },
  { name: "pricing", path: "/pricing" },
  { name: "status", path: "/status" },
] as const;

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`responsive layout (${vp.name} ${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const route of ROUTES) {
      test(`${route.name} renders without horizontal overflow`, async ({ page }) => {
        await page.route(/https?:\/\/(pavanbadempet-movie-rec-api\.hf\.space|localhost:8000|127\.0\.0\.1:8000)\//, async (req) => {
          const url = req.request().url();
          if (url.includes("/health")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "healthy", movie_count: 75253, mode: "pure-rust" }),
            });
          }
          if (url.includes("/movies/showcase") || url.includes("/movies/latest")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify([
                {
                  id: 550,
                  title: "Fight Club",
                  overview: "An insomniac office worker forms an underground club.",
                  genres: "Drama|Thriller",
                  release_date: "1999-10-15",
                  vote_average: 8.4,
                },
              ]),
            });
          }
          if (url.includes("/movies/titles")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify([{ id: 550, title: "Fight Club (1999)" }]),
            });
          }
          if (url.includes("/v1/platform/slo")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "ok", p95_latency_ms: 4.2, error_rate: 0 }),
            });
          }
          if (url.includes("/v1/platform/status")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "ready", movie_count: 75253 }),
            });
          }
          if (url.includes("/v1/platform/readiness")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "ready", strict: true, components: [] }),
            });
          }
          if (url.includes("/v1/artifacts/health")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "ready", checks: {}, errors: [] }),
            });
          }
          if (url.includes("/v1/evaluation/semantic-benchmark")) {
            return req.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ status: "ok", metrics: { hit_rate_at_k: 0.988 } }),
            });
          }
          return req.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([]),
          });
        });

        await page.goto(route.path, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.body.innerText.trim().length > 20, undefined, {
          timeout: 10_000,
        });
        await page.waitForLoadState("networkidle").catch(() => {});

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          bodyLen: document.body.innerText.trim().length,
        }));

        expect(metrics.bodyLen).toBeGreaterThan(20);
        expect(
          metrics.scrollWidth,
          `${route.name} (${vp.name}) overflowed horizontally: ${metrics.scrollWidth}px > ${metrics.clientWidth}px`,
        ).toBeLessThanOrEqual(metrics.clientWidth + 1);
      });
    }
  });
}
