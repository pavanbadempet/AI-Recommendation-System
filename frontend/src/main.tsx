import React from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  BarChart3,
  Bookmark,
  Database,
  Film,
  Gauge,
  Loader2,
  Search,
  Server,
  Sparkles,
  X,
  User,
  LogOut,
  Network,
} from "lucide-react";
import {
  apiGet,
  artifactHealth,
  aiSearch,
  currentBackend,
  getMovie,
  getRecommendations,
  getUserRecommendations,
  loadTitles,
  pingApi,
  platformReadiness,
  platformStatus,
  recordEvent,
  searchMovies,
  getShowcaseMovies,
  semanticBenchmark,
} from "./api";
import type {
  AppPage,
  ArtifactHealth,
  EventPayload,
  Movie,
  MovieTitle,
  PlatformReadiness,
  PlatformStatus,
  SemanticBenchmark,
} from "./types";
import "./styles.css";
import "./apex-product.css";
import "./profile-sota.css";
import { ErrorBoundary } from "./ErrorBoundary";
import {
  safeGetLocalStorage,
  safeSetLocalStorage,
  safeRemoveLocalStorage,
  safeGetSessionStorage,
  safeSetSessionStorage,
} from "./storage";
import { SPOTLIGHT_IDS } from "./cinemaMeta";
import { SpotlightPalette } from "./SpotlightPalette";
import { MovieDialog } from "./components/MovieDialog";
import { HomePage } from "./components/HomePage";
import { SEED_SHOWCASE_MOVIES } from "./seedShowcase";
import { AuthModal } from "./components/AuthModal";
import { DiagnosticsPanel, MetricTile, QualityPanel, ReadinessPanel, StatusBadge, healthLabel, qualityLabel, readinessLabel, type CatalogState } from "./components/StatusPanels";
import { MovieSpotlight, RecommendationCard, ResultContextBar, type FeedbackValue, type ResultsKind } from "./components/RecommendationPanels";
import {
  dedupeMovies,
  handlePosterError,
  loadRecentMovies,
  movieYear,
  posterUrl,
  prefetchMovie,
  saveRecentMovies,
  selectTitleLabel,
} from "./movieHelpers";
export { MovieDialog, prefetchMovie };
const Dashboard = React.lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const KnowledgeGraphPage = React.lazy(() => import("./pages/KnowledgeGraph").then(m => ({ default: m.KnowledgeGraphPage })));
const EvaluationPage = React.lazy(() => import("./pages/Evaluation").then(m => ({ default: m.EvaluationPage })));
const UserProfilePage = React.lazy(() => import("./pages/UserProfile").then(m => ({ default: m.UserProfilePage })));
const AdminPanel = React.lazy(() => import("./pages/AdminPanel").then(m => ({ default: m.AdminPanel })));
const LandingPage = React.lazy(() => import("./pages/Landing").then(m => ({ default: m.LandingPage })));
const SignupPage = React.lazy(() => import("./pages/Signup").then(m => ({ default: m.SignupPage })));
const PricingPage = React.lazy(() => import("./pages/Pricing").then(m => ({ default: m.PricingPage })));
const GettingStartedPage = React.lazy(() => import("./pages/GettingStarted").then(m => ({ default: m.GettingStartedPage })));
const StatusPage = React.lazy(() => import("./pages/Status").then(m => ({ default: m.StatusPage })));
const VectorSpace = React.lazy(() => import("./VectorSpace").then(m => ({ default: m.VectorSpace })));
const DataEngineeringPage = React.lazy(() => import("./pages/DataEngineering").then(m => ({ default: m.DataEngineeringPage })));

function SuspenseFallback() {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "200px", width: "100%", height: "100%" }}>
      <Loader2 className="spin" size={28} style={{ color: "var(--accent)" }} />
    </div>
  );
}


const SESSION_STORAGE_KEY = "nova_session_id_v1";
const SHOWCASE_STORAGE_KEY = "nova_cached_showcase_movies_v1";
const LATEST_STORAGE_KEY = "nova_cached_latest_movies_v1";
const TITLE_CATALOG_LIMIT = 5000;

import { KNOWN_TRAILERS } from "./trailers";
export { KNOWN_TRAILERS };

type SearchMode = "title" | "semantic";
type SelectionSource = "title_search" | "semantic_search" | "search_result" | "recommendation_card" | "recent_pick";

export function getPageFromPath(pathname: string): AppPage {
  const clean = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (clean === "/search") return "search";
  if (clean === "/discover") return "search";
  if (clean === "/3d-galaxy" || clean === "/vector-space" || clean === "/galaxy") return "vector-space";
  if (clean === "/data-platform" || clean === "/platform" || clean === "/pipeline") return "data-platform";
  if (clean === "/watchlist" || clean === "/profile") return "profile";
  if (clean === "/dashboard") return "dashboard";
  if (clean === "/knowledge-graph" || clean === "/graph") return "knowledge-graph";
  if (clean === "/evaluation" || clean === "/eval") return "evaluation";
  if (clean === "/admin") return "admin";
  if (clean === "/landing") return "landing";
  if (clean === "/signup") return "signup";
  if (clean === "/pricing") return "pricing";
  if (clean === "/getting-started") return "getting-started";
  if (clean === "/status") return "status";
  return "home";
}

export function pageToPath(targetPage: AppPage, searchMode?: SearchMode): string {
  switch (targetPage) {
    case "home": return "/";
    case "search": return searchMode === "semantic" ? "/discover" : "/search";
    case "vector-space": return "/3d-galaxy";
    case "data-platform": return "/data-platform";
    case "profile": return "/watchlist";
    case "dashboard": return "/dashboard";
    case "knowledge-graph": return "/knowledge-graph";
    case "evaluation": return "/evaluation";
    case "admin": return "/admin";
    case "landing": return "/landing";
    case "signup": return "/signup";
    case "pricing": return "/pricing";
    case "getting-started": return "/getting-started";
    case "status": return "/status";
    default: return "/";
  }
}

function loadCachedShowcaseMovies(): Movie[] {
  try {
    const raw = safeGetLocalStorage(SHOWCASE_STORAGE_KEY);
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
    /* ignore */
  }
  return SEED_SHOWCASE_MOVIES;
}

function saveCachedShowcaseMovies(movies: Movie[]) {
  try {
    if (movies.length > 0) {
      safeSetLocalStorage(SHOWCASE_STORAGE_KEY, JSON.stringify(movies.slice(0, 30)));
    }
  } catch {
    /* ignore */
  }
}

function loadCachedLatestMovies(): Movie[] {
  try {
    const raw = safeGetLocalStorage(LATEST_STORAGE_KEY);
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
    /* ignore */
  }
  return SEED_SHOWCASE_MOVIES.slice().reverse();
}

function saveCachedLatestMovies(movies: Movie[]) {
  try {
    if (movies.length > 0) {
      safeSetLocalStorage(LATEST_STORAGE_KEY, JSON.stringify(movies.slice(0, 30)));
    }
  } catch {
    /* ignore */
  }
}

