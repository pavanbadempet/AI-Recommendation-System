import type { components } from "../generated/schema";
import { createAppQueryClient, queryClient, queryKeys } from "../lib/queryClient";
import {
  artifactHealthSchema,
  healthResponseSchema,
  movieTitleListSchema,
  movieTitleSchema,
  platformReadinessSchema,
  platformStatusSchema,
  safeValidate,
  semanticBenchmarkSchema,
  sloResponseSchema,
} from "../lib/schemas";
import { initWebVitals, toWebVitalSample, type WebVitalSample } from "../lib/webVitals";

const vitalCallbacks: Record<string, ((metric: { name: string; value: number; rating: string; id: string }) => void) | undefined> = {};

vi.mock("web-vitals", () => ({
  onCLS: (cb: (metric: { name: string; value: number; rating: string; id: string }) => void) => {
    vitalCallbacks.CLS = cb;
  },
  onFCP: (cb: (metric: { name: string; value: number; rating: string; id: string }) => void) => {
    vitalCallbacks.FCP = cb;
  },
  onINP: (cb: (metric: { name: string; value: number; rating: string; id: string }) => void) => {
    vitalCallbacks.INP = cb;
  },
  onLCP: (cb: (metric: { name: string; value: number; rating: string; id: string }) => void) => {
    vitalCallbacks.LCP = cb;
  },
  onTTFB: (cb: (metric: { name: string; value: number; rating: string; id: string }) => void) => {
    vitalCallbacks.TTFB = cb;
  },
}));

describe("queryClient & queryKeys", () => {
  it("configures sensible caching defaults and produces stable query keys", () => {
    const fresh = createAppQueryClient();
    const defaults = fresh.getDefaultOptions().queries;
    expect(defaults?.staleTime).toBe(60_000);
    expect(defaults?.gcTime).toBe(5 * 60_000);
    expect(defaults?.retry).toBe(1);
    expect(defaults?.refetchOnWindowFocus).toBe(false);
    expect(fresh.getDefaultOptions().mutations?.retry).toBe(0);
    expect(queryClient).toBeDefined();

    expect(queryKeys.health()).toEqual(["health"]);
    expect(queryKeys.slo()).toEqual(["platform", "slo"]);
    expect(queryKeys.platformStatus()).toEqual(["platform", "status"]);
    expect(queryKeys.readiness()).toEqual(["platform", "readiness", true, 10]);
    expect(queryKeys.readiness(false, 5)).toEqual(["platform", "readiness", false, 5]);
    expect(queryKeys.artifactHealth()).toEqual(["artifacts", "health"]);
    expect(queryKeys.semanticBenchmark()).toEqual(["evaluation", "semantic-benchmark", 10]);
    expect(queryKeys.semanticBenchmark(20)).toEqual(["evaluation", "semantic-benchmark", 20]);
    expect(queryKeys.titles(5000)).toEqual(["movies", "titles", 5000]);
    expect(queryKeys.showcase(12)).toEqual(["movies", "showcase", 12]);
    expect(queryKeys.movie(550)).toEqual(["movie", 550]);
    expect(queryKeys.recommendations(550, 5)).toEqual(["recommendations", 550, 5]);
    expect(queryKeys.search("semantic", "heist")).toEqual(["search", "semantic", "heist"]);
  });
});

