import { describe, it, expect, beforeAll, afterAll, beforeEach } from "bun:test";
import worker, { type Env } from "../index";

// In-Memory Cloudflare KV Namespace implementation for genuine edge testing
class InMemoryKV implements KVNamespace {
  private store = new Map<string, { value: string; expirationTtl?: number }>();
  public getCount = 0;
  public putCount = 0;
  public deleteCount = 0;

  async get(key: string, options?: any): Promise<any> {
    this.getCount++;
    const entry = this.store.get(key);
    if (!entry) return null;
    const format = typeof options === "string" ? options : options?.type;
    if (format === "json") {
      try {
        return JSON.parse(entry.value);
      } catch {
        return null;
      }
    }
    return entry.value;
  }

  async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
    this.putCount++;
    this.store.set(key, { value, expirationTtl: options?.expirationTtl });
  }

  async delete(key: string): Promise<void> {
    this.deleteCount++;
    this.store.delete(key);
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  getEntry(key: string) {
    return this.store.get(key);
  }

  clear() {
    this.store.clear();
    this.getCount = 0;
    this.putCount = 0;
    this.deleteCount = 0;
  }

  // Stubs for full KVNamespace interface
  list(): Promise<any> { throw new Error("Not implemented"); }
  getWithMetadata(): Promise<any> { throw new Error("Not implemented"); }
}

// ExecutionContext implementation tracking background waitUntil promises
class MockExecutionContext implements ExecutionContext {
  private promises: Promise<any>[] = [];

  waitUntil(promise: Promise<any>): void {
    this.promises.push(promise);
  }

  passThroughOnException(): void {}

  async drain(): Promise<void> {
    await Promise.all(this.promises);
    this.promises = [];
  }
}

