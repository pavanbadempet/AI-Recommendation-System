import type {
  ApiRoot,
  ArtifactHealth,
  BackendResult,
  EventPayload,
  EventResponse,
  Movie,
  MovieTitle,
  PlatformReadiness,
  PlatformStatus,
  RecommendationResponse,
  SemanticBenchmark,
} from "./types";
import { safeGetLocalStorage } from "./storage";
import { KNOWN_TRAILERS } from "./trailers";
import {
  artifactHealthSchema,
  assertValid,
  movieTitleListSchema,
  platformReadinessSchema,
  platformStatusSchema,
  semanticBenchmarkSchema,
} from "./lib/schemas";

function normalizeBackend(url: string | undefined): string | undefined {
  const value = url?.trim().replace(/\/+$/, "");
  return value || undefined;
}

function localDevBackend(): string | undefined {
  if (typeof window === "undefined") return undefined;
  if (["localhost", "127.0.0.1", "::1"].includes(window.location.hostname) && window.location.port !== "8000") {
    return "http://localhost:8000";
  }
  return undefined;
}

function sameOriginBackend(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const host = window.location.hostname;
  if (["localhost", "127.0.0.1", "::1"].includes(host) && window.location.port !== "8000") {
    return undefined;
  }
  // Static hosting platforms serve index.html for unknown routes, NOT the Rust Axum API backend
  if (
    host.endsWith(".pages.dev") ||
    host.endsWith(".github.io") ||
    host.endsWith(".vercel.app") ||
    host.endsWith(".netlify.app")
  ) {
    return undefined;
  }
  return normalizeBackend(window.location.origin);
}

const isLocalhost =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

const isTestEnv = import.meta.env.MODE === "test";

const defaultProdBackend =
  typeof window !== "undefined" && !isLocalhost && !isTestEnv
    ? "https://pavanbadempet-movie-rec-api.hf.space"
    : undefined;

const configuredBackends = [
  import.meta.env.VITE_API_URL,
  import.meta.env.VITE_BACKUP_API_URL,
  defaultProdBackend,
  localDevBackend(),
  sameOriginBackend(),
  "http://localhost:8000",
]
  .map(normalizeBackend)
  .filter((url): url is string => Boolean(url))
  .filter((url) => {
    // If not running locally, ignore localhost backend options to avoid connection timeouts
    if (!isLocalhost && (url.includes("localhost") || url.includes("127.0.0.1") || url.includes("::1"))) {
      return false;
    }
    return true;
  });

export const API_BASES = Array.from(new Set(configuredBackends));

let activeBackend = API_BASES[0] || (isLocalhost ? "http://localhost:8000" : "https://pavanbadempet-movie-rec-api.hf.space");

function isHtmlResponse(response: Response): boolean {
  try {
    const contentType = response.headers?.get ? response.headers.get("content-type") : null;
    return Boolean(contentType && (contentType.includes("text/html") || contentType.includes("application/xhtml")));
  } catch {
    return false;
  }
}

function timeoutSignal(ms: number): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    cancel: () => window.clearTimeout(timeout),
  };
}

function candidateBackends(): string[] {
  return Array.from(new Set([activeBackend, ...API_BASES].filter(Boolean)));
}

function errorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "AbortError") return "timed out";
  if (error instanceof Error) return error.message;
  return "request failed";
}

function buildSuffix(path: string, params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) query.set(key, String(value));
  });
  return query.toString() ? `${path}?${query.toString()}` : path;
}

export function currentBackend(): string {
  return activeBackend;
}

export function backendLabel(url: string): string {
  try {
    const host = new URL(url).host;
    return host.replace(/^www\./, "");
  } catch {
    return url.replace("https://", "").replace("http://", "");
  }
}

interface ClientCacheEntry<T> {
  data: T;
  baseUrl: string;
  timestamp: number;
}
const _clientCache = new Map<string, ClientCacheEntry<unknown>>();
const CACHE_TTL_MS = 120_000; // 2 minutes fresh
const CACHE_MAX_ITEMS = 256;

