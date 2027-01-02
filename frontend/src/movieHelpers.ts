import type React from "react";
import { apiGet, backendLabel } from "./api";
import { safeGetLocalStorage, safeSetLocalStorage } from "./storage";
import type { Movie } from "./types";

export const imageBase = import.meta.env.VITE_TMDB_IMAGE_BASE || "https://image.tmdb.org/t/p/w500";
export const RECENT_STORAGE_KEY = "nova_recent_movies_v2";

export const FALLBACK_POSTER_SVG =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 750' width='500' height='750'%3E%3Crect width='100%25' height='100%25' fill='%23121216'/%3E%3Ccircle cx='250' cy='340' r='54' fill='%231e222d' stroke='%23334155' stroke-width='4'/%3E%3Cpolygon points='240,320 270,340 240,360' fill='%2364748b'/%3E%3Ctext x='50%25' y='440' font-family='sans-serif' font-size='22' font-weight='700' fill='%2394a3b8' text-anchor='middle' letter-spacing='1.5'%3ENOVA CINEMA%3C/text%3E%3Ctext x='50%25' y='475' font-family='sans-serif' font-size='14' font-weight='500' fill='%23475569' text-anchor='middle'%3EPoster Preview%3C/text%3E%3C/svg%3E";

export function handlePosterError(e: React.SyntheticEvent<HTMLImageElement>) {
  const el = e.currentTarget;
  if (!el.dataset.hasFallback) {
    el.dataset.hasFallback = "true";
    el.src = FALLBACK_POSTER_SVG;
  }
}

export function posterUrl(path?: string | null): string {
  if (!path) return FALLBACK_POSTER_SVG;
  if (path.startsWith("http")) return path;
  return `${imageBase}${path}`;
}

export function movieYear(movie: Movie): string {
  return movie.release_date?.slice(0, 4) || "TBA";
}

export function movieScore(movie: Movie): string {
  const value = Number(movie.vote_average || 0);
  return value > 0 ? value.toFixed(1) : "NR";
}

export function formatCount(value?: number | null): string {
  const numeric = Number(value || 0);
  return numeric > 0 ? numeric.toLocaleString() : "0";
}

export function compactGenres(genres?: string | string[] | null): string {
  if (!genres) return "Catalog";
  if (Array.isArray(genres)) {
    const valid = genres.map((g) => String(g).trim()).filter(Boolean);
    return valid.length > 0 ? valid.slice(0, 2).join(" / ") : "Catalog";
  }
  if (typeof genres !== "string") return "Catalog";
  return genres
    .split(/[,|]/)
    .map((genre) => genre.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" / ") || "Catalog";
}

export function selectTitleLabel(movie: Movie): string {
  const year = movieYear(movie);
  const titleHasYear = /\(\d{4}\)/.test(movie.title);
  const title = titleHasYear || year === "TBA" ? movie.title : `${movie.title} (${year})`;
  const genres = compactGenres(movie.genres).replaceAll(" / ", ", ");
  return genres === "Catalog" ? title : `${title} - ${genres}`;
}

export function formatMatchPercentage(rawScore?: number | null): number {
  if (rawScore === undefined || rawScore === null || !Number.isFinite(Number(rawScore))) {
    return 95;
  }
  const val = Number(rawScore);
  if (val <= 0) return 75;
  if (val <= 1.0) {
    return Math.max(65, Math.min(99, Math.round(val * 100)));
  }
  // Multi-hop graph / hybrid candidate score (e.g. 1.0 - 5.0)
  const normalized = Math.min(0.99, 0.72 + Math.tanh(val / 3.0) * 0.26);
  return Math.max(65, Math.min(99, Math.round(normalized * 100)));
}

export function confidence(movie: Movie): string {
  const score = formatMatchPercentage(movie.similarity_score);
  return `${score}% match`;
}

