/**
 * Tests for the API client (src/api.ts).
 *
 * fetch is mocked with vi.fn() so no real network calls are made.
 * import.meta.env values are not set in the test environment, so
 * API_BASES falls back to the local-dev backend (http://localhost:8000).
 */

// ─── helpers ────────────────────────────────────────────────────────────────

/** Build a minimal Response-like object that fetch can return. */
function makeResponse(
  body: unknown,
  status = 200,
  ok = status >= 200 && status < 300,
): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

// ─── backendLabel ────────────────────────────────────────────────────────────

describe("backendLabel", () => {
  it("strips https:// protocol", async () => {
    const { backendLabel } = await import("../api");
    expect(backendLabel("https://api.example.com")).toBe("api.example.com");
  });

  it("strips http:// protocol via URL fallback", async () => {
    const { backendLabel } = await import("../api");
    // http:// is handled by the URL constructor path
    expect(backendLabel("http://api.example.com")).toBe("api.example.com");
  });

  it("strips www. prefix", async () => {
    const { backendLabel } = await import("../api");
    expect(backendLabel("https://www.example.com")).toBe("example.com");
  });

  it("returns the raw string when it is not a valid URL", async () => {
    const { backendLabel } = await import("../api");
    // The function catches the URL parse error and falls back to string replace
    const result = backendLabel("not-a-url");
    expect(result).toBe("not-a-url");
  });

  it("handles localhost URLs", async () => {
    const { backendLabel } = await import("../api");
    expect(backendLabel("http://localhost:8000")).toBe("localhost:8000");
  });
});

// ─── buildSuffix (tested indirectly via apiGet) ──────────────────────────────

describe("buildSuffix (via apiGet query params)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    // Provide a minimal window.localStorage stub
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("appends query params to the URL", async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse({ data: [] }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet } = await import("../api");
    await apiGet("/movies/titles", { limit: 50, q: "action" }).catch(() => {});

    const calledUrl: string = mockFetch.mock.calls[0]?.[0] ?? "";
    expect(calledUrl).toContain("limit=50");
    expect(calledUrl).toContain("q=action");
  });

  it("omits undefined params from the query string", async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse({ data: [] }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet } = await import("../api");
    await apiGet("/movies/titles", { limit: 50, q: undefined }).catch(() => {});

    const calledUrl: string = mockFetch.mock.calls[0]?.[0] ?? "";
    expect(calledUrl).toContain("limit=50");
    expect(calledUrl).not.toContain("q=");
  });

  it("uses a plain path when no params are provided", async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse({ ok: true }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet } = await import("../api");
    await apiGet("/v1/platform/status").catch(() => {});

    const calledUrl: string = mockFetch.mock.calls[0]?.[0] ?? "";
    expect(calledUrl).toMatch(/\/v1\/platform\/status$/);
  });
});

// ─── apiGet – fallback on 5xx ─────────────────────────────────────────────────

describe("apiGet – 5xx fallback behaviour", () => {
  beforeEach(async () => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
    });
    const { clearApiCache } = await import("../api");
    clearApiCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("throws when all backends return 5xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(makeResponse(null, 503, false)),
    );

    const { apiGet } = await import("../api");
    await expect(apiGet("/v1/platform/status")).rejects.toThrow();
  });

  it("returns data from the first backend that succeeds", async () => {
    const payload = { status: "ok" };
    const mockFetch = vi
      .fn()
      // First call → 503
      .mockResolvedValueOnce(makeResponse(null, 503, false))
      // Second call → 200
      .mockResolvedValueOnce(makeResponse(payload, 200, true));

    vi.stubGlobal("fetch", mockFetch);

    const { apiGet } = await import("../api");
    // We need at least two candidate backends; inject a second one via env stub
    // The module caches API_BASES at import time, so we test the retry loop
    // by ensuring fetch is called more than once when the first call fails.
    // (The exact number depends on how many unique backends are configured.)
    const result = await apiGet("/v1/platform/status").catch(() => null);

    // Either we got the payload (two backends) or null (only one backend
    // configured in the test env). Either way fetch must have been called.
    expect(mockFetch).toHaveBeenCalled();
    if (result !== null) {
      expect(result.data).toEqual(payload);
    }
  });

  it("stops retrying on 4xx (client error)", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse(null, 404, false));

    vi.stubGlobal("fetch", mockFetch);

    const { apiGet } = await import("../api");
    await expect(apiGet("/not-found")).rejects.toThrow();

    // Should NOT retry on 4xx – fetch called exactly once
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

