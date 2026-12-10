/**
 * Cloudflare Worker Edge Gateway for AI-Recommendation-System
 * 
 * Provides:
 * - Ultra-low-latency edge caching with Cloudflare KV (RECOMMENDATION_CACHE)
 * - Transparent proxying & event routing to Hugging Face Spaces pure-Rust engine
 * - Cache invalidation on real-time event ingestion (/v1/events)
 * - Edge health checks & CORS handling
 * - Optional Cloudflare R2 bucket integration for model & dataset artifact sync
 */

export interface Env {
  RECOMMENDATION_CACHE?: KVNamespace;
  AI?: any;
  DATASET_BUCKET?: R2Bucket;
  UPSTREAM_URL?: string;
}

const DEFAULT_UPSTREAM = "https://pavanbadempet-movie-rec-api.hf.space";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const upstreamUrl = env.UPSTREAM_URL || DEFAULT_UPSTREAM;
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    // Health check endpoint
    if (url.pathname === "/health" || url.pathname === "/api/health") {
      let upstreamStatus = "unknown";
      try {
        const upstreamHealth = await fetch(`${upstreamUrl}/health`, {
          signal: AbortSignal.timeout(3000),
        });
        if (upstreamHealth.ok) {
          const data: any = await upstreamHealth.json();
          upstreamStatus = data.status || "healthy";
        }
      } catch {
        upstreamStatus = "degraded_or_unreachable";
      }

      return new Response(
        JSON.stringify({
          status: "healthy",
          tier: "cloudflare-edge-worker",
          kv_cache_active: !!env.RECOMMENDATION_CACHE,
          r2_bound: !!env.DATASET_BUCKET,
          ai_bound: !!env.AI,
          upstream: upstreamUrl,
          upstream_status: upstreamStatus,
          timestamp: new Date().toISOString(),
        }),
        {
          headers: {
            "Content-Type": "application/json",
            ...corsHeaders,
          },
        }
      );
    }

    // Real-time Event Ingestion: Pass through to Rust engine + invalidate user KV cache
    if (url.pathname === "/v1/events" && request.method === "POST") {
      try {
        const bodyText = await request.text();
        let userId: string | null = null;
        try {
          const parsed = JSON.parse(bodyText);
          userId = parsed.user_id ? String(parsed.user_id) : null;
        } catch {
          // Pass raw body if unparsable
        }

        // Invalidate KV cache for this user if KV is bound
        if (userId && env.RECOMMENDATION_CACHE) {
          ctx.waitUntil(env.RECOMMENDATION_CACHE.delete(`user_rec_${userId}`));
        }

        // Forward event directly to live Rust backend
        const upstreamResponse = await fetch(`${upstreamUrl}/v1/events`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: bodyText,
        });

        const resBody = await upstreamResponse.text();
        return new Response(resBody, {
          status: upstreamResponse.status,
          headers: {
            "Content-Type": "application/json",
            "X-Edge-Routing": "direct-rust-memory-ring-buffer",
            ...corsHeaders,
          },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({ error: "Failed to forward event to upstream", detail: err.message }),
          { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    // User Recommendations: KV Edge Caching Layer
    const userMatch = url.pathname.match(/^\/v1\/recommendations\/user\/([^/]+)/);
    if (userMatch && request.method === "GET") {
      const userId = userMatch[1];
      const cacheKey = `user_rec_${userId}`;

      // Check Cloudflare KV Cache
      if (env.RECOMMENDATION_CACHE) {
        try {
          const cached = await env.RECOMMENDATION_CACHE.get(cacheKey, "json");
          if (cached) {
            return new Response(JSON.stringify(cached), {
              headers: {
                "Content-Type": "application/json",
                "X-Edge-Cache": "HIT",
                ...corsHeaders,
              },
            });
          }
        } catch (e) {
          console.error("KV read error:", e);
        }
      }

      // Cache MISS: Fetch from upstream Rust SIMD engine
      try {
        const upstreamResponse = await fetch(`${upstreamUrl}${url.pathname}${url.search}`);
        if (!upstreamResponse.ok) {
          return new Response(await upstreamResponse.text(), {
            status: upstreamResponse.status,
            headers: corsHeaders,
          });
        }

        const data: any = await upstreamResponse.json();

        // Write to KV in background with 180s TTL
        if (env.RECOMMENDATION_CACHE) {
          ctx.waitUntil(
            env.RECOMMENDATION_CACHE.put(cacheKey, JSON.stringify(data), {
              expirationTtl: 180,
            })
          );
        }

        return new Response(JSON.stringify(data), {
          headers: {
            "Content-Type": "application/json",
            "X-Edge-Cache": "MISS",
            ...corsHeaders,
          },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({ error: "Upstream Rust Engine unreachable", detail: err.message }),
          { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    // Knowledge Graph traversal: KV cache with 600s TTL
    const kgMatch = url.pathname.match(/^\/v1\/recommendations\/knowledge-graph\/([^/]+)/);
    if (kgMatch && request.method === "GET") {
      const movieId = kgMatch[1];
      const cacheKey = `kg_rec_${movieId}`;

      if (env.RECOMMENDATION_CACHE) {
        try {
          const cached = await env.RECOMMENDATION_CACHE.get(cacheKey, "json");
          if (cached) {
            return new Response(JSON.stringify(cached), {
              headers: {
                "Content-Type": "application/json",
                "X-Edge-Cache": "HIT",
                ...corsHeaders,
              },
            });
          }
        } catch (e) {
          console.error("KV read error:", e);
        }
      }

      try {
        const upstreamResponse = await fetch(`${upstreamUrl}${url.pathname}${url.search}`);
        const data: any = await upstreamResponse.json();

        if (env.RECOMMENDATION_CACHE && upstreamResponse.ok) {
          ctx.waitUntil(
            env.RECOMMENDATION_CACHE.put(cacheKey, JSON.stringify(data), {
              expirationTtl: 600,
            })
          );
        }

        return new Response(JSON.stringify(data), {
          status: upstreamResponse.status,
          headers: {
            "Content-Type": "application/json",
            "X-Edge-Cache": "MISS",
            ...corsHeaders,
          },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({ error: "Upstream Rust Engine unreachable", detail: err.message }),
          { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    // Default Proxy: Forward all other requests to upstream
    try {
      const forwardUrl = `${upstreamUrl}${url.pathname}${url.search}`;
      const forwardReq = new Request(forwardUrl, {
        method: request.method,
        headers: request.headers,
        body: request.method !== "GET" && request.method !== "HEAD" ? request.body : undefined,
      });

      const res = await fetch(forwardReq);
      const newHeaders = new Headers(res.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => newHeaders.set(k, v));

      return new Response(res.body, {
        status: res.status,
        headers: newHeaders,
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: "Gateway forward failure", detail: err.message }),
        { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
  },
};