export function clearApiCache(filter?: string | RegExp | ((key: string) => boolean)): void {
  if (!filter) {
    _clientCache.clear();
    return;
  }
  for (const key of Array.from(_clientCache.keys())) {
    if (typeof filter === "string") {
      if (key.includes(filter)) {
        _clientCache.delete(key);
      }
    } else if (filter instanceof RegExp) {
      if (filter.test(key)) {
        _clientCache.delete(key);
      }
    } else if (typeof filter === "function" && filter(key)) {
      _clientCache.delete(key);
    }
  }
}

export async function apiGet<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  timeoutMs = 15000,
): Promise<BackendResult<T>> {
  const suffix = buildSuffix(path, params);
  const cacheKey = suffix;

  // 1. Check in-memory fast client cache
  const cached = _clientCache.get(cacheKey);
  const now = Date.now();
  if (cached && (now - cached.timestamp) < CACHE_TTL_MS) {
    return { data: cached.data as T, baseUrl: cached.baseUrl };
  }

  const errors: string[] = [];

  for (const baseUrl of candidateBackends()) {
    const timeout = timeoutSignal(timeoutMs);
    try {
      const token = safeGetLocalStorage("nova_jwt_token");
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(`${baseUrl}${suffix}`, {
        headers,
        signal: timeout.signal,
      });
      if (!response.ok) {
        errors.push(`${baseUrl}: ${response.status}`);
        if (response.status < 500) break;
        continue;
      }
      if (isHtmlResponse(response)) {
        errors.push(`${backendLabel(baseUrl)} non-JSON response`);
        continue;
      }
      activeBackend = baseUrl;
      const data = (await response.json()) as T;
      
      // Store in memory cache
      if (_clientCache.size >= CACHE_MAX_ITEMS) {
        const oldestKey = _clientCache.keys().next().value;
        if (oldestKey) _clientCache.delete(oldestKey);
      }
      _clientCache.set(cacheKey, { data, baseUrl, timestamp: Date.now() });

      return { data, baseUrl };
    } catch (error) {
      errors.push(`${backendLabel(baseUrl)} ${errorMessage(error)}`);
    } finally {
      timeout.cancel();
    }
  }

  // Fallback to stale cached data if network failed
  if (cached) {
    return { data: cached.data as T, baseUrl: cached.baseUrl };
  }

  throw new Error(errors.join(" | ") || "No backend available");
}

export async function apiGetFirstSuccess<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  timeoutMs = 20000,
): Promise<BackendResult<T>> {
  const suffix = buildSuffix(path, params);
  const cacheKey = suffix;
  const cached = _clientCache.get(cacheKey);
  if (cached) {
    return { data: cached.data as T, baseUrl: cached.baseUrl };
  }

  const errors: string[] = [];
  const controllers: AbortController[] = [];
  const requests = candidateBackends().map(async (baseUrl) => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    controllers.push(controller);
    try {
      const token = safeGetLocalStorage("nova_jwt_token");
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(`${baseUrl}${suffix}`, {
        headers,
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`${response.status}`);
      }
      if (isHtmlResponse(response)) {
        throw new Error("non-JSON response");
      }
      return { data: (await response.json()) as T, baseUrl };
    } catch (error) {
      errors.push(`${backendLabel(baseUrl)} ${errorMessage(error)}`);
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  });

  try {
    const result = await Promise.any(requests);
    activeBackend = result.baseUrl;
    if (_clientCache.size >= CACHE_MAX_ITEMS) {
      const oldestKey = _clientCache.keys().next().value;
      if (oldestKey) _clientCache.delete(oldestKey);
    }
    _clientCache.set(cacheKey, { data: result.data, baseUrl: result.baseUrl, timestamp: Date.now() });
    return result;
  } catch {
    throw new Error(errors.join(" | ") || "No backend available");
  } finally {
    controllers.forEach((controller) => controller.abort());
  }
}

