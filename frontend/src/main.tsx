import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, useLocation, useNavigate } from "react-router-dom";
import { queryClient } from "./lib/queryClient";
import {
  getSessionId,
  loadCachedLatestMovies,
  loadCachedShowcaseMovies,
  saveCachedLatestMovies,
  saveCachedShowcaseMovies,
  type BeforeInstallPromptEvent,
  type SelectionSource,
} from "./lib/appCache";
import { getPageFromPath, getRouterBasename, isAppShellPage, pageToPath, type SearchMode } from "./lib/routes";
import { initWebVitals } from "./lib/webVitals";
import { useAppStore } from "./store/useAppStore";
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
import "./styles/tokens.css";
import "./styles.css";
import "./apex-product.css";
import "./profile-sota.css";
import { ErrorBoundary } from "./ErrorBoundary";
import { SPOTLIGHT_IDS } from "./cinemaMeta";
import { SpotlightPalette } from "./SpotlightPalette";
import { MovieDialog } from "./components/MovieDialog";
import { DesktopHeader } from "./components/DesktopHeader";
import { HomePage } from "./components/HomePage";
import { MobileShell } from "./components/MobileShell";
import { SearchPage } from "./components/SearchPage";
import { AuthModal } from "./components/AuthModal";
import { type CatalogState } from "./components/StatusPanels";
import { type FeedbackValue, type ResultsKind } from "./components/RecommendationPanels";
import { EngineeringSubnav, isEngineeringShowcasePage } from "./components/EngineeringSubnav";
import { InnerPageOutlet, SuspenseFallback } from "./components/InnerPageOutlet";
import {
  dedupeMovies,
  loadRecentMovies,
  prefetchMovie,
  saveRecentMovies,
  selectTitleLabel,
} from "./movieHelpers";
export { MovieDialog, prefetchMovie };
const LandingPage = React.lazy(() => import("./pages/Landing").then(m => ({ default: m.LandingPage })));
const SignupPage = React.lazy(() => import("./pages/Signup").then(m => ({ default: m.SignupPage })));
const PricingPage = React.lazy(() => import("./pages/Pricing").then(m => ({ default: m.PricingPage })));
const GettingStartedPage = React.lazy(() => import("./pages/GettingStarted").then(m => ({ default: m.GettingStartedPage })));
const StatusPage = React.lazy(() => import("./pages/Status").then(m => ({ default: m.StatusPage })));

const TITLE_CATALOG_LIMIT = 5000;

import { KNOWN_TRAILERS } from "./trailers";
export { KNOWN_TRAILERS, getPageFromPath, pageToPath };