describe("zod boundary schemas aligned with Rust OpenAPI", () => {
  it("validates generated OpenAPI HealthResponse shape", () => {
    const health: components["schemas"]["HealthResponse"] = {
      status: "healthy",
      movie_count: 75253,
      version: "0.1.0",
      app_version: "0.1.0",
      mode: "pure-rust",
      timestamp: "2027-01-02T00:00:00Z",
      serving_tier: "tier1",
      tier_selection_reason: "precomputed_vectors",
      uptime_seconds: 120,
    };

    const ok = safeValidate(healthResponseSchema, health, "health");
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.movie_count).toBe(75253);
    }

    const bad = safeValidate(healthResponseSchema, { status: "healthy", movie_count: -1 }, "health");
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.issues[0]).toContain("health.movie_count");
    }

    const rootBad = safeValidate(healthResponseSchema, "not-an-object", "health");
    expect(rootBad.ok).toBe(false);
    if (!rootBad.ok) {
      expect(rootBad.issues[0]).toMatch(/^health:/);
    }
  });

  it("validates PlatformStatus, SloResponse, and MovieTitleEntry payloads", () => {
    expect(
      safeValidate(
        platformStatusSchema,
        {
          status: "ready",
          tenant_id: "nova",
          catalog_id: "movies",
          movie_count: 75253,
          capabilities: ["hybrid_search"],
        },
        "platformStatus",
      ).ok,
    ).toBe(true);

    expect(
      safeValidate(
        sloResponseSchema,
        { p95_latency_ms: 4.2, error_rate: 0, extra_field: true },
        "slo",
      ).ok,
    ).toBe(true);

    expect(
      safeValidate(
        movieTitleSchema,
        { id: 550, title: "Fight Club", genres: ["Drama", "Thriller"] },
        "movieTitle",
      ).ok,
    ).toBe(true);

    expect(
      safeValidate(
        movieTitleSchema,
        { id: 550, title: "Fight Club", genres: "Drama|Thriller" },
        "movieTitle",
      ).ok,
    ).toBe(true);

    expect(
      safeValidate(
        platformReadinessSchema,
        {
          status: "ready",
          strict: true,
          tenant_id: "production",
          catalog_id: "tmdb-movielens-lakehouse",
          k: 10,
          summary: { component_count: 6, ok_count: 6, required_count: 6, failed_required_count: 0 },
          components: [{ name: "Rust SIMD Vector Engine", required: true, status: "ok", summary: "ok" }],
        },
        "platformReadiness",
      ).ok,
    ).toBe(true);
    expect(safeValidate(platformReadinessSchema, { status: 123 }, "platformReadiness").ok).toBe(false);

    expect(
      safeValidate(
        artifactHealthSchema,
        {
          status: "ready",
          row_counts: { movies: 75253, movie_ids: 75253, semantic_twins: 75253 },
          checks: { cosine_normalized: true },
          semantic_summary: { row_count: 75253, avg_confidence: 0.942, coverage: { Action: 0.95 } },
          errors: [],
        },
        "artifactHealth",
      ).ok,
    ).toBe(true);
    expect(safeValidate(artifactHealthSchema, { status: "ready", row_counts: { movies: "bad" } }, "artifactHealth").ok).toBe(false);

    expect(
      safeValidate(
        semanticBenchmarkSchema,
        {
          status: "ok",
          case_count: 500,
          k: 10,
          metrics: { hit_rate_at_k: 0.988, ndcg_at_k: 0.942, stage_distribution: { simd_retrieval: 0.72 } },
        },
        "semanticBenchmark",
      ).ok,
    ).toBe(true);
    expect(safeValidate(semanticBenchmarkSchema, { status: "ok", metrics: { ndcg_at_k: "high" } }, "semanticBenchmark").ok).toBe(false);

    expect(
      safeValidate(
        movieTitleListSchema,
        [{ id: 2, title: "Ariel (1988) - Comedy, Drama, Romance, Crime" }],
        "titles",
      ).ok,
    ).toBe(true);
    expect(safeValidate(movieTitleListSchema, [{ id: "bad", title: "Nope" }], "titles").ok).toBe(false);
  });
});

describe("webVitals reporter", () => {
  beforeEach(() => {
    delete window.__NOVA_WEB_VITALS__;
    for (const key of Object.keys(vitalCallbacks)) {
      delete vitalCallbacks[key];
    }
  });

  it("converts metrics and forwards them to a custom reporter", () => {
    const sample = toWebVitalSample({ name: "LCP", value: 1234, rating: "good", id: "v1" });
    expect(sample.name).toBe("LCP");
    expect(sample.value).toBe(1234);
    expect(sample.rating).toBe("good");
    expect(sample.recordedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const received: WebVitalSample[] = [];
    initWebVitals((s) => received.push(s));
    vitalCallbacks.CLS?.({ name: "CLS", value: 0.02, rating: "good", id: "cls-1" });
    vitalCallbacks.INP?.({ name: "INP", value: 42, rating: "good", id: "inp-1" });
    expect(received).toHaveLength(2);
    expect(received.map((s) => s.name)).toEqual(["CLS", "INP"]);
  });

  it("buffers samples in window.__NOVA_WEB_VITALS__ and caps at 50 entries", () => {
    initWebVitals();
    for (let i = 0; i < 55; i++) {
      vitalCallbacks.TTFB?.({ name: "TTFB", value: i, rating: "good", id: `ttfb-${i}` });
    }
    expect(window.__NOVA_WEB_VITALS__).toHaveLength(50);
    expect(window.__NOVA_WEB_VITALS__?.[0].id).toBe("ttfb-5");
    expect(window.__NOVA_WEB_VITALS__?.[49].id).toBe("ttfb-54");
  });
});