export async function apiPost<T>(path: string, body: unknown, timeoutMs = 15000): Promise<BackendResult<T>> {
  const errors: string[] = [];

  for (const baseUrl of candidateBackends()) {
    const timeout = timeoutSignal(timeoutMs);
    try {
      const token = safeGetLocalStorage("nova_jwt_token");
      const headers: Record<string, string> = {
          Accept: "application/json",
          "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: timeout.signal,
      });
      if (!response.ok) {
        errors.push(`${baseUrl}: ${response.status}`);
        if (response.status < 500) break;
        continue;
      }
      if (isHtmlResponse(response)) {
        errors.push(`${backendLabel(baseUrl)} non-JSON response`);
        continue;
      }
      activeBackend = baseUrl;
      return { data: (await response.json()) as T, baseUrl };
    } catch (error) {
      errors.push(`${backendLabel(baseUrl)} ${errorMessage(error)}`);
    } finally {
      timeout.cancel();
    }
  }

  throw new Error(errors.join(" | ") || "No backend available");
}

export async function pingApi(): Promise<BackendResult<ApiRoot>> {
  return apiGetFirstSuccess<ApiRoot>("/", {}, 8000);
}

export async function platformStatus(): Promise<BackendResult<PlatformStatus>> {
  const result = await apiGet<PlatformStatus>("/v1/platform/status", {}, 15000);
  assertValid(platformStatusSchema, result.data, "platformStatus", "Invalid platform status payload");
  return result;
}

export async function platformReadiness(strict = true, k = 10): Promise<BackendResult<PlatformReadiness>> {
  const result = await apiGet<PlatformReadiness>("/v1/platform/readiness", { strict, k }, 90000);
  assertValid(platformReadinessSchema, result.data, "platformReadiness", "Invalid platform readiness payload");
  return result;
}

export async function artifactHealth(): Promise<BackendResult<ArtifactHealth>> {
  const result = await apiGet<ArtifactHealth>("/v1/artifacts/health", {}, 15000);
  assertValid(artifactHealthSchema, result.data, "artifactHealth", "Invalid artifact health payload");
  return result;
}

export async function semanticBenchmark(k = 10): Promise<BackendResult<SemanticBenchmark>> {
  const result = await apiGet<SemanticBenchmark>("/v1/evaluation/semantic-benchmark", { k }, 45000);
  assertValid(semanticBenchmarkSchema, result.data, "semanticBenchmark", "Invalid semantic benchmark payload");
  return result;
}

export async function loadTitles(limit = 100000): Promise<BackendResult<MovieTitle[]>> {
  const result = await apiGetFirstSuccess<MovieTitle[]>("/movies/titles", { limit }, 30000);
  assertValid(movieTitleListSchema, result.data, "titles", "Invalid titles payload");
  return result;
}

export async function searchMovies(query: string): Promise<BackendResult<Movie[]>> {
  return apiGetFirstSuccess<Movie[]>("/v1/search", { q: query, limit: 40 }, 18000);
}

export async function getShowcaseMovies(limit = 8): Promise<BackendResult<Movie[]>> {
  return apiGetFirstSuccess<Movie[]>("/movies/showcase", { limit }, 6000);
}

export async function aiSearch(query: string): Promise<BackendResult<Movie[]>> {
  try {
    const { getClientTextSearch } = await import("./webgpuEngine");
    const clientResults = await getClientTextSearch(query, 40);
    if (clientResults && clientResults.length > 0) {
      return {
        data: clientResults,
        baseUrl: "client"
      };
    }
  } catch (e) {
    console.warn("[APEX] Client semantic search failed, falling back to server:", e);
  }
  return apiGetFirstSuccess<Movie[]>("/v1/search/ai", { q: query, limit: 40 }, 25000);
}

export async function getMovie(movieId: number): Promise<BackendResult<Movie>> {
  return apiGetFirstSuccess<Movie>(`/movie/${movieId}`, {}, 15000);
}