export function matchLabel(stage?: string | null): string {
  const normalized = (stage || "").toLowerCase();
  if (normalized.includes("llm") || normalized.includes("rerank")) return "AI rerank";
  if (normalized.includes("hybrid")) return "Hybrid rank";
  if (normalized.includes("dense") || normalized.includes("vector") || normalized.includes("faiss")) {
    return "Vector recall";
  }
  if (normalized.includes("sparse") || normalized.includes("tfidf") || normalized.includes("lexical")) {
    return "Lexical recall";
  }
  return "Content match";
}

export function cleanStage(stage?: string | null): string {
  return matchLabel(stage).replace(" rank", "").replace(" recall", "");
}

export function movieReasons(movie: Movie): string[] {
  if (movie.explanation?.length) return movie.explanation.slice(0, 2);
  if (movie.explanation_text) {
    return movie.explanation_text
      .split(/(?<=[.!?])\s+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 2);
  }
  const genres = compactGenres(movie.genres);
  return genres === "Catalog" ? [] : [`Shares ${genres.toLowerCase()} signals.`];
}

export function semanticDetails(movie: Movie): Record<string, unknown> | null {
  const signals = movie.retrieval_signals || movie.semantic_signals;
  const details = signals?.semantic_twin_details;
  return details && typeof details === "object" ? (details as Record<string, unknown>) : null;
}

export function semanticPercent(movie: Movie): string | null {
  const details = semanticDetails(movie);
  const raw = Number(details?.score ?? movie.retrieval_signals?.semantic_twin);
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return `${Math.max(1, Math.min(99, Math.round(raw * 100)))}% semantic`;
}

export function evidenceChips(movie: Movie): string[] {
  const details = semanticDetails(movie);
  if (!details) return [];
  const concepts = Array.isArray(details.shared_concepts) ? details.shared_concepts : [];
  const arcs = Array.isArray(details.shared_emotional_arcs) ? details.shared_emotional_arcs : [];
  const jobs = Array.isArray(details.shared_viewer_jobs) ? details.shared_viewer_jobs : [];
  return [...concepts, ...arcs, ...jobs]
    .map((item) => String(item).replaceAll("_", " "))
    .filter(Boolean)
    .slice(0, 4);
}

export function directorLabel(movie: Movie): string {
  if (movie.director) return movie.director;
  const reason = movie.explanation?.find((item) => item.toLowerCase().startsWith("same director"));
  const match = reason?.match(/\(([^)]+)\)/);
  return match?.[1] || "";
}

export function dedupeMovies(items: Movie[]): Movie[] {
  const seen = new Set<string>();
  return items.filter((movie) => {
    const key = movie.id ? `id:${movie.id}` : `title:${movie.title.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function serviceLabel(url: string): string {
  if (typeof window !== "undefined" && url.replace(/\/+$/, "") === window.location.origin.replace(/\/+$/, "")) {
    return "Same-origin API";
  }
  if (url.includes("hf.space")) return "HF Space API";
  if (url.includes("onrender.com")) return "Render API";
  return backendLabel(url);
}

export function loadRecentMovies(): Movie[] {
  try {
    const raw = safeGetLocalStorage(RECENT_STORAGE_KEY);
    const parsed = JSON.parse(raw || "[]") as Movie[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentMovies(movies: Movie[]) {
  try {
    safeSetLocalStorage(RECENT_STORAGE_KEY, JSON.stringify(movies.slice(0, 6)));
  } catch {
    // Local storage is optional; the app still works without it.
  }
}

const prefetchedMovieIds = new Set<number>();
let prefetchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export function prefetchMovie(movieId: number): void {
  if (!movieId || prefetchedMovieIds.has(movieId)) return;
  if (prefetchDebounceTimer) {
    clearTimeout(prefetchDebounceTimer);
  }
  prefetchDebounceTimer = setTimeout(() => {
    prefetchedMovieIds.add(movieId);
    void apiGet("/movie/" + movieId);
    void apiGet("/v1/recommendations/id/" + movieId, { n: 5 });
  }, 50);
}
