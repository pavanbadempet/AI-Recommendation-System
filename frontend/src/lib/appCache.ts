import { SEED_SHOWCASE_MOVIES } from "../seedShowcase";
import {
  safeGetLocalStorage,
  safeGetSessionStorage,
  safeSetLocalStorage,
  safeSetSessionStorage,
} from "../storage";
import { KNOWN_TRAILERS } from "../trailers";
import type { Movie } from "../types";

const SESSION_STORAGE_KEY = "nova_session_id_v1";
const SHOWCASE_STORAGE_KEY = "nova_cached_showcase_movies_v1";
const LATEST_STORAGE_KEY = "nova_cached_latest_movies_v1";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type SelectionSource =
  | "title_search"
  | "semantic_search"
  | "search_result"
  | "recommendation_card"
  | "recent_pick";

function loadCachedMovies(storageKey: string, fallback: () => Movie[]): Movie[] {
  try {
    const raw = safeGetLocalStorage(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Movie[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
      }
    }
  } catch {
    /* ignore storage parse errors */
  }
  return fallback();
}

function saveCachedMovies(storageKey: string, movies: Movie[]): void {
  try {
    if (movies.length > 0) {
      safeSetLocalStorage(storageKey, JSON.stringify(movies.slice(0, 30)));
    }
  } catch {
    /* ignore storage quota errors */
  }
}

export function loadCachedShowcaseMovies(): Movie[] {
  return loadCachedMovies(SHOWCASE_STORAGE_KEY, () => SEED_SHOWCASE_MOVIES);
}

export function saveCachedShowcaseMovies(movies: Movie[]): void {
  saveCachedMovies(SHOWCASE_STORAGE_KEY, movies);
}

export function loadCachedLatestMovies(): Movie[] {
  return loadCachedMovies(LATEST_STORAGE_KEY, () => SEED_SHOWCASE_MOVIES.slice().reverse());
}

export function saveCachedLatestMovies(movies: Movie[]): void {
  saveCachedMovies(LATEST_STORAGE_KEY, movies);
}

function createSessionId(): string {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function getSessionId(): string {
  try {
    const existing = safeGetSessionStorage(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const next = createSessionId();
    safeSetSessionStorage(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return createSessionId();
  }
}