export async function getMovieEnriched(movieId: number): Promise<BackendResult<Movie>> {
  // 1. Try the dedicated enriched endpoint (available after backend redeploy)
  try {
    const result = await apiGet<Movie>(`/movie/${movieId}/enriched`, {}, 10000);
    if (result.data.trailer_key) return result;
    // If backend returned movie without trailer_key, resolve trailer separately
    const trailerKey = await fetchTmdbTrailer(movieId);
    if (trailerKey) {
      return {
        ...result,
        data: { ...result.data, trailer_key: trailerKey },
      };
    }
    return result;
  } catch { /* endpoint not deployed yet, continue */ }

  // 2. Fetch base movie + TMDB trailer in parallel
  const [baseResult, trailerKey] = await Promise.all([
    apiGetFirstSuccess<Movie>(`/movie/${movieId}`, {}, 15000),
    fetchTmdbTrailer(movieId),
  ]);
  if (trailerKey) {
    baseResult.data = { ...baseResult.data, trailer_key: trailerKey };
  }
  return baseResult;
}

export async function fetchTmdbTrailer(movieId: number): Promise<string | null> {
  // 1. Try fetching trailer from TMDB videos endpoint via the backend proxy
  try {
    const result = await apiGet<{ trailer_key?: string | null }>(`/movie/${movieId}/trailer`, {}, 8000);
    if (result.data.trailer_key) return result.data.trailer_key;
  } catch { /* no trailer proxy endpoint, try direct client TMDB fallback */ }

  // 2. Try direct client fetch to TMDB API only when a client key is explicitly configured
  try {
    const rawKey =
      (import.meta.env.VITE_TMDB_API_KEY as string | undefined) ||
      (import.meta.env.TMDB_API_KEY as string | undefined) ||
      "";
    const tmdbKey = rawKey ? rawKey.replace(/^Bearer\s+/i, "").trim() : "";

    if (tmdbKey) {
      const headers: Record<string, string> = { Accept: "application/json" };
      let url = `https://api.themoviedb.org/3/movie/${movieId}/videos?language=en-US`;
      if (tmdbKey.startsWith("ey")) {
        headers["Authorization"] = `Bearer ${tmdbKey}`;
      } else {
        url += `&api_key=${tmdbKey}`;
      }
      const tmdbTimeout = timeoutSignal(6000);
      try {
        const tmdbResp = await fetch(url, { headers, signal: tmdbTimeout.signal });
        if (tmdbResp.ok) {
          const json = await tmdbResp.json();
          const results: Array<{ site?: string; type?: string; key?: string }> = json.results || [];
          const trailer = results.find((v) => v.site === "YouTube" && v.type === "Trailer" && Boolean(v.key));
          if (trailer?.key) return trailer.key;
          const anyYt = results.find((v) => v.site === "YouTube" && Boolean(v.key));
          if (anyYt?.key) return anyYt.key;
        }
      } finally {
        tmdbTimeout.cancel();
      }
    }
  } catch {
    /* direct TMDB client fetch failed or network offline */
  }

  // 3. Fall back to known hardcoded trailers dictionary
  if (KNOWN_TRAILERS[movieId]) {
    return KNOWN_TRAILERS[movieId];
  }

  // 4. Fall back: use enriched recommendations to extract trailer from query_movie
  try {
    const recResult = await apiGetFirstSuccess<RecommendationResponse>(
      `/v1/recommendations/id/${movieId}/enriched`, { n: 1 }, 15000,
    );
    const qm = recResult.data.query_movie;
    if ((qm as Record<string, unknown> | undefined)?.trailer_key) {
      return (qm as Record<string, unknown>).trailer_key as string;
    }
  } catch { /* no enriched recs available */ }

  return null;
}