function App() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const page = React.useMemo(() => getPageFromPath(location.pathname), [location.pathname]);
  const {
    token,
    username,
    showAuthModal,
    showPalette,
    showMoreDrawer,
    dialogMovie,
    mode,
    setAuth,
    logout,
    setShowAuthModal,
    setShowPalette,
    togglePalette,
    setShowMoreDrawer,
    setDialogMovie,
    setMode,
  } = useAppStore();
  const [titles, setTitles] = React.useState<MovieTitle[]>([]);
  const [titleQuery, setTitleQuery] = React.useState("");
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
        togglePalette();
      }
    }
    window.addEventListener("keydown", handleSpotlightShortcut);
    return () => window.removeEventListener("keydown", handleSpotlightShortcut);
  }, [togglePalette]);
  const [homeLoading, setHomeLoading] = React.useState(false);
  const [homeError, setHomeError] = React.useState("");
  const [forYouMovies, setForYouMovies] = React.useState<Movie[]>([]);
  const [forYouLoading, setForYouLoading] = React.useState(false);
  const [latestMovies, setLatestMovies] = React.useState<Movie[]>(() => loadCachedLatestMovies());
  const [latestLoading, setLatestLoading] = React.useState(false);
  const [homeMode, setHomeMode] = React.useState<"foryou" | "latest" | "trending">(() => loadRecentMovies().length > 0 ? "foryou" : "trending");
  const [sessionId] = React.useState(() => getSessionId());
  const [isMobileViewport, setIsMobileViewport] = React.useState(() => typeof window !== "undefined" ? window.innerWidth <= 768 : false);
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    function handleInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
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
    if (!normalized) return titles.slice(0, 200);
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
      });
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
        ...payload.metadata,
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
    setDialogMovie(null);
    setTitleSelectOpen(false);
    const nextMode = targetPage === "search" && options?.mode ? options.mode : undefined;
    if (nextMode) {
      setMode(nextMode);
    }
    const path = pageToPath(targetPage, nextMode || (targetPage === "search" ? mode : undefined));
    routerNavigate(path, { replace: options?.replace });
  }, [mode, routerNavigate, setDialogMovie, setMode]);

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

  const catalogValue = platform?.movie_count || titles.length;
  const rankerValue = platform?.ranker?.available ? "Learned" : "Hybrid";
  const isAppPage = isAppShellPage(page);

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
          onLoginSuccess={setAuth}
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
  const isEngineeringShowcase = isEngineeringShowcasePage(page);

  function resetSearchSelection(clearQuery = false) {
    userStarted.current = true;
    if (clearQuery) setTitleQuery("");
    setSelectedMovie(null);
    setResults([]);
    setResultsKind("idle");
    setRecommendationSource(null);
    setDialogMovie(null);
    setLastRecommendationRequestId(null);
    setTitleSelectOpen(true);
  }

  function handleQueryInputChange(value: string, redirectToSearch = false) {
    userStarted.current = true;
    setMode(mode);
    setTitleQuery(value);
    if (redirectToSearch && page !== "search") {
      navigateTo("search");
    }
    setTitleSelectOpen(true);
    if (selectedMovie && value !== selectedTitleLabel) {
      setSelectedMovie(null);
      setResults([]);
      setResultsKind("idle");
      setRecommendationSource(null);
      setDialogMovie(null);
      setLastRecommendationRequestId(null);
    }
  }

  function pickMovieAndRecommend(movie: Movie, source: SelectionSource) {
    setTitleQuery(selectTitleLabel(movie));
    selectMovie(movie, source);
    void recommend(movie);
  }

  if (isAppPage && isMobileMode) {
    return (
      <MobileShell
        page={page}
        isEngineeringShowcase={isEngineeringShowcase}
        catalogState={catalogState}
        backend={backend}
        username={username}
        token={token}
        titles={titles}
        filteredTitles={filteredTitles}
        homeMovies={homeMovies}
        homeHeroIndex={homeHeroIndex}
        homeLoading={homeLoading}
        homeError={homeError}
        recentMovies={recentMovies}
        forYouMovies={forYouMovies}
        forYouLoading={forYouLoading}
        latestMovies={latestMovies}
        latestLoading={latestLoading}
        homeMode={homeMode}
        catalogValue={catalogValue}
        readinessReport={readinessReport}
        qualityReport={qualityReport}
        artifactReport={artifactReport}
        mode={mode}
        titleQuery={titleQuery}
        titleSelectRef={titleSelectRef}
        showTitleSuggestions={showTitleSuggestions}
        selectedMovie={selectedMovie}
        isEditingTitle={isEditingTitle}
        isSearching={isSearching}
        loadingRecs={loadingRecs}
        results={results}
        resultsKind={resultsKind}
        feedbackByMovieId={feedbackByMovieId}
        sessionId={sessionId}
        showMoreDrawer={showMoreDrawer}
        deferredPrompt={deferredPrompt}
        dialogMovie={dialogMovie}
        showAuthModal={showAuthModal}
        onOpenHome={openHome}
        onOpenSearch={openSearch}
        onNavigate={navigateTo}
        onHeroIndex={setHomeHeroIndex}
        onToggleMode={setHomeMode}
        onHoverMovie={_prefetchMovieIntent}
        onTrailerResolved={handleTrailerResolvedInApp}
        onWatchlistToggle={handleWatchlistToggle}
        onTitleQueryChange={(value) => handleQueryInputChange(value)}
        onTitleFocus={() => setTitleSelectOpen(true)}
        onTitleEscape={() => setTitleSelectOpen(false)}
        onSubmitSearch={(searchMode, queryOverride) => {
          setTitleSelectOpen(false);
          if (queryOverride) setTitleQuery(queryOverride);
          void runSearch(searchMode, queryOverride);
        }}
        onToggleSearchMode={() => setMode(mode === "title" ? "semantic" : "title")}
        onChooseTitle={(item) => void chooseTitle(item, { autoRecommend: true })}
        onRecommend={(movie) => void recommend(movie)}
        onSelectResultMovie={selectResultMovie}
        onRecordFeedback={recordFeedback}
        onRecordRating={recordRating}
        onPickPopular={(movie) => pickMovieAndRecommend(movie, "title_search")}
        onSetDialogMovie={setDialogMovie}
        onSetShowMoreDrawer={setShowMoreDrawer}
        onClearDeferredPrompt={() => setDeferredPrompt(null)}
        onSetShowAuthModal={setShowAuthModal}
        onLogin={setAuth}
        onLogout={() => {
          logout();
          openHome();
        }}
      />
    );
  }

  // ── App Shell Pages (Browse, Search, Dashboard, KG, Eval, Profile, Admin) ─
  if (isAppPage) {
    return (
      <div className="app-container" id="main-content">
        <a href="#main-content" className="skip-link">Skip to main content</a>

        <DesktopHeader
          page={page}
          mode={mode}
          titleQuery={titleQuery}
          username={username}
          onOpenHome={openHome}
          onOpenSearch={openSearch}
          onNavigate={navigateTo}
          onQueryChange={(value) => handleQueryInputChange(value, true)}
          onQueryFocus={() => {
            if (page !== "search") navigateTo("search");
            setTitleSelectOpen(true);
          }}
          onQueryEscape={() => setTitleSelectOpen(false)}
          onSubmitSearch={() => {
            setTitleSelectOpen(false);
            void runSearch(mode);
          }}
          onClearQuery={() => resetSearchSelection(true)}
          onToggleMode={() => setMode(mode === "title" ? "semantic" : "title")}
          onOpenPalette={() => setShowPalette(true)}
          onRequestLogin={() => setShowAuthModal(true)}
          onLogout={() => {
            logout();
            openHome();
          }}
        />

        {isEngineeringShowcase && (
          <EngineeringSubnav activePage={page} onNavigate={navigateTo} />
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
            <SearchPage
              mode={mode}
              titleQuery={titleQuery}
              activeQuery={activeQuery}
              hasTitleQuery={hasTitleQuery}
              isEditingTitle={isEditingTitle}
              showTitleSuggestions={showTitleSuggestions}
              titleSelectRef={titleSelectRef}
              filteredTitles={filteredTitles}
              totalTitles={titles.length}
              catalogState={catalogState}
              catalogValue={catalogValue}
              rankerValue={rankerValue}
              readinessReport={readinessReport}
              artifactReport={artifactReport}
              qualityReport={qualityReport}
              signalsLoading={signalsLoading}
              showNotice={showNotice}
              notice={notice}
              backend={backend}
              selectedMovie={selectedMovie}
              results={results}
              resultsKind={resultsKind}
              resultHeading={resultHeading}
              recommendationSource={recommendationSource}
              lastRecommendationRequestId={lastRecommendationRequestId}
              feedbackByMovieId={feedbackByMovieId}
              feedbackNotice={feedbackNotice}
              isSearching={isSearching}
              isSelecting={isSelecting}
              loadingRecs={loadingRecs}
              latestMovies={latestMovies}
              recentMovies={recentMovies}
              username={username}
              sessionId={sessionId}
              onSelectMode={(nextMode) => {
                setMode(nextMode);
                userStarted.current = true;
              }}
              onTitleQueryChange={(value) => handleQueryInputChange(value)}
              onTitleFocus={() => setTitleSelectOpen(true)}
              onTitleBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setTitleSelectOpen(false);
                }
              }}
              onTitleEscape={() => setTitleSelectOpen(false)}
              onSubmitSearch={() => {
                setTitleSelectOpen(false);
                void runSearch(mode);
              }}
              onClearTitle={() => resetSearchSelection(true)}
              onChooseTitle={(item) => void chooseTitle(item, { autoRecommend: true })}
              onRetryBootstrap={() => void bootstrap(true)}
              onRefreshSignals={loadOperationalSignals}
              onRecommend={(movie) => void recommend(movie)}
              onSelectResultMovie={selectResultMovie}
              onRecordFeedback={recordFeedback}
              onPickPopular={(movie) => pickMovieAndRecommend(movie, "title_search")}
              onPickRecent={(movie) => pickMovieAndRecommend(movie, "recent_pick")}
            />
          )}

          <InnerPageOutlet
            page={page}
            titles={titles}
            token={token}
            username={username}
            onSelectMovie={(movie) => setDialogMovie(movie)}
            onRequestLogin={() => setShowAuthModal(true)}
            onNavigate={navigateTo}
          />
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
            onLogin={setAuth}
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
  initWebVitals();
  createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter basename={getRouterBasename(import.meta.env.BASE_URL)}>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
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