describe("Cloudflare Worker Edge Gateway Tier", () => {
  let mockServer: ReturnType<typeof Bun.serve>;
  let upstreamUrl: string;
  let kv: InMemoryKV;
  let userRecHitsOnUpstream = 0;
  let kgRecHitsOnUpstream = 0;
  let eventsReceivedOnUpstream: any[] = [];

  beforeAll(() => {
    // Start an actual local HTTP server to act as the Rust Axum serving tier
    mockServer = Bun.serve({
      port: 0,
      async fetch(req) {
        const url = new URL(req.url);

        if (url.pathname === "/health") {
          return Response.json({
            status: "healthy",
            version: "0.2.0-rust-simd",
            engine: "axum-centroid-recommender",
          });
        }

        if (url.pathname.startsWith("/v1/recommendations/user/")) {
          userRecHitsOnUpstream++;
          const userId = url.pathname.replace("/v1/recommendations/user/", "");
          return Response.json({
            user_id: userId,
            recommendations: [
              { movie_id: 101, title: "Inception", score: 0.985 },
              { movie_id: 102, title: "Interstellar", score: 0.942 },
              { movie_id: 103, title: "Blade Runner 2049", score: 0.918 },
            ],
            engine: "rust_simd_centroid",
            latency_ms: 2.14,
          });
        }

        if (url.pathname.startsWith("/v1/recommendations/knowledge-graph/")) {
          kgRecHitsOnUpstream++;
          const movieId = url.pathname.replace("/v1/recommendations/knowledge-graph/", "");
          return Response.json({
            target_movie_id: movieId,
            connected_nodes: [
              { movie_id: 550, title: "Fight Club", relation: "shared_director" },
              { movie_id: 807, title: "Se7en", relation: "shared_director_and_cast" },
            ],
            traversal_depth: 2,
          });
        }

        if (url.pathname === "/v1/events" && req.method === "POST") {
          const body = await req.json();
          eventsReceivedOnUpstream.push(body);
          return Response.json({
            status: "persisted",
            event_id: "evt_" + Math.random().toString(36).substring(2, 9),
            async_pg_queued: true,
          });
        }

        if (url.pathname === "/v1/platform/slo") {
          return Response.json({
            p99_latency_ms: 4.8,
            uptime: "99.99%",
          });
        }

        return new Response("Not Found", { status: 404 });
      },
    });

    upstreamUrl = `http://127.0.0.1:${mockServer.port}`;
    kv = new InMemoryKV();
  });

  afterAll(() => {
    mockServer.stop();
  });

  beforeEach(() => {
    kv.clear();
    userRecHitsOnUpstream = 0;
    kgRecHitsOnUpstream = 0;
    eventsReceivedOnUpstream = [];
  });

  // 1. Health check endpoint
  it("GET /health returns kv_cache_active: true and healthy upstream status", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const ctx = new MockExecutionContext();
    const req = new Request("http://edge-gateway/health", { method: "GET" });

    const res = await worker.fetch(req, env, ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const body: any = await res.json();
    expect(body.status).toBe("healthy");
    expect(body.tier).toBe("cloudflare-edge-worker");
    expect(body.kv_cache_active).toBe(true);
    expect(body.upstream).toBe(upstreamUrl);
    expect(body.upstream_status).toBe("healthy");
    expect(body.timestamp).toBeDefined();
  });

  it("GET /health reflects kv_cache_active: false when KV namespace is missing", async () => {
    const env: Env = {
      UPSTREAM_URL: upstreamUrl,
    };
    const ctx = new MockExecutionContext();
    const req = new Request("http://edge-gateway/health", { method: "GET" });

    const res = await worker.fetch(req, env, ctx);
    const body: any = await res.json();
    expect(body.kv_cache_active).toBe(false);
  });

  // 2. CORS Handling
  it("OPTIONS preflight returns 204 with required CORS headers", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const ctx = new MockExecutionContext();
    const req = new Request("http://edge-gateway/v1/recommendations/user/user_101", {
      method: "OPTIONS",
    });

    const res = await worker.fetch(req, env, ctx);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type, Authorization, X-Requested-With");
  });

  // 3. User Recommendations: Cache MISS -> Population -> Subsequent Cache HIT
  it("verifies Cache MISS on first request populates KV, and subsequent request returns Cache HIT", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const ctx1 = new MockExecutionContext();
    const userEndpoint = "http://edge-gateway/v1/recommendations/user/cinemaphile_99";

    // First request: Cache MISS
    const missReq = new Request(userEndpoint, { method: "GET" });
    const missRes = await worker.fetch(missReq, env, ctx1);
    await ctx1.drain(); // Allow KV write to complete

    expect(missRes.status).toBe(200);
    expect(missRes.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(missRes.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const missData: any = await missRes.json();
    expect(missData.user_id).toBe("cinemaphile_99");
    expect(missData.recommendations.length).toBe(3);
    expect(userRecHitsOnUpstream).toBe(1);

    // Verify KV was populated with key user_rec_cinemaphile_99 and 180s TTL
    expect(kv.has("user_rec_cinemaphile_99")).toBe(true);
    const entry = kv.getEntry("user_rec_cinemaphile_99");
    expect(entry?.expirationTtl).toBe(180);

    // Second request: Cache HIT
    const ctx2 = new MockExecutionContext();
    const hitReq = new Request(userEndpoint, { method: "GET" });
    const hitRes = await worker.fetch(hitReq, env, ctx2);
    await ctx2.drain();

    expect(hitRes.status).toBe(200);
    expect(hitRes.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(hitRes.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const hitData: any = await hitRes.json();
    expect(hitData.user_id).toBe("cinemaphile_99");
    expect(hitData.recommendations.length).toBe(3);

    // Crucial check: Upstream server must NOT have been called a second time!
    expect(userRecHitsOnUpstream).toBe(1);
  });

  // 4. Cache Invalidation on Real-time Events (POST /v1/events)
  it("invalidates user recommendation cache upon receiving POST /v1/events for that user", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const targetUserId = "user_taste_shift_7";
    const cacheKey = `user_rec_${targetUserId}`;

    // Prime the cache
    const ctx1 = new MockExecutionContext();
    const getReq = new Request(`http://edge-gateway/v1/recommendations/user/${targetUserId}`, { method: "GET" });
    const getRes = await worker.fetch(getReq, env, ctx1);
    await ctx1.drain();
    expect(getRes.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(kv.has(cacheKey)).toBe(true);

    // Send an event updating user tastes (e.g. 5-star rating)
    const ctxEvent = new MockExecutionContext();
    const eventPayload = {
      event_type: "rating",
      user_id: targetUserId,
      movie_id: 101,
      rating: 5.0,
    };
    const eventReq = new Request("http://edge-gateway/v1/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(eventPayload),
    });

    const eventRes = await worker.fetch(eventReq, env, ctxEvent);
    await ctxEvent.drain();

    expect(eventRes.status).toBe(200);
    expect(eventRes.headers.get("X-Edge-Routing")).toBe("direct-rust-memory-ring-buffer");
    expect(eventsReceivedOnUpstream.length).toBe(1);
    expect(eventsReceivedOnUpstream[0].user_id).toBe(targetUserId);

    // Invalidation verification: Key must be purged from KV cache!
    expect(kv.has(cacheKey)).toBe(false);

    // Next request to recommendations must be a Cache MISS, refreshing taste centroid
    const ctxFresh = new MockExecutionContext();
    const freshReq = new Request(`http://edge-gateway/v1/recommendations/user/${targetUserId}`, { method: "GET" });
    const freshRes = await worker.fetch(freshReq, env, ctxFresh);
    await ctxFresh.drain();

    expect(freshRes.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(userRecHitsOnUpstream).toBe(2);
  });

  // 5. Knowledge Graph Traversal: Caching kg_rec_${movieId}
  it("caches knowledge-graph traversal responses with 600s TTL and serves cache HIT", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const movieId = "27205";
    const kgEndpoint = `http://edge-gateway/v1/recommendations/knowledge-graph/${movieId}`;

    // First call: MISS
    const ctx1 = new MockExecutionContext();
    const missReq = new Request(kgEndpoint, { method: "GET" });
    const missRes = await worker.fetch(missReq, env, ctx1);
    await ctx1.drain();

    expect(missRes.status).toBe(200);
    expect(missRes.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(kgRecHitsOnUpstream).toBe(1);

    // Check KV key kg_rec_27205
    const kgKey = `kg_rec_${movieId}`;
    expect(kv.has(kgKey)).toBe(true);
    expect(kv.getEntry(kgKey)?.expirationTtl).toBe(600);

    // Second call: HIT
    const ctx2 = new MockExecutionContext();
    const hitReq = new Request(kgEndpoint, { method: "GET" });
    const hitRes = await worker.fetch(hitReq, env, ctx2);
    await ctx2.drain();

    expect(hitRes.status).toBe(200);
    expect(hitRes.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(kgRecHitsOnUpstream).toBe(1); // No extra upstream call
    const data: any = await hitRes.json();
    expect(data.target_movie_id).toBe(movieId);
  });

  // 6. Generic Upstream Proxying
  it("transparently proxies un-cached endpoints preserving CORS headers", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: upstreamUrl,
    };
    const ctx = new MockExecutionContext();
    const req = new Request("http://edge-gateway/v1/platform/slo", { method: "GET" });

    const res = await worker.fetch(req, env, ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const data: any = await res.json();
    expect(data.p99_latency_ms).toBe(4.8);
  });

  // 7. Graceful degradation when upstream is unreachable
  it("returns 502 with error details when upstream is down", async () => {
    const env: Env = {
      RECOMMENDATION_CACHE: kv,
      UPSTREAM_URL: "http://127.0.0.1:59999", // non-existent server
    };
    const ctx = new MockExecutionContext();
    const req = new Request("http://edge-gateway/v1/recommendations/user/nobody", { method: "GET" });

    const res = await worker.fetch(req, env, ctx);
    expect(res.status).toBe(502);
    const body: any = await res.json();
    expect(body.error).toBe("Upstream Rust Engine unreachable");
  });
});