export async function getRecommendations(movieId: number, n = 12, timeoutMs = 60000): Promise<BackendResult<RecommendationResponse>> {
  try {
    const { getClientRecommendations } = await import("./webgpuEngine");
    const clientRecs = await getClientRecommendations(movieId, n);
    if (clientRecs) {
      const titlesResult = await loadTitles();
      let queryMovie: Movie = { id: movieId, title: "Query Movie", genres: "", overview: "", release_date: "", popularity: 1.0 };
      if (titlesResult && titlesResult.data) {
        const found = titlesResult.data.find((m) => m.id === movieId);
        if (found) {
          queryMovie = {
            id: found.id,
            title: found.title,
            genres: Array.isArray(found.genres) ? found.genres.join("|") : found.genres || "",
            overview: "Query movie matching client cache.",
            release_date: found.release_date || "",
            popularity: found.popularity || 1.0
          };
        }
      }
      return {
        data: {
          request_id: "client_gpu_vector_search",
          query_movie: queryMovie,
          recommendations: clientRecs
        },
        baseUrl: "client"
      };
    }
  } catch (e) {
    console.warn("[APEX] Client recommendations failed, falling back to server:", e);
  }

  try {
    return await apiGetFirstSuccess<RecommendationResponse>(`/v1/recommendations/id/${movieId}/enriched`, { n, explain: true }, timeoutMs);
  } catch {
    return apiGetFirstSuccess<RecommendationResponse>(`/v1/recommendations/id/${movieId}`, { n, explain: true }, timeoutMs);
  }
}

export async function getVisualRecommendations(movieId: number, n = 12): Promise<BackendResult<RecommendationResponse>> {
  return apiGetFirstSuccess<RecommendationResponse>(`/v1/recommendations/visually-similar/${movieId}`, { n, explain: true }, 60000);
}

export async function getKGRecommendations(movieId: number, n = 12): Promise<BackendResult<RecommendationResponse>> {
  return apiGetFirstSuccess<RecommendationResponse>(`/v1/recommendations/knowledge-graph/${movieId}`, { n }, 60000);
}

export async function getUserRecommendations(userId: string, n = 8): Promise<BackendResult<Movie[]>> {
  return apiGet<Movie[]>(`/v1/recommendations/user/${encodeURIComponent(userId)}`, { n }, 4000);
}

export interface CacheStatus {
  youtube_id: string;
  cached: boolean;
}

export async function checkVideoCacheStatus(youtubeId: string): Promise<BackendResult<CacheStatus>> {
  return apiGet<CacheStatus>(`/v1/videos/cache-status/${youtubeId}`, {}, 8000);
}

export async function recordEvent(payload: EventPayload): Promise<BackendResult<EventResponse>> {
  const result = await apiPost<EventResponse>("/v1/events", payload, 8000);
  // Invalidate recommendation cache on successful event dispatch so subsequent
  // fetches (like loadForYouShowcase) query fresh SIMD centroid updates from backend/edge.
  clearApiCache();
  return result;
}

export async function registerUser(username: string, password: string): Promise<BackendResult<{ detail?: string; username?: string }>> {
  return apiPost<{ detail?: string; username?: string }>("/v1/auth/register", { username, password }, 8000);
}

export async function loginUser(username: string, password: string): Promise<BackendResult<{access_token: string, token_type: string}>> {
  const errors: string[] = [];
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);

  for (const baseUrl of candidateBackends()) {
    const timeout = timeoutSignal(8000);
    try {
      const response = await fetch(`${baseUrl}/v1/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: timeout.signal,
      });
      if (!response.ok) {
        errors.push(`${baseUrl}: ${response.status}`);
        continue;
      }
      return { data: await response.json(), baseUrl };
    } catch (error) {
      errors.push(`${backendLabel(baseUrl)} ${errorMessage(error)}`);
    } finally {
      timeout.cancel();
    }
  }

  throw new Error(errors.join(" | ") || "No backend available");
}

export const runAdminTestSuite = async (suite: string) => { const response = await fetch(`${activeBackend}/v1/admin/tests/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ suite }) }); return response.json(); };