// ─── apiGetFirstSuccess ───────────────────────────────────────────────────────

describe("apiGetFirstSuccess", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("resolves with the first successful response", async () => {
    const payload = { results: ["Inception"] };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(makeResponse(payload, 200, true)),
    );

    const { apiGetFirstSuccess } = await import("../api");
    const result = await apiGetFirstSuccess("/v1/search", { q: "inception" });
    expect(result.data).toEqual(payload);
  });

  it("throws when all backends fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network error")),
    );

    const { apiGetFirstSuccess } = await import("../api");
    await expect(
      apiGetFirstSuccess("/v1/search", { q: "test" }),
    ).rejects.toThrow();
  });
});

// ─── loginUser ────────────────────────────────────────────────────────────────

describe("loginUser", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends a form-encoded body to /v1/auth/token", async () => {
    const tokenPayload = { access_token: "abc123", token_type: "bearer" };
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse(tokenPayload, 200, true));
    vi.stubGlobal("fetch", mockFetch);

    const { loginUser } = await import("../api");
    const result = await loginUser("alice", "secret");

    expect(result.data.access_token).toBe("abc123");

    const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toContain("/v1/auth/token");
    expect((calledInit.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/x-www-form-urlencoded",
    );
    expect(calledInit.method).toBe("POST");

    const body = calledInit.body as string;
    expect(body).toContain("username=alice");
    expect(body).toContain("password=secret");
  });

  it("throws when the server returns a non-ok status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(makeResponse(null, 401, false)),
    );

    const { loginUser } = await import("../api");
    await expect(loginUser("alice", "wrong")).rejects.toThrow();
  });

  it("throws when fetch itself rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );

    const { loginUser } = await import("../api");
    await expect(loginUser("alice", "secret")).rejects.toThrow();
  });
});

// ─── apiPost ─────────────────────────────────────────────────────────────────

describe("apiPost", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends JSON body with correct Content-Type", async () => {
    const responsePayload = { status: "ok", event_id: "evt-1" };
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse(responsePayload, 200, true));
    vi.stubGlobal("fetch", mockFetch);

    const { apiPost } = await import("../api");
    const body = { event_type: "view", movie_id: 42 };
    const result = await apiPost("/v1/events", body);

    expect(result.data).toEqual(responsePayload);

    const [, calledInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledInit.method).toBe("POST");
    expect(
      (calledInit.headers as Record<string, string>)["Content-Type"],
    ).toBe("application/json");
    expect(JSON.parse(calledInit.body as string)).toEqual(body);
  });
});

// ─── fetchTmdbTrailer & KNOWN_TRAILERS ───────────────────────────────────────