function createSessionId(): string {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getSessionId(): string {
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

function App() {
  const [token, setToken] = React.useState<string | null>(() => safeGetLocalStorage("nova_jwt_token"));
  const [username, setUsername] = React.useState<string | null>(() => safeGetLocalStorage("nova_username"));
  const [page, setPage] = React.useState<AppPage>(() => typeof window !== "undefined" ? getPageFromPath(window.location.pathname) : "home");
  const [showAuthModal, setShowAuthModal] = React.useState(false);
  const [showPalette, setShowPalette] = React.useState(false);
  const [titles, setTitles] = React.useState<MovieTitle[]>([]);
  const [titleQuery, setTitleQuery] = React.useState("");
  const [mode, setMode] = React.useState<SearchMode>("title");
  const [selectedMovie, setSelectedMovie] = React.useState<Movie | null>(null);
  const [results, setResults] = React.useState<Movie[]>([]);
  const [resultsKind, setResultsKind] = React.useState<ResultsKind>("idle");
  const [catalogState, setCatalogState] = React.useState<CatalogState>("booting");
  const [backend, setBackend] = React.useState(currentBackend());
  const [notice, setNotice] = React.useState("Connecting to recommendation API");
  const [retryCount, setRetryCount] = React.useState(0);
  const [isSearching, setIsSearching] = React.useState(false);
  const [isSelecting, setIsSelecting] = React.useState(false);
  const [loadingRecs, setLoadingRecs] = React.useState(false);
  const [_lastUpdated, setLastUpdated] = React.useState("");
  const [platform, setPlatform] = React.useState<PlatformStatus | null>(null);
  const [readinessReport, setReadinessReport] = React.useState<PlatformReadiness | null>(null);
  const [artifactReport, setArtifactReport] = React.useState<ArtifactHealth | null>(null);
  const [qualityReport, setQualityReport] = React.useState<SemanticBenchmark | null>(null);
  const [signalsLoading, setSignalsLoading] = React.useState(false);
  const [recentMovies, setRecentMovies] = React.useState<Movie[]>(() => loadRecentMovies());
  const [feedbackByMovieId, setFeedbackByMovieId] = React.useState<Record<number, FeedbackValue>>({});
  const [feedbackNotice, setFeedbackNotice] = React.useState("");
  const [lastRecommendationRequestId, setLastRecommendationRequestId] = React.useState<string | null>(null);
  const [recommendationSource, setRecommendationSource] = React.useState<Movie | null>(null);
  const [dialogMovie, setDialogMovie] = React.useState<Movie | null>(null);
  const [titleSelectOpen, setTitleSelectOpen] = React.useState(false);
  const [homeMovies, setHomeMovies] = React.useState<Movie[]>(() => loadCachedShowcaseMovies());
  const [homeHeroIndex, setHomeHeroIndex] = React.useState(() => {
    const cached = loadCachedShowcaseMovies();
    for (const id of SPOTLIGHT_IDS) {
      const idx = cached.findIndex((m) => m.id === id);
      if (idx >= 0) return idx;
    }
    const idx = cached.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
    return idx >= 0 ? idx : 0;
  });

  React.useEffect(() => {
    function handleSpotlightShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleSpotlightShortcut);
    return () => window.removeEventListener("keydown", handleSpotlightShortcut);
  }, []);
  const [homeLoading, setHomeLoading] = React.useState(false);
  const [homeError, setHomeError] = React.useState("");
  const [forYouMovies, setForYouMovies] = React.useState<Movie[]>([]);
  const [forYouLoading, setForYouLoading] = React.useState(false);
  const [latestMovies, setLatestMovies] = React.useState<Movie[]>(() => loadCachedLatestMovies());
  const [latestLoading, setLatestLoading] = React.useState(false);
  const [homeMode, setHomeMode] = React.useState<"foryou" | "latest" | "trending">(() => loadRecentMovies().length > 0 ? "foryou" : "trending");
  const [sessionId] = React.useState(() => getSessionId());
  const [isMobileViewport, setIsMobileViewport] = React.useState(() => typeof window !== "undefined" ? window.innerWidth <= 768 : false);
  const [showMoreDrawer, setShowMoreDrawer] = React.useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredPrompt, setDeferredPrompt] = React.useState<any>(null);

  React.useEffect(() => {
    function handleInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e);
    }
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
  }, []);

  React.useEffect(() => {
    function handleResize() {
      setIsMobileViewport(window.innerWidth <= 768);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobileMode = isMobileViewport;
  const titleSelectRef = React.useRef<HTMLDivElement>(null);
  const bootstrapped = React.useRef(false);
  const loadedPlatform = React.useRef(false);
  const loadedHomeShowcase = React.useRef(false);
  const _loadedForYou = React.useRef(false);
  const userStarted = React.useRef(false);
  const activeQuery = titleQuery;
  const hasTitleQuery = titleQuery.trim().length > 0;
  const selectedTitleLabel = selectedMovie ? selectTitleLabel(selectedMovie) : "";
  const isSelectedTitleQuery = Boolean(selectedMovie && titleQuery === selectedTitleLabel);
  const isEditingTitle = Boolean(selectedMovie && hasTitleQuery && !isSelectedTitleQuery);
  const showTitleSuggestions = titleSelectOpen && hasTitleQuery && !isSelectedTitleQuery;
  const showNotice = catalogState !== "ready";

  const filteredTitles = React.useMemo(() => {
    const normalized = titleQuery.trim().toLowerCase();
    if (!normalized) return titles.slice(0, 34);
    const scoreTitle = (title: string) => {
      const value = title.toLowerCase();
      const cleanValue = value.replace(/^the\s+/, "");
      const index = Math.min(
        value.includes(normalized) ? value.indexOf(normalized) : Number.POSITIVE_INFINITY,
        cleanValue.includes(normalized) ? cleanValue.indexOf(normalized) : Number.POSITIVE_INFINITY,
      );
      const prefix = value.startsWith(normalized) || cleanValue.startsWith(normalized) ? 0 : 1;
      const exact = value === normalized || cleanValue === normalized ? 0 : 1;
      return { exact, prefix, index, length: value.length, value };
    };

    return titles
      .filter((item) => item.title.toLowerCase().replace(/^the\s+/, "").includes(normalized) || item.title.toLowerCase().includes(normalized))
      .sort((a, b) => {
        const left = scoreTitle(a.title);
        const right = scoreTitle(b.title);
        return (
          left.exact - right.exact ||
          left.prefix - right.prefix ||
          left.index - right.index ||
          left.length - right.length ||
          left.value.localeCompare(right.value)
        );
      })
      .slice(0, 34);
  }, [titles, titleQuery]);

  const resultHeading =
    resultsKind === "recommendations"
      ? `Recommendations similar to ${(recommendationSource || selectedMovie)?.title || "this title"}`
      : "Search matches";

  const prefetchSetRef = React.useRef<Set<number>>(new Set());
  const _prefetchMovieIntent = React.useCallback((movieId?: number) => {
    if (!movieId || prefetchSetRef.current.has(movieId)) return;
    prefetchSetRef.current.add(movieId);
    void getRecommendations(movieId, 8, 5000).catch(() => {});
  }, []);

  function rememberMovie(movie: Movie) {
    const next = dedupeMovies([movie, ...recentMovies]).slice(0, 6);
    setRecentMovies(next);
    saveRecentMovies(next);
  }

  const handleTrailerResolvedInApp = React.useCallback((movieId: number, trailerKey: string) => {
    setHomeMovies((prev) => {
      const idx = prev.findIndex((m) => m.id === movieId);
      if (idx >= 0 && !prev[idx].trailer_key) {
        const next = [...prev];
        next[idx] = { ...next[idx], trailer_key: trailerKey };
        saveCachedShowcaseMovies(next);
        return next;
      }
      return prev;
    });
  }, []);

  function emitBehaviorEvent(payload: EventPayload) {
    const eventPayload: EventPayload = {
      ...payload,
      session_id: payload.session_id || sessionId,
      user_id: payload.user_id || username || undefined,
      metadata: {
        client: "react",
        surface: "web",
        auth_state: username ? "authenticated" : "anonymous",
        username: username || undefined,
        ...(payload.metadata || {}),
      },
    };
    if (eventPayload.movie_id !== null && eventPayload.movie_id !== undefined && !eventPayload.content_id) {
      eventPayload.content_id = String(eventPayload.movie_id);
    }

    void recordEvent(eventPayload).catch((error) => {
      console.warn("Behavior event was not recorded", error);
    });
  }

  async function loadHomeShowcase() {
    setHomeLoading(true);
    setHomeError("");

    // Phase 1: Instant showcase from in-memory catalog (no TMDB, no ML — sub-200ms)
    try {
      const showcaseResponse = await getShowcaseMovies(30);
      if (showcaseResponse.data && showcaseResponse.data.length > 0) {
        const movies = dedupeMovies(showcaseResponse.data).slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setBackend(showcaseResponse.baseUrl);
        setHomeMovies(movies);
        saveCachedShowcaseMovies(movies);
        const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
        setCatalogState("ready");
        setHomeLoading(false);

        // Phase 2: Lazy-warmup ML recommendations in background for For You rail
        const seeds = [155, 27205, 157336, 680, 238];
        const seedId = seeds[Math.floor(Math.random() * seeds.length)];
        getRecommendations(seedId, 10, 8000)
          .then((recResponse) => {
            const recMovies = dedupeMovies(recResponse.data.recommendations || []).slice(0, 10).map((m) => ({
              ...m,
              trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
            }));
            if (recMovies.length > 0) {
              setForYouMovies(recMovies);
            }
          })
          .catch(() => { /* Showcase already visible, ML upgrade is optional */ });
        return;
      }
    } catch (e) {
      console.warn("[SHOWCASE] Fast showcase unavailable, falling back:", e);
    }

    // Phase 1b fallback: search query (still fast, just reads DB)
    try {
      const searchResponse = await searchMovies("Batman");
      if (searchResponse.data && searchResponse.data.length > 0) {
        const movies = dedupeMovies(searchResponse.data).slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setBackend(searchResponse.baseUrl);
        setHomeMovies(movies);
        saveCachedShowcaseMovies(movies);
        const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
        setCatalogState("ready");
      } else if (homeMovies.length === 0) {
        setHomeError("No movies found in catalog.");
      }
    } catch (error) {
      if (homeMovies.length === 0) {
        setHomeError(error instanceof Error ? error.message : "Movies unavailable during warmup.");
      }
    } finally {
      setHomeLoading(false);
    }
  }

  async function loadForYouShowcase(userId?: string) {
    setForYouLoading(true);
    try {
      if (userId && userId !== "Guest") {
        try {
          const response = await getUserRecommendations(userId, 8);
          const movies = dedupeMovies(response.data || []).slice(0, 8).map((m) => ({
            ...m,
            trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
          }));
          if (movies.length > 0) {
            setForYouMovies(movies);
            setBackend(response.baseUrl);
            const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
            setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
            return;
          }
        } catch {
          // If user recs fails (e.g. 401 unauthenticated), proceed to recent movies fallback
        }
      }
      const recent = loadRecentMovies();
      if (recent.length > 0 && recent[0].id) {
        const response = await getRecommendations(recent[0].id, 8, 4000);
        const movies = dedupeMovies(response.data.recommendations || []).slice(0, 8).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        if (movies.length > 0) {
          setForYouMovies(movies);
          const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
          setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
          return;
        }
      }
      // If neither personalized source was available, fall back to trending
      setHomeMode("trending");
    } catch {
      // Fall back to trending silently
      setHomeMode("trending");
    } finally {
      setForYouLoading(false);
    }
  }

  async function loadLatestShowcase() {
    setLatestLoading(true);
    try {
      // Fetch real latest/trending movies from TMDB via backend
      const response = await apiGet<Movie[]>("/movies/latest", { limit: 8 }, 6000);
      const movies = response.data || [];
      if (movies.length > 0) {
        const deduped = dedupeMovies(movies).slice(0, 8).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setLatestMovies(deduped);
        saveCachedLatestMovies(deduped);
        const playableIdx = deduped.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
      }
      setCatalogState("ready");
    } catch { /* silent fallback */ }
    finally { setLatestLoading(false); }
  }

  function selectMovie(movie: Movie, source: SelectionSource, track = true) {
    setSelectedMovie(movie);
    rememberMovie(movie);
    if (!track) return;
    emitBehaviorEvent({
      event_type: "view",
      movie_id: movie.id,
      metadata: {
        source,
        title: movie.title,
        results_kind: resultsKind,
      },
    });
  }

  function selectResultMovie(movie: Movie) {
    if (resultsKind === "recommendations") {
      const sourceMovie = recommendationSource || selectedMovie;
      emitBehaviorEvent({
        event_type: "click",
        movie_id: movie.id,
        source_content_id: sourceMovie ? String(sourceMovie.id) : undefined,
        request_id: lastRecommendationRequestId,
        metadata: {
          title: movie.title,
          source_title: sourceMovie?.title,
          retrieval_stage: movie.retrieval_stage,
          similarity_score: movie.similarity_score,
        },
      });
      rememberMovie(movie);
      setDialogMovie(movie);
      return;
    }
    setDialogMovie(movie);
    selectMovie(movie, "search_result");
  }

  function recordFeedback(movie: Movie, value: FeedbackValue) {
    const rating = value === "positive" ? 5 : 1;
    const sourceMovie = resultsKind === "recommendations" ? recommendationSource || selectedMovie : selectedMovie;
    setFeedbackByMovieId((current) => ({ ...current, [movie.id]: value }));
    setFeedbackNotice(value === "positive" ? "Preference saved" : "Negative signal saved");
    emitBehaviorEvent({
      event_type: "rating",
      movie_id: movie.id,
      source_content_id: sourceMovie && sourceMovie.id !== movie.id ? String(sourceMovie.id) : undefined,
      rating,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        source_title: sourceMovie?.title,
        sentiment: value,
        results_kind: resultsKind,
        retrieval_stage: movie.retrieval_stage,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  function recordRating(movie: Movie, stars: number) {
    const sourceMovie = resultsKind === "recommendations" ? recommendationSource || selectedMovie : selectedMovie;
    emitBehaviorEvent({
      event_type: "rating",
      movie_id: movie.id,
      source_content_id: sourceMovie && sourceMovie.id !== movie.id ? String(sourceMovie.id) : undefined,
      rating: stars,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        source_title: sourceMovie?.title,
        sentiment: stars >= 4 ? "positive" : stars <= 2 ? "negative" : "neutral",
        stars,
        results_kind: resultsKind,
        retrieval_stage: movie.retrieval_stage,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  function handleWatchlistToggle(movie: Movie, added: boolean) {
    emitBehaviorEvent({
      event_type: added ? "watchlist_add" : "watchlist_remove",
      movie_id: movie.id,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        action: added ? "watchlist_add" : "watchlist_remove",
        results_kind: resultsKind,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  async function bootstrap(silent = false) {
    setCatalogState(silent ? "warming" : "booting");
    setNotice(silent ? "Checking the service again" : "Connecting to recommendation API");
    try {
      const ping = await pingApi();
      setBackend(ping.baseUrl);
      setNotice("Service online. Loading catalog.");

      const result = await loadTitles(TITLE_CATALOG_LIMIT);
      setTitles(result.data);
      setBackend(result.baseUrl);
      setCatalogState("ready");
      setRetryCount(0);
      setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setNotice(`${result.data.length.toLocaleString()} searchable titles loaded`);
    } catch (error) {
      setCatalogState("warming");
      setRetryCount((count) => count + 1);
      setNotice(error instanceof Error ? `Service warming. ${error.message}` : "Service warming.");
    }
  }

  function loadOperationalSignals() {
    setSignalsLoading(true);

    const settle = <T,>(request: Promise<{ data: T; baseUrl: string }>, onValue: (data: T, baseUrl: string) => void) =>
      request
        .then((response) => {
          setBackend(response.baseUrl);
          onValue(response.data, response.baseUrl);
          return true;
        })
        .catch((error) => {
          console.warn("Operational signal unavailable", error);
          return false;
        });

    const requests = [
      settle(platformStatus(), (data) => setPlatform(data)),
      settle(platformReadiness(true, 10), (data) => setReadinessReport(data)),
      settle(artifactHealth(), (data) => setArtifactReport(data)),
      settle(semanticBenchmark(10), (data) => setQualityReport(data)),
    ];

    void Promise.all(requests).then((results) => {
      setSignalsLoading(false);
      if (results.every((success) => !success)) {
        loadedPlatform.current = false;
      }
    });
  }

  React.useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    void bootstrap();
  }, []);

  React.useEffect(() => {
    if (loadedHomeShowcase.current) return;
    loadedHomeShowcase.current = true;
    void loadHomeShowcase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    void loadForYouShowcase(username || "Guest");
  }, [username]);

  const loadedLatest = React.useRef(false);
  React.useEffect(() => {
    if (loadedLatest.current) return;
    loadedLatest.current = true;
    void loadLatestShowcase();
  }, []);

  React.useEffect(() => {
    if (catalogState !== "warming") return;
    const delay = Math.min(30000, 7000 + retryCount * 4000);
    const retry = window.setTimeout(() => void bootstrap(true), delay);
    return () => window.clearTimeout(retry);
  }, [catalogState, retryCount]);

  React.useEffect(() => {
    if (catalogState === "ready") {
      if (homeMovies.length === 0 && !homeLoading) {
        void loadHomeShowcase();
      }
      if (latestMovies.length === 0 && !latestLoading) {
        void loadLatestShowcase();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogState, homeMovies.length, homeLoading, latestMovies.length, latestLoading]);

  React.useEffect(() => {
    if (catalogState !== "ready" || loadedPlatform.current) return;
    loadedPlatform.current = true;
    const timer = window.setTimeout(() => {
      loadOperationalSignals();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [catalogState]);

  React.useEffect(() => {
    const query = titleQuery.trim();
    if (!query) {
      setResults([]);
      setResultsKind("idle");
      return;
    }
    if (selectedMovie && query === selectTitleLabel(selectedMovie)) {
      return;
    }

    const delay = mode === "semantic" ? 1000 : 300;
    const timer = window.setTimeout(() => {
      void runSearch(mode);
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleQuery, mode]);

  async function chooseTitle(
    item: MovieTitle,
    options: { track?: boolean; autoRecommend?: boolean } = {},
  ) {
    setIsSelecting(true);
    setTitleQuery(item.title);
    setResults([]);
    setResultsKind("idle");
    setLastRecommendationRequestId(null);
    setRecommendationSource(null);
    setFeedbackByMovieId({});
    setFeedbackNotice("");
    setNotice("Opening title");
    try {
      const result = await getMovie(item.id);
      setBackend(result.baseUrl);
      setTitleQuery(selectTitleLabel(result.data));
      setTitleSelectOpen(false);
      selectMovie(result.data, "title_search", options.track ?? true);
      setCatalogState("ready");
      setNotice("Title ready");
      if (options.autoRecommend) {
        void recommend(result.data);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Title unavailable");
    } finally {
      setIsSelecting(false);
    }
  }

  async function runSearch(searchMode: SearchMode = mode, queryOverride?: string) {
    const query = (queryOverride ?? titleQuery).trim();
    if (!query) return;

    if (searchMode === "title" && !queryOverride && isSelectedTitleQuery && selectedMovie) {
      await recommend(selectedMovie);
      return;
    }
    setIsSearching(true);
    setNotice(searchMode === "semantic" ? "Searching by intent" : "Searching catalog");
    setResults([]);
    setResultsKind("search");
    setLastRecommendationRequestId(null);
    setRecommendationSource(null);
    setFeedbackByMovieId({});
    setFeedbackNotice("");
    emitBehaviorEvent({
      event_type: "search",
      query_text: query,
      metadata: {
        mode: searchMode,
      },
    });
    try {
      const response = searchMode === "semantic" ? await aiSearch(query) : await searchMovies(query);
      const movies = dedupeMovies(response.data);
      setBackend(response.baseUrl);
      setResults(movies);
      if (movies[0]) {
        selectMovie(movies[0], searchMode === "semantic" ? "semantic_search" : "title_search");
      } else {
        setSelectedMovie(null);
      }
      setCatalogState("ready");
      setNotice(`${movies.length} matches`);
    } catch (error) {
      setCatalogState("error");
      setNotice(error instanceof Error ? error.message : "Search unavailable");
    } finally {
      setIsSearching(false);
    }
  }

  async function recommend(movie = selectedMovie) {
    if (!movie) return;
    setLoadingRecs(true);
    setNotice("Ranking candidates");
    try {
      const response = await getRecommendations(movie.id, 16);
      const recommendations = dedupeMovies(response.data.recommendations);
      setBackend(response.baseUrl);
      setRecommendationSource(response.data.query_movie);
      selectMovie(response.data.query_movie, "search_result", false);
      setResults(recommendations);
      setResultsKind("recommendations");
      setFeedbackByMovieId({});
      setFeedbackNotice("");
      setLastRecommendationRequestId(response.data.request_id || null);
      setCatalogState("ready");
      setNotice(`${recommendations.length} recommendations ranked`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Recommendations unavailable");
    } finally {
      setLoadingRecs(false);
    }
  }

  const navigateTo = React.useCallback((targetPage: AppPage, options?: { mode?: SearchMode; replace?: boolean }) => {
    setPage(targetPage);
    setDialogMovie(null);
    setTitleSelectOpen(false);
    if (targetPage === "search" && options?.mode) {
      setMode(options.mode);
    }
    const path = pageToPath(targetPage, options?.mode || (targetPage === "search" ? mode : undefined));
    if (typeof window !== "undefined" && window.history) {
      if (options?.replace) {
        window.history.replaceState({ page: targetPage, mode: options?.mode }, "", path);
      } else {
        window.history.pushState({ page: targetPage, mode: options?.mode }, "", path);
      }
    }
  }, [mode]);

  function openHome() {
    navigateTo("home");
  }

  function openSearch(searchMode?: "title" | "semantic") {
    navigateTo("search", { mode: searchMode });
    // Auto-expand semantic section and focus the right input after render
    if (searchMode === "semantic") {
      setTimeout(() => {
        const details = document.querySelector(".semantic-expander") as HTMLDetailsElement | null;
        if (details) details.open = true;
        const input = document.getElementById("semantic-search") as HTMLInputElement | null;
        if (input) input.focus();
      }, 100);
    } else if (searchMode === "title") {
      setTimeout(() => {
        const input = document.getElementById("title-search") as HTMLInputElement | null;
        if (input) input.focus();
      }, 100);
    }
  }

  // Browser back/forward button support
  React.useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      const state = event.state;
      if (state?.page) {
        setPage(state.page);
        if (state.mode) setMode(state.mode);
        setDialogMovie(null);
      } else if (typeof window !== "undefined") {
        const pageFromPath = getPageFromPath(window.location.pathname);
        setPage(pageFromPath);
        setDialogMovie(null);
      }
    }
    window.addEventListener("popstate", handlePopState);
    if (typeof window !== "undefined" && window.history) {
      const initialPath = pageToPath(page, mode);
      window.history.replaceState({ page, mode }, "", initialPath);
    }
    return () => window.removeEventListener("popstate", handlePopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catalogValue = platform?.movie_count || titles.length;
  const rankerValue = platform?.ranker?.available ? "Learned" : "Hybrid";
  const innerPages: AppPage[] = [
    "vector-space",
    "data-platform",
    "dashboard",
    "knowledge-graph",
    "evaluation",
    "profile",
    "admin",
  ];
  const isAppPage = ["home", "search", ...innerPages].includes(page);

  // ── Full-screen marketing pages (no app shell) ───────────────────────────
  if (page === "landing") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <LandingPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "signup") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <SignupPage
          onNavigate={(p) => navigateTo(p as AppPage)}
          onLoginSuccess={(tok, user) => { setToken(tok); setUsername(user); }}
        />
      </React.Suspense>
    );
  }
  if (page === "pricing") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <PricingPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "getting-started") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <GettingStartedPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "status") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <StatusPage />
      </React.Suspense>
    );
  }

  // ── App Shell Pages (Browse, Search, Dashboard, KG, Eval, Profile, Admin) ─
  const isEngineeringShowcase = ["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page);

  if (isAppPage && isMobileMode) {
    const mobileContent = (
      <div className="iphone-screen">
        <div className="mobile-screen-orb" />

        {/* Simplified Sticky Header */}
        <header className="topbar" style={{ position: "sticky", top: 0, width: "100%", zIndex: 100 }}>
          <button className="brand-logo" type="button" onClick={openHome} style={{ fontSize: "1.3rem" }}>NOVA</button>
          <div className="topbar-right" style={{ gap: "12px" }}>
            <StatusBadge state={catalogState} backend={backend} />
            {username ? (
              <div className="user-profile-menu" style={{ padding: "4px 12px" }}>
                <button className="profile-btn" type="button" onClick={() => navigateTo("profile")}>
                  <strong>{username}</strong>
                </button>
              </div>
            ) : (
              <button className="signin-nav-btn" type="button" onClick={() => setShowAuthModal(true)}>
                Sign In
              </button>
            )}
          </div>
        </header>

        {isEngineeringShowcase && (
          <nav className="showcase-subnav-strip" aria-label="Engineering Showcase Sub-navigation">
            <span className="showcase-subnav-label">Engineering Suite</span>
            <button
              className={`showcase-subnav-tab ${page === "data-platform" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("data-platform")}
            >
              <Database size={14} />
              <span>Architecture & Delta Lake</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "dashboard" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("dashboard")}
            >
              <Activity size={14} />
              <span>System Telemetry</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "evaluation" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("evaluation")}
            >
              <BarChart3 size={14} />
              <span>Model Evaluation</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "knowledge-graph" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("knowledge-graph")}
            >
              <Network size={14} />
              <span>Knowledge Graph</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "vector-space" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("vector-space")}
            >
              <Sparkles size={14} />
              <span>3D Galaxy</span>
            </button>
          </nav>
        )}

        {/* Content Area */}
        <div className="mobile-shell-content">
          {page === "home" && (
            <HomePage
              movies={homeMovies}
              heroIndex={homeHeroIndex}
              loading={homeLoading}
              error={homeError}
              onHeroIndex={setHomeHeroIndex}
              onOpenMovie={setDialogMovie}
              recentMovies={recentMovies}
              forYouMovies={forYouMovies}
              forYouLoading={forYouLoading}
              latestMovies={latestMovies}
              latestLoading={latestLoading}
              homeMode={homeMode}
              onToggleMode={setHomeMode}
              onHoverMovie={_prefetchMovieIntent}
              onTrailerResolved={handleTrailerResolvedInApp}
              onToggleWatchlist={handleWatchlistToggle}
            />
          )}

          {page === "search" && (
            <main className="search-page-layout">
              {/* Metrics strip in 2x2 grid */}
              <section className="metrics-strip" aria-label="Platform snapshot" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px", marginBottom: "16px" }}>
                <MetricTile icon={<Database size={14} />} label="Catalog" value={catalogValue ? catalogValue.toLocaleString() : "Loading"} />
                <MetricTile icon={<Server size={14} />} label="Readiness" value={readinessLabel(readinessReport)} />
                <MetricTile icon={<Gauge size={14} />} label="Quality" value={qualityLabel(qualityReport)} />
                <MetricTile icon={<Activity size={14} />} label="Artifacts" value={healthLabel(artifactReport)} />
              </section>

              <section className="workspace" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="control-panel" style={{ padding: "16px", borderRadius: "16px" }}>
                  <div className="title-select" ref={titleSelectRef}>
                    <div className="search-box title-select-box" style={{ padding: "4px 8px" }}>
                      {mode === "semantic" ? <Sparkles size={16} className="mode-icon-semantic" /> : <Search size={16} />}
                      <input
                        id="title-search"
                        value={titleQuery}
                        onChange={(event) => {
                          userStarted.current = true;
                          setMode(mode);
                          setTitleQuery(event.target.value);
                          setTitleSelectOpen(true);
                          if (selectedMovie && event.target.value !== selectedTitleLabel) {
                            setSelectedMovie(null);
                            setResults([]);
                            setResultsKind("idle");
                            setRecommendationSource(null);
                            setDialogMovie(null);
                            setLastRecommendationRequestId(null);
                          }
                        }}
                        onFocus={() => setTitleSelectOpen(true)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setTitleSelectOpen(false);
                            return;
                          }
                          if (event.key === "Enter") {
                            event.preventDefault();
                            setTitleSelectOpen(false);
                            void runSearch(mode);
                          }
                        }}
                        placeholder={mode === "title" ? "Movie title..." : "Plot, mood..."}
                        style={{ fontSize: "0.82rem" }}
                      />
                      <button
                        className={`mode-toggle-btn ${mode === "semantic" ? "semantic-active" : ""}`}
                        type="button"
                        onClick={() => setMode(mode === "title" ? "semantic" : "title")}
                        style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                      >
                        {mode === "semantic" ? <Sparkles size={12} /> : <Search size={12} />}
                      </button>
                    </div>

                    {showTitleSuggestions && mode === "title" && (
                      <div className="title-list" style={{ maxHeight: "200px" }}>
                        {filteredTitles.slice(0, 8).map((item) => (
                          <button
                            type="button"
                            key={`${item.id}-${item.title}`}
                            onClick={() => void chooseTitle(item, { autoRecommend: true })}
                            style={{ fontSize: "0.82rem", padding: "8px 12px" }}
                          >
                            {item.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="result-panel">
                  {selectedMovie && !isEditingTitle ? (
                    <MovieSpotlight
                      movie={selectedMovie}
                      loading={loadingRecs}
                      onRecommend={() => void recommend()}
                      userId={username}
                      sessionId={sessionId}
                    />
                  ) : null}

                  {isSearching || loadingRecs ? (
                    <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
                      <Loader2 className="spin" size={28} style={{ color: "var(--accent)" }} />
                    </div>
                  ) : results.length > 0 ? (
                    <section className="results-section">
                      <div className="section-title" style={{ fontSize: "0.95rem", margin: "12px 0 6px" }}>
                        <h2>{resultsKind === "recommendations" ? "Similar Movies" : "Search Results"}</h2>
                      </div>
                      <div className="poster-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px" }}>
                        {results.map((movie, index) => (
                          <RecommendationCard
                            key={`${movie.id}-${movie.title}`}
                            movie={movie}
                            rank={index + 1}
                            onSelect={selectResultMovie}
                            feedback={feedbackByMovieId[movie.id]}
                            onFeedback={recordFeedback}
                          />
                        ))}
                      </div>
                    </section>
                  ) : (
                    /* Show trending keywords and popular searches on mobile search if empty */
                    !selectedMovie && (
                      <div className="search-suggestions" style={{ marginTop: "16px" }}>
                        <div style={{ marginBottom: "20px" }}>
                          <span style={{ fontSize: "0.72rem", color: "var(--accent)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Intent filter</span>
                          <h3 style={{ fontSize: "0.95rem", color: "#fff", fontWeight: 700, margin: "2px 0 10px", fontFamily: "var(--font-headline)" }}>Trending Searches</h3>
                          <div className="search-tags" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                            {["Batman", "Godfather", "Inception", "Sci-Fi", "Action", "Thriller"].map((tag) => (
                              <button
                                key={tag}
                                className="suggestion-tag-btn"
                                type="button"
                                onClick={() => {
                                  setTitleQuery(tag);
                                  void runSearch("title", tag);
                                }}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>

                        {latestMovies.length > 0 && (
                          <div>
                            <div className="section-title" style={{ fontSize: "0.95rem", margin: "16px 0 10px" }}>
                              <h2>Popular Searches</h2>
                            </div>
                            <div className="poster-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "12px" }}>
                              {latestMovies.slice(0, 4).map((movie) => (
                                <button
                                  type="button"
                                  key={`mobile-popular-${movie.id}`}
                                  className="popular-search-card"
                                  onPointerEnter={() => prefetchMovie(movie.id)}
                                  onClick={() => {
                                    setTitleQuery(selectTitleLabel(movie));
                                    selectMovie(movie, "title_search");
                                    void recommend(movie);
                                  }}
                                  style={{
                                    background: "rgba(255,255,255,0.02)",
                                    border: "1px solid rgba(255,255,255,0.05)",
                                    borderRadius: "16px",
                                    padding: "10px",
                                    cursor: "pointer",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "8px",
                                    textAlign: "left",
                                    transition: "all 0.2s ease"
                                  }}
                                >
                                  <img
                                    src={posterUrl(movie.poster_path)}
                                    alt={movie.title}
                                    loading="lazy"
                                    onError={handlePosterError}
                                    style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover", borderRadius: "10px" }}
                                  />
                                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", overflow: "hidden" }}>
                                    <strong style={{ fontSize: "0.8rem", color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{movie.title}</strong>
                                    <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{movieYear(movie)}</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              </section>
            </main>
          )}

          <React.Suspense fallback={<SuspenseFallback />}>
            {page === "vector-space" && <main className="app-shell inner-shell"><ErrorBoundary><VectorSpace onSelectMovie={(movie) => setDialogMovie(movie)} titles={titles} /></ErrorBoundary></main>}
            {page === "data-platform" && <main className="app-shell inner-shell"><ErrorBoundary><DataEngineeringPage /></ErrorBoundary></main>}
            {page === "dashboard" && <main className="app-shell inner-shell"><ErrorBoundary><Dashboard /></ErrorBoundary></main>}
            {page === "knowledge-graph" && <main className="app-shell inner-shell"><ErrorBoundary><KnowledgeGraphPage titles={titles} /></ErrorBoundary></main>}
            {page === "evaluation" && <main className="app-shell inner-shell"><ErrorBoundary><EvaluationPage /></ErrorBoundary></main>}
            {page === "profile" && (
              <main className="app-shell inner-shell">
                <ErrorBoundary>
                  <UserProfilePage
                    token={token}
                    username={username}
                    onRequestLogin={() => setShowAuthModal(true)}
                    onSelectMovie={(movie) => { setDialogMovie(movie); }}
                    onNavigate={(p) => navigateTo(p as AppPage)}
                  />
                </ErrorBoundary>
              </main>
            )}
            {page === "admin" && <main className="app-shell inner-shell"><ErrorBoundary><AdminPanel token={token} /></ErrorBoundary></main>}
          </React.Suspense>
        </div>

        {/* Bottom Navigation Bar */}
        <nav className="mobile-nav-bar" aria-label="Mobile navigation">
          <button
            className={`mobile-nav-tab ${page === "home" ? "active" : ""}`}
            type="button"
            onClick={() => { openHome(); setShowMoreDrawer(false); }}
          >
            <Film size={20} />
            <span>Discover</span>
          </button>
          <button
            className={`mobile-nav-tab ${page === "search" ? "active" : ""}`}
            type="button"
            onClick={() => { openSearch(); setShowMoreDrawer(false); }}
          >
            <Search size={20} />
            <span>Search</span>
          </button>
          <button
            className={`mobile-nav-tab ${page === "profile" ? "active" : ""}`}
            type="button"
            onClick={() => { navigateTo("profile"); setShowMoreDrawer(false); }}
          >
            <Bookmark size={20} />
            <span>Watchlist</span>
          </button>
          <button
            className={`mobile-nav-tab ${["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page) ? "active" : ""}`}
            type="button"
            onClick={() => { navigateTo("data-platform"); setShowMoreDrawer(false); }}
          >
            <Database size={20} />
            <span>MLOps</span>
          </button>
          <button
            className={`mobile-nav-tab ${showMoreDrawer || page === "admin" ? "active" : ""}`}
            type="button"
            onClick={() => setShowMoreDrawer(true)}
          >
            <User size={20} />
            <span>Account</span>
          </button>
        </nav>

        {/* Slide-up bottom sheet drawer for "More" options */}
        {showMoreDrawer && (
          <div className="mobile-bottom-sheet-overlay" onClick={() => setShowMoreDrawer(false)} role="presentation">
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
            <div className="mobile-bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="More navigation options">
              <div className="sheet-handle" />
              <h3 className="sheet-title">More Options</h3>
              <div className="sheet-links">
                {username && (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { navigateTo("profile"); setShowMoreDrawer(false); }}
                  >
                    <User size={18} />
                    <span>My Profile</span>
                  </button>
                )}
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { navigateTo("dashboard"); setShowMoreDrawer(false); }}
                >
                  <Activity size={18} />
                  <span>System Dashboard</span>
                </button>
                {username === "admin" && (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { navigateTo("admin"); setShowMoreDrawer(false); }}
                  >
                    <Server size={18} />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { navigateTo("status"); setShowMoreDrawer(false); }}
                >
                  <Database size={18} />
                  <span>System Status</span>
                </button>
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={async () => {
                    if (deferredPrompt) {
                      deferredPrompt.prompt();
                      const { outcome } = await deferredPrompt.userChoice;
                      if (outcome === "accepted") {
                        setDeferredPrompt(null);
                      }
                    } else {
                      window.alert("To install this app on your phone:\n\n1. Tap the Share button in your mobile browser.\n2. Select 'Add to Home Screen'.\n3. Launch Nova directly from your home screen!");
                    }
                    setShowMoreDrawer(false);
                  }}
                  style={{ background: "rgba(16, 185, 129, 0.08)", borderColor: "rgba(16, 185, 129, 0.2)", color: "#34d399" }}
                >
                  <Sparkles size={18} />
                  <span>Download / Install App</span>
                </button>

                {username ? (
                  <button
                    className="sheet-link-btn logout"
                    type="button"
                    onClick={() => {
                      safeRemoveLocalStorage("nova_jwt_token");
                      safeRemoveLocalStorage("nova_username");
                      setToken(null);
                      setUsername(null);
                      setShowMoreDrawer(false);
                      openHome();
                    }}
                  >
                    <LogOut size={18} />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { setShowAuthModal(true); setShowMoreDrawer(false); }}
                    style={{ background: "var(--accent)", color: "var(--accent-ink)", fontWeight: 700 }}
                  >
                    <User size={18} />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {dialogMovie && (
          <MovieDialog
            movie={dialogMovie}
            feedback={feedbackByMovieId[dialogMovie.id]}
            onFeedback={recordFeedback}
            onRating={recordRating}
            onWatchlistToggle={handleWatchlistToggle}
            relatedMovies={homeMovies}
            onSelectMovie={setDialogMovie}
            onClose={() => setDialogMovie(null)}
          />
        )}
        {showAuthModal && (
          <AuthModal
            onLogin={(tok, user) => { setToken(tok); setUsername(user); setShowAuthModal(false); }}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </div>
    );

    return mobileContent;
  }

  // ── App Shell Pages (Browse, Search, Dashboard, KG, Eval, Profile, Admin) ─
  if (isAppPage) {
    const isEngineeringShowcase = ["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page);
    const cinemaLinks: { id: AppPage; label: string; action: () => void }[] = [
      { id: "home", label: "Discover", action: openHome },
      { id: "search", label: "Search", action: openSearch },
      { id: "profile", label: "Watchlist", action: () => navigateTo("profile") },
    ];

    return (
      <div className="app-container" id="main-content">
        <a href="#main-content" className="skip-link">Skip to main content</a>

        {/* Unified Sticky top navigation header */}
        <header className="topbar">
          <div className="topbar-left">
            <div style={{ display: "flex", alignItems: "center" }}>
              <button className="brand-logo" type="button" onClick={openHome} aria-label="NOVA Home">NOVA</button>
            </div>
            <nav className="topbar-links" aria-label="Main navigation">
              {cinemaLinks.map((link) => (
                <button
                  key={link.id}
                  className={`topbar-link ${page === link.id ? "active" : ""}`}
                  type="button"
                  onClick={link.action}
                >
                  {link.label}
                </button>
              ))}
              <span className="topbar-nav-divider" aria-hidden="true" />
              <button
                className={`topbar-link ${isEngineeringShowcase ? "active" : ""}`}
                type="button"
                onClick={() => navigateTo("data-platform")}
              >
                Lakehouse & MLOps
              </button>
            </nav>
          </div>
          <div className="topbar-right">
            {/* Header Search Box */}
            <div className="topbar-search">
              {mode === "semantic" ? <Sparkles size={14} className="mode-icon-semantic" /> : <Search size={14} />}
              <input
                type="text"
                aria-label="Quick movie search"
                placeholder={mode === "title" ? "Search..." : "Describe mood..."}
                value={titleQuery}
                onChange={(event) => {
                  userStarted.current = true;
                  setMode(mode);
                  setTitleQuery(event.target.value);
                  if (page !== "search") {
                    navigateTo("search");
                  }
                  setTitleSelectOpen(true);
                  if (selectedMovie && event.target.value !== selectedTitleLabel) {
                    setSelectedMovie(null);
                    setResults([]);
                    setResultsKind("idle");
                    setRecommendationSource(null);
                    setDialogMovie(null);
                    setLastRecommendationRequestId(null);
                  }
                }}
                onFocus={() => {
                  if (page !== "search") {
                    navigateTo("search");
                  }
                  setTitleSelectOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setTitleSelectOpen(false);
                    return;
                  }
                  if (event.key === "Enter") {
                    event.preventDefault();
                    setTitleSelectOpen(false);
                    void runSearch(mode);
                  }
                }}
              />
              <button
                className="topbar-kbd-trigger"
                type="button"
                aria-label="Open Spotlight command palette (Ctrl+K)"
                title="Quick jump (⌘K / Ctrl+K)"
                onClick={() => setShowPalette(true)}
              >
                ⌘K
              </button>
              <button
                className={`header-mode-toggle ${mode === "semantic" ? "semantic-active" : ""}`}
                type="button"
                title={mode === "title" ? "Switch to AI/Plot search" : "Switch to Title search"}
                onClick={() => {
                  setMode(mode === "title" ? "semantic" : "title");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: mode === "semantic" ? "var(--cinema-cyan)" : "var(--quiet)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  padding: "4px",
                  borderRadius: "50%",
                  transition: "all 0.2s ease"
                }}
              >
                <Sparkles size={14} />
              </button>
              {titleQuery && (
                <button
                  className="clear-search-btn"
                  type="button"
                  aria-label="Clear search query"
                  onClick={() => {
                    userStarted.current = true;
                    setTitleQuery("");
                    setSelectedMovie(null);
                    setResults([]);
                    setResultsKind("idle");
                    setRecommendationSource(null);
                    setDialogMovie(null);
                    setLastRecommendationRequestId(null);
                    setTitleSelectOpen(true);
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--quiet)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    padding: "2px"
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {username ? (
              <div className="user-profile-menu">
                <button className="profile-btn" type="button" onClick={() => navigateTo("profile")}>
                  <User size={14} aria-hidden="true" /> <span className="profile-greet">Hi, </span><strong>{username}</strong>
                </button>
                <button
                  className="logout-btn"
                  type="button"
                  onClick={() => {
                    safeRemoveLocalStorage("nova_jwt_token");
                    safeRemoveLocalStorage("nova_username");
                    setToken(null);
                    setUsername(null);
                    openHome();
                  }}
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button className="signin-nav-btn" type="button" onClick={() => setShowAuthModal(true)}>
                Sign In
              </button>
            )}
          </div>
        </header>

        {isEngineeringShowcase && (
          <nav className="showcase-subnav-strip" aria-label="Engineering Showcase Sub-navigation">
            <span className="showcase-subnav-label">Engineering Suite</span>
            <button
              className={`showcase-subnav-tab ${page === "data-platform" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("data-platform")}
            >
              <Database size={14} />
              <span>Architecture & Delta Lake</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "dashboard" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("dashboard")}
            >
              <Activity size={14} />
              <span>System Telemetry</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "evaluation" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("evaluation")}
            >
              <BarChart3 size={14} />
              <span>Model Evaluation</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "knowledge-graph" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("knowledge-graph")}
            >
              <Network size={14} />
              <span>Knowledge Graph</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "vector-space" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("vector-space")}
            >
              <Sparkles size={14} />
              <span>3D Galaxy</span>
            </button>
          </nav>
        )}

        <div className="app-content-area">
          {page === "home" && (
            <HomePage
              movies={homeMovies}
              heroIndex={homeHeroIndex}
              loading={homeLoading}
              error={homeError}
              onHeroIndex={setHomeHeroIndex}
              onOpenMovie={setDialogMovie}
              recentMovies={recentMovies}
              forYouMovies={forYouMovies}
              forYouLoading={forYouLoading}
              latestMovies={latestMovies}
              latestLoading={latestLoading}
              homeMode={homeMode}
              onToggleMode={setHomeMode}
              onNavigate={(p) => navigateTo(p as AppPage)}
              onHoverMovie={_prefetchMovieIntent}
              onTrailerResolved={handleTrailerResolvedInApp}
              onToggleWatchlist={handleWatchlistToggle}
            />
          )}

          {page === "search" && (
            <main className="search-page-layout">
              <section className="metrics-strip" aria-label="Platform snapshot">
                <MetricTile icon={<Database size={18} />} label="Catalog" value={catalogValue ? catalogValue.toLocaleString() : "Loading"} />
                <MetricTile icon={<Server size={18} />} label="Readiness" value={readinessLabel(readinessReport)} />
                <MetricTile icon={<BarChart3 size={18} />} label="Ranking" value={rankerValue} />
                <MetricTile icon={<Gauge size={18} />} label="Quality" value={qualityLabel(qualityReport)} />
                <MetricTile icon={<Activity size={18} />} label="Artifacts" value={healthLabel(artifactReport)} />
              </section>

              <section className="workspace">
                <div className="control-panel">

                  <div className="control-heading">
                    <Search size={44} />
                    <h1>Search & Discover</h1>
                  </div>

                  <div className="search-mode-tabs">
                    <button
                      className={`search-mode-tab ${mode === "title" ? "active" : ""}`}
                      type="button"
                      onClick={() => {
                        setMode("title");
                        userStarted.current = true;
                      }}
                    >
                      <Search size={14} />
                      Title Search
                    </button>
                    <button
                      className={`search-mode-tab ${mode === "semantic" ? "active" : ""}`}
                      type="button"
                      onClick={() => {
                        setMode("semantic");
                        userStarted.current = true;
                      }}
                    >
                      <Sparkles size={14} />
                      AI Semantic Search
                    </button>
                  </div>

                  <div
                    className="title-select"
                    ref={titleSelectRef}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setTitleSelectOpen(false);
                      }
                    }}
                  >
                    <div className="search-box title-select-box" style={{ display: "flex", alignItems: "center", width: "100%", position: "relative" }}>
                      {mode === "semantic" ? <Sparkles size={18} className="mode-icon-semantic" style={{ color: "var(--cinema-cyan)", flexShrink: 0 }} /> : <Search size={18} style={{ color: "var(--quiet)", flexShrink: 0 }} />}
                      <input
                        id="title-search"
                        value={titleQuery}
                        onChange={(event) => {
                          userStarted.current = true;
                          setMode(mode);
                          setTitleQuery(event.target.value);
                          setTitleSelectOpen(true);
                          if (selectedMovie && event.target.value !== selectedTitleLabel) {
                            setSelectedMovie(null);
                            setResults([]);
                          }
                        }}
                        onFocus={() => setTitleSelectOpen(true)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setTitleSelectOpen(false);
                            return;
                          }
                          if (event.key === "Enter") {
                            event.preventDefault();
                            setTitleSelectOpen(false);
                            void runSearch(mode);
                          }
                        }}
                        placeholder={mode === "title" ? "Search by title, e.g. Inception..." : "Describe a plot, mood, or genre..."}
                        style={{ marginLeft: "8px", flex: 1 }}
                      />
                      {hasTitleQuery && (
                        <button
                          className="clear-title"
                          type="button"
                          aria-label="Clear selected title"
                          onClick={() => {
                            userStarted.current = true;
                            setTitleQuery("");
                            setSelectedMovie(null);
                            setResults([]);
                            setResultsKind("idle");
                            setRecommendationSource(null);
                            setDialogMovie(null);
                            setLastRecommendationRequestId(null);
                            setTitleSelectOpen(true);
                          }}
                          style={{ background: "transparent", border: "none", color: "var(--muted)", cursor: "pointer", display: "grid", placeItems: "center", padding: "4px", marginRight: "8px" }}
                        >
                          <X size={16} />
                        </button>
                      )}
                      <button
                        className="search-btn-primary"
                        type="button"
                        onClick={() => runSearch(mode)}
                        aria-label="Search"
                      >
                        {mode === "semantic" ? <Sparkles size={14} /> : <Search size={14} />}
                        <span>Search</span>
                      </button>
                    </div>

                    {showTitleSuggestions && mode === "title" && (
                      <div className="title-list streamlit-title-list">
                        {titles.length === 0 && catalogState !== "ready" && <span className="quiet-line">Loading movie catalog...</span>}
                        {filteredTitles.slice(0, 12).map((item) => (
                          <button
                            type="button"
                            key={`${item.id}-${item.title}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => void chooseTitle(item, { autoRecommend: true })}
                          >
                            {item.title}
                          </button>
                        ))}
                        {titles.length > 0 && filteredTitles.length === 0 && <span className="quiet-line">No title match. Try AI search mode.</span>}
                      </div>
                    )}
                  </div>

                  {showNotice && (
                    <div className={`notice ${catalogState}`}>
                      <span>{notice}</span>
                      <button type="button" onClick={() => void bootstrap(true)}>
                        Retry now
                      </button>
                    </div>
                  )}

                  <details className="ops-details">
                    <summary>
                      <span>Platform signals</span>
                      <small>{readinessLabel(readinessReport)} readiness</small>
                    </summary>
                    <div className="ops-stack">
                      <ReadinessPanel report={readinessReport} loading={signalsLoading} onRefresh={loadOperationalSignals} />
                      <DiagnosticsPanel health={artifactReport} />
                      <QualityPanel report={qualityReport} />
                    </div>
                  </details>
                </div>

                <div className="result-panel">
                  {selectedMovie && !isEditingTitle ? (
                    <MovieSpotlight
                      movie={selectedMovie}
                      loading={loadingRecs}
                      onRecommend={() => void recommend()}
                      userId={username}
                      sessionId={sessionId}
                    />
                  ) : null}

                  {isSearching ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>{mode === "semantic" ? "AI Semantic Search" : "Catalog Search"}</span>
                          <h2>{mode === "semantic" ? "Searching catalog by intent..." : "Searching movie database..."}</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <div key={index} className="recommendation-card skeleton-card" style={{ height: "380px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div className="skeleton" style={{ height: "180px", borderRadius: "12px" }}></div>
                            <div className="skeleton" style={{ height: "24px", width: "80%", borderRadius: "6px" }}></div>
                            <div className="skeleton" style={{ height: "16px", width: "40%", borderRadius: "4px" }}></div>
                            <div className="skeleton" style={{ height: "48px", width: "100%", borderRadius: "8px" }}></div>
                            <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : loadingRecs ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>Ensemble pipeline</span>
                          <h2>Generating recommendations...</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <div key={index} className="recommendation-card skeleton-card" style={{ height: "380px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div className="skeleton" style={{ height: "180px", borderRadius: "12px" }}></div>
                            <div className="skeleton" style={{ height: "24px", width: "80%", borderRadius: "6px" }}></div>
                            <div className="skeleton" style={{ height: "16px", width: "40%", borderRadius: "4px" }}></div>
                            <div className="skeleton" style={{ height: "48px", width: "100%", borderRadius: "8px" }}></div>
                            <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : results.length > 0 ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>{resultsKind === "recommendations" ? "Ranked set" : "Catalog results"}</span>
                          <h2>{resultHeading}</h2>
                          {feedbackNotice && <small className="feedback-status">{feedbackNotice}</small>}
                        </div>
                        <strong>{results.length} titles</strong>
                      </div>
                      <ResultContextBar
                        kind={resultsKind}
                        backend={backend}
                        sourceMovie={recommendationSource || selectedMovie}
                        requestId={lastRecommendationRequestId}
                        query={activeQuery}
                      />
                      <div className="poster-grid">
                        {results.map((movie, index) => (
                          <RecommendationCard
                            key={`${movie.id}-${movie.title}`}
                            movie={movie}
                            rank={index + 1}
                            onSelect={selectResultMovie}
                            feedback={feedbackByMovieId[movie.id]}
                            onFeedback={recordFeedback}
                          />
                        ))}
                      </div>
                    </section>
                  ) : results.length === 0 && resultsKind === "search" && titleQuery.trim() && !isSearching && !isSelecting ? (
                    <section className="results-section no-results">
                      <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--muted)" }}>
                        <Film size={48} style={{ marginBottom: "16px", opacity: 0.5 }} />
                        <h3>No matches found for &quot;{titleQuery}&quot;</h3>
                        <p style={{ fontSize: "0.9rem" }}>Try checking your spelling or describe a plot using our AI Search mode!</p>
                      </div>
                    </section>
                  ) : resultsKind === "idle" && titleQuery.trim() && !isSearching && !isSelecting ? (
                    <section className="results-section no-results">
                      <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--muted)" }}>
                        <Sparkles size={48} className="mode-icon-semantic" style={{ marginBottom: "16px", opacity: 0.5, color: "var(--accent)" }} />
                        <h3>Press Enter to search by intent</h3>
                        <p style={{ fontSize: "0.9rem" }}>Type your query and press Enter, or wait a moment for AI Search to automatically run.</p>
                      </div>
                    </section>
                  ) : !titleQuery.trim() ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>Trending</span>
                          <h2>Popular Searches</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {latestMovies.slice(0, 6).map((movie) => (
                          <button
                            type="button"
                            key={`popular-${movie.id}`}
                            className="popular-search-card"
                            onPointerEnter={() => prefetchMovie(movie.id)}
                            onClick={() => {
                              setTitleQuery(selectTitleLabel(movie));
                              selectMovie(movie, "title_search");
                              void recommend(movie);
                            }}
                          >
                            <img
                              src={posterUrl(movie.poster_path)}
                              alt={movie.title}
                              loading="lazy"
                              onError={handlePosterError}
                              style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover", borderRadius: "10px" }}
                            />
                            <strong style={{ fontSize: "0.9rem", color: "#fff", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{movie.title}</strong>
                            <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{movieYear(movie)}</span>
                          </button>
                        ))}
                      </div>

                      {recentMovies.length > 0 && (
                        <div className="recent-picks-section" style={{ marginTop: "24px" }}>
                          <div className="section-title" style={{ marginBottom: "12px" }}>
                            <div>
                              <span>Recent</span>
                              <h2>Recent Picks</h2>
                            </div>
                          </div>
                          <div className="recent-list" style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "8px" }}>
                            {recentMovies.map((movie) => (
                              <button
                                type="button"
                                key={`recent-${movie.id}`}
                                className="recent-pick-pill"
                                onPointerEnter={() => prefetchMovie(movie.id)}
                                onClick={() => {
                                  setTitleQuery(selectTitleLabel(movie));
                                  selectMovie(movie, "recent_pick");
                                  void recommend(movie);
                                }}
                              >
                                <img
                                  src={posterUrl(movie.poster_path)}
                                  alt=""
                                  loading="lazy"
                                  onError={handlePosterError}
                                  style={{ width: "32px", aspectRatio: "2/3", objectFit: "cover", borderRadius: "4px" }}
                                />
                                <span style={{ fontSize: "0.85rem", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{movie.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  ) : null}
                </div>
              </section>
            </main>
          )}

          <React.Suspense fallback={<SuspenseFallback />}>
            {page === "vector-space" && <main className="app-shell inner-shell"><ErrorBoundary><VectorSpace onSelectMovie={(movie) => setDialogMovie(movie)} titles={titles} /></ErrorBoundary></main>}
            {page === "data-platform" && <main className="app-shell inner-shell"><ErrorBoundary><DataEngineeringPage /></ErrorBoundary></main>}
            {page === "dashboard" && <main className="app-shell inner-shell"><ErrorBoundary><Dashboard /></ErrorBoundary></main>}
            {page === "knowledge-graph" && <main className="app-shell inner-shell"><ErrorBoundary><KnowledgeGraphPage titles={titles} /></ErrorBoundary></main>}
            {page === "evaluation" && <main className="app-shell inner-shell"><ErrorBoundary><EvaluationPage /></ErrorBoundary></main>}
            {page === "profile" && (
              <main className="app-shell inner-shell">
                <ErrorBoundary>
                  <UserProfilePage
                    token={token}
                    username={username}
                    onRequestLogin={() => setShowAuthModal(true)}
                    onSelectMovie={(movie) => { setDialogMovie(movie); }}
                    onNavigate={(p) => navigateTo(p as AppPage)}
                  />
                </ErrorBoundary>
              </main>
            )}
            {page === "admin" && <main className="app-shell inner-shell"><ErrorBoundary><AdminPanel token={token} /></ErrorBoundary></main>}
          </React.Suspense>
        </div>

        {dialogMovie && (
          <MovieDialog
            movie={dialogMovie}
            feedback={feedbackByMovieId[dialogMovie.id]}
            onFeedback={recordFeedback}
            onRating={recordRating}
            onWatchlistToggle={handleWatchlistToggle}
            relatedMovies={homeMovies}
            onSelectMovie={setDialogMovie}
            onClose={() => setDialogMovie(null)}
          />
        )}
        <SpotlightPalette
          open={showPalette}
          onClose={() => setShowPalette(false)}
          movies={homeMovies}
          titles={titles}
          onOpenMovie={(movie) => setDialogMovie(movie)}
          onNavigate={(target) => navigateTo(target as AppPage)}
          onSemanticSearch={(q) => {
            userStarted.current = true;
            setMode("semantic");
            setTitleQuery(q);
            navigateTo("search");
            void runSearch("semantic", q);
          }}
          onPickTitle={(item) => {
            userStarted.current = true;
            navigateTo("search");
            void chooseTitle(item, { autoRecommend: true });
          }}
        />
        {showAuthModal && (
          <AuthModal
            onLogin={(tok, user) => { setToken(tok); setUsername(user); setShowAuthModal(false); }}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </div>
    );
  }

  return null;
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    try {
      if (window.self === window.top) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.update().catch(() => {});
          }
        });
        const swUrl = `${import.meta.env.BASE_URL}sw.js`;
        navigator.serviceWorker
          .register(swUrl)
          .catch((err) => console.warn("Service Worker registration skipped:", err));
      }
    } catch {
      // Ignore iframe sandboxed service worker restriction
    }
  });
}