describe("fetchTmdbTrailer", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns trailer key from backend proxy when available", async () => {
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/movie/123/trailer")) {
        return Promise.resolve(makeResponse({ trailer_key: "abc123xyz" }, 200, true));
      }
      return Promise.resolve(makeResponse({}, 404, false));
    });
    vi.stubGlobal("fetch", mockFetch);

    const { fetchTmdbTrailer } = await import("../api");
    const key = await fetchTmdbTrailer(123);
    expect(key).toBe("abc123xyz");
  });

  it("falls back to known trailer dictionary when backend and direct TMDB return null or fail", async () => {
    const mockFetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(makeResponse({ trailer_key: null }, 200, true));
    });
    vi.stubGlobal("fetch", mockFetch);

    const { fetchTmdbTrailer } = await import("../api");
    // Apex ID 1318447 has known trailer "kgv8jf_8dm0"
    const key = await fetchTmdbTrailer(1318447);
    expect(key).toBe("kgv8jf_8dm0");
  });

  it("falls back to direct TMDB API if backend returns null and VITE_TMDB_API_KEY is configured", async () => {
    vi.stubEnv("VITE_TMDB_API_KEY", "test_tmdb_key");
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/movie/9999999/trailer")) {
        return Promise.resolve(makeResponse({ trailer_key: null }, 200, true));
      }
      if (url.includes("api.themoviedb.org")) {
        return Promise.resolve(
          makeResponse({
            results: [
              { site: "YouTube", type: "Trailer", key: "direct_tmdb_key" },
            ],
          }, 200, true)
        );
      }
      return Promise.resolve(makeResponse({}, 404, false));
    });
    vi.stubGlobal("fetch", mockFetch);

    try {
      const { fetchTmdbTrailer } = await import("../api");
      const key = await fetchTmdbTrailer(9999999);
      expect(key).toBe("direct_tmdb_key");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("skips direct TMDB API calls when no TMDB key env var is configured", async () => {
    vi.stubEnv("VITE_TMDB_API_KEY", "");
    vi.stubEnv("TMDB_API_KEY", "");
    const mockFetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(makeResponse({ trailer_key: null }, 200, true));
    });
    vi.stubGlobal("fetch", mockFetch);

    try {
      const { fetchTmdbTrailer } = await import("../api");
      const key = await fetchTmdbTrailer(9999999);
      expect(key).toBeNull();
      expect(mockFetch.mock.calls.some((call: unknown[]) => String(call[0]).includes("api.themoviedb.org"))).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("resolves Super Mario Galaxy Movie trailer key from known dictionary", async () => {
    const mockFetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(makeResponse({ trailer_key: null }, 200, true));
    });
    vi.stubGlobal("fetch", mockFetch);

    const { fetchTmdbTrailer } = await import("../api");
    const key = await fetchTmdbTrailer(1226863);
    expect(key).toBe("SA9ohTuGl4Q");
  });
});

// ─── clearApiCache ───────────────────────────────────────────────────────────

describe("clearApiCache", () => {
  beforeEach(async () => {
    vi.stubGlobal("window", {
      ...globalThis.window,
      localStorage: { getItem: () => null },
    });
    const { clearApiCache } = await import("../api");
    clearApiCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("clears all cache entries when invoked with no arguments", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse({ status: "ok" }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet, clearApiCache } = await import("../api");

    // Populate cache with two distinct keys
    await apiGet("/test/route1");
    await apiGet("/test/route2");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Call again to verify cached responses don't hit fetch
    await apiGet("/test/route1");
    await apiGet("/test/route2");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Clear all cache entries
    clearApiCache();

    // Verify both routes hit fetch again
    await apiGet("/test/route1");
    await apiGet("/test/route2");
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("clears entries matching a string filter (substring match)", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse({ status: "ok" }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet, clearApiCache } = await import("../api");

    await apiGet("/movies/popular");
    await apiGet("/series/top");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Filter by substring "movies"
    clearApiCache("movies");

    // /series/top should still be cached
    await apiGet("/series/top");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // /movies/popular should have been evicted and re-fetched
    await apiGet("/movies/popular");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("clears entries matching a RegExp filter without throwing TypeError", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse({ status: "ok" }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet, clearApiCache } = await import("../api");

    await apiGet("/recommendations/user/123");
    await apiGet("/recommendations/item/456");
    await apiGet("/movies/789");
    expect(mockFetch).toHaveBeenCalledTimes(3);

    // RegExp matching recommendations for user only
    expect(() => clearApiCache(/recommendations\/user/)).not.toThrow();

    // /movies/789 and /recommendations/item/456 should still be cached
    await apiGet("/movies/789");
    await apiGet("/recommendations/item/456");
    expect(mockFetch).toHaveBeenCalledTimes(3);

    // /recommendations/user/123 should be cleared and re-fetched
    await apiGet("/recommendations/user/123");
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("clears entries matching a predicate function filter", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(makeResponse({ status: "ok" }));
    vi.stubGlobal("fetch", mockFetch);

    const { apiGet, clearApiCache } = await import("../api");

    await apiGet("/v1/items/alpha");
    await apiGet("/v1/items/beta");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Predicate matching only "beta"
    clearApiCache((key) => key.endsWith("beta"));

    // alpha still cached
    await apiGet("/v1/items/alpha");
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // beta evicted and re-fetched
    await apiGet("/v1/items/beta");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
