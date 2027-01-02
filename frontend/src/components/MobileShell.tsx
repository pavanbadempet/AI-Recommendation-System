import React from "react";
import {
  Activity,
  Bookmark,
  Database,
  Film,
  Gauge,
  Loader2,
  LogOut,
  Search,
  Server,
  Sparkles,
  User,
} from "lucide-react";
import type { BeforeInstallPromptEvent } from "../lib/appCache";
import type { SearchMode } from "../lib/routes";
import { cn } from "../lib/utils";
import { handlePosterError, movieYear, posterUrl, prefetchMovie } from "../movieHelpers";
import type {
  AppPage,
  ArtifactHealth,
  Movie,
  MovieTitle,
  PlatformReadiness,
  SemanticBenchmark,
} from "../types";
import { AuthModal } from "./AuthModal";
import { EngineeringSubnav, isEngineeringShowcasePage } from "./EngineeringSubnav";
import { HomePage } from "./HomePage";
import { InnerPageOutlet } from "./InnerPageOutlet";
import { MovieDialog } from "./MovieDialog";
import {
  MovieSpotlight,
  RecommendationCard,
  type FeedbackValue,
  type ResultsKind,
} from "./RecommendationPanels";
import {
  MetricTile,
  StatusBadge,
  healthLabel,
  qualityLabel,
  readinessLabel,
  type CatalogState,
} from "./StatusPanels";
import { VirtualizedTitleList } from "./VirtualizedTitleList";

const TRENDING_TAGS = ["Batman", "Godfather", "Inception", "Sci-Fi", "Action", "Thriller"] as const;

export interface MobileShellProps {
  page: AppPage;
  isEngineeringShowcase: boolean;
  catalogState: CatalogState;
  backend: string;
  username: string | null;
  token: string | null;
  titles: MovieTitle[];
  filteredTitles: MovieTitle[];
  homeMovies: Movie[];
  homeHeroIndex: number;
  homeLoading: boolean;
  homeError: string;
  recentMovies: Movie[];
  forYouMovies: Movie[];
  forYouLoading: boolean;
  latestMovies: Movie[];
  latestLoading: boolean;
  homeMode: "foryou" | "latest" | "trending";
  catalogValue: number;
  readinessReport: PlatformReadiness | null;
  qualityReport: SemanticBenchmark | null;
  artifactReport: ArtifactHealth | null;
  mode: SearchMode;
  titleQuery: string;
  titleSelectRef: React.RefObject<HTMLDivElement | null>;
  showTitleSuggestions: boolean;
  selectedMovie: Movie | null;
  isEditingTitle: boolean;
  isSearching: boolean;
  loadingRecs: boolean;
  results: Movie[];
  resultsKind: ResultsKind;
  feedbackByMovieId: Record<number, FeedbackValue>;
  sessionId: string;
  showMoreDrawer: boolean;
  deferredPrompt: BeforeInstallPromptEvent | null;
  dialogMovie: Movie | null;
  showAuthModal: boolean;
  onOpenHome: () => void;
  onOpenSearch: (searchMode?: SearchMode) => void;
  onNavigate: (page: AppPage) => void;
  onHeroIndex: (index: number) => void;
  onToggleMode: (mode: "foryou" | "latest" | "trending") => void;
  onHoverMovie: (movieId?: number) => void;
  onTrailerResolved: (movieId: number, trailerKey: string) => void;
  onWatchlistToggle: (movie: Movie, added: boolean) => void;
  onTitleQueryChange: (value: string) => void;
  onTitleFocus: () => void;
  onTitleEscape: () => void;
  onSubmitSearch: (searchMode: SearchMode, queryOverride?: string) => void;
  onToggleSearchMode: () => void;
  onChooseTitle: (item: MovieTitle) => void;
  onRecommend: (movie?: Movie) => void;
  onSelectResultMovie: (movie: Movie) => void;
  onRecordFeedback: (movie: Movie, value: FeedbackValue) => void;
  onRecordRating: (movie: Movie, stars: number) => void;
  onPickPopular: (movie: Movie) => void;
  onSetDialogMovie: (movie: Movie | null) => void;
  onSetShowMoreDrawer: (open: boolean) => void;
  onClearDeferredPrompt: () => void;
  onSetShowAuthModal: (open: boolean) => void;
  onLogin: (token: string, username: string) => void;
  onLogout: () => void;
}

export function MobileShell({
  page,
  isEngineeringShowcase,
  catalogState,
  backend,
  username,
  token,
  titles,
  filteredTitles,
  homeMovies,
  homeHeroIndex,
  homeLoading,
  homeError,
  recentMovies,
  forYouMovies,
  forYouLoading,
  latestMovies,
  latestLoading,
  homeMode,
  catalogValue,
  readinessReport,
  qualityReport,
  artifactReport,
  mode,
  titleQuery,
  titleSelectRef,
  showTitleSuggestions,
  selectedMovie,
  isEditingTitle,
  isSearching,
  loadingRecs,
  results,
  resultsKind,
  feedbackByMovieId,
  sessionId,
  showMoreDrawer,
  deferredPrompt,
  dialogMovie,
  showAuthModal,
  onOpenHome,
  onOpenSearch,
  onNavigate,
  onHeroIndex,
  onToggleMode,
  onHoverMovie,
  onTrailerResolved,
  onWatchlistToggle,
  onTitleQueryChange,
  onTitleFocus,
  onTitleEscape,
  onSubmitSearch,
  onToggleSearchMode,
  onChooseTitle,
  onRecommend,
  onSelectResultMovie,
  onRecordFeedback,
  onRecordRating,
  onPickPopular,
  onSetDialogMovie,
  onSetShowMoreDrawer,
  onClearDeferredPrompt,
  onSetShowAuthModal,
  onLogin,
  onLogout,
}: MobileShellProps) {
  return (
    <div className="iphone-screen">
      <div className="mobile-screen-orb" />

      {/* Simplified Sticky Header */}
      <header className="topbar sticky top-0 z-[100] w-full">
        <button className="brand-logo text-[1.3rem]" type="button" onClick={onOpenHome}>NOVA</button>
        <div className="topbar-right gap-3">
          <StatusBadge state={catalogState} backend={backend} />
          {username ? (
            <div className="user-profile-menu px-3 py-1">
              <button className="profile-btn" type="button" onClick={() => onNavigate("profile")}>
                <strong>{username}</strong>
              </button>
            </div>
          ) : (
            <button className="signin-nav-btn" type="button" onClick={() => onSetShowAuthModal(true)}>
              Sign In
            </button>
          )}
        </div>
      </header>

      {isEngineeringShowcase && (
        <EngineeringSubnav activePage={page} onNavigate={onNavigate} />
      )}

      {/* Content Area */}
      <div className="mobile-shell-content">
        {page === "home" && (
          <HomePage
            movies={homeMovies}
            heroIndex={homeHeroIndex}
            loading={homeLoading}
            error={homeError}
            onHeroIndex={onHeroIndex}
            onOpenMovie={onSetDialogMovie}
            recentMovies={recentMovies}
            forYouMovies={forYouMovies}
            forYouLoading={forYouLoading}
            latestMovies={latestMovies}
            latestLoading={latestLoading}
            homeMode={homeMode}
            onToggleMode={onToggleMode}
            onHoverMovie={onHoverMovie}
            onTrailerResolved={onTrailerResolved}
            onToggleWatchlist={onWatchlistToggle}
          />
        )}

        {page === "search" && (
          <main className="search-page-layout">
            {/* Metrics strip in 2x2 grid */}
            <section className="metrics-strip mb-4 grid grid-cols-2 gap-2" aria-label="Platform snapshot">
              <MetricTile icon={<Database size={14} />} label="Catalog" value={catalogValue ? catalogValue.toLocaleString() : "Loading"} />
              <MetricTile icon={<Server size={14} />} label="Readiness" value={readinessLabel(readinessReport)} />
              <MetricTile icon={<Gauge size={14} />} label="Quality" value={qualityLabel(qualityReport)} />
              <MetricTile icon={<Activity size={14} />} label="Artifacts" value={healthLabel(artifactReport)} />
            </section>

            <section className="workspace flex flex-col gap-4">
              <div className="control-panel rounded-2xl p-4">
                <div className="title-select" ref={titleSelectRef}>
                  <div className="search-box title-select-box px-2 py-1">
                    {mode === "semantic" ? <Sparkles size={16} className="mode-icon-semantic" /> : <Search size={16} />}
                    <input
                      id="title-search"
                      value={titleQuery}
                      onChange={(event) => onTitleQueryChange(event.target.value)}
                      onFocus={onTitleFocus}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          onTitleEscape();
                          return;
                        }
                        if (event.key === "Enter") {
                          event.preventDefault();
                          onSubmitSearch(mode);
                        }
                      }}
                      placeholder={mode === "title" ? "Movie title..." : "Plot, mood..."}
                      className="text-[0.82rem]"
                    />
                    <button
                      className={cn(
                        "mode-toggle-btn px-2 py-1 text-[0.75rem]",
                        mode === "semantic" && "semantic-active",
                      )}
                      type="button"
                      onClick={onToggleSearchMode}
                    >
                      {mode === "semantic" ? <Sparkles size={12} /> : <Search size={12} />}
                    </button>
                  </div>

                  {showTitleSuggestions && mode === "title" && (
                    <VirtualizedTitleList
                      items={filteredTitles}
                      totalTitles={titles.length}
                      catalogLoading={catalogState !== "ready"}
                      onSelect={onChooseTitle}
                      className="title-list"
                      maxHeight={200}
                      rowHeight={36}
                      buttonStyle={{ fontSize: "0.82rem", padding: "8px 12px" }}
                    />
                  )}
                </div>
              </div>

              <div className="result-panel">
                {selectedMovie && !isEditingTitle ? (
                  <MovieSpotlight
                    movie={selectedMovie}
                    loading={loadingRecs}
                    onRecommend={() => onRecommend()}
                    userId={username}
                    sessionId={sessionId}
                  />
                ) : null}

                {isSearching || loadingRecs ? (
                  <div className="flex justify-center p-10">
                    <Loader2 className="spin text-[var(--accent)]" size={28} />
                  </div>
                ) : results.length > 0 ? (
                  <section className="results-section">
                    <div className="section-title mt-3 mb-1.5 text-[0.95rem]">
                      <h2>{resultsKind === "recommendations" ? "Similar Movies" : "Search Results"}</h2>
                    </div>
                    <div className="poster-grid grid grid-cols-2 gap-2.5">
                      {results.map((movie, index) => (
                        <RecommendationCard
                          key={`${movie.id}-${movie.title}`}
                          movie={movie}
                          rank={index + 1}
                          onSelect={onSelectResultMovie}
                          feedback={feedbackByMovieId[movie.id]}
                          onFeedback={onRecordFeedback}
                        />
                      ))}
                    </div>
                  </section>
                ) : (
                  !selectedMovie && (
                    <div className="search-suggestions mt-4">
                      <div className="mb-5">
                        <span className="text-[0.72rem] font-bold tracking-[0.05em] text-[var(--accent)] uppercase">Intent filter</span>
                        <h3 className="mt-0.5 mb-2.5 font-[var(--font-headline)] text-[0.95rem] font-bold text-white">Trending Searches</h3>
                        <div className="search-tags flex flex-wrap gap-2">
                          {TRENDING_TAGS.map((tag) => (
                            <button
                              key={tag}
                              className="suggestion-tag-btn"
                              type="button"
                              onClick={() => onSubmitSearch("title", tag)}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>

                      {latestMovies.length > 0 && (
                        <div>
                          <div className="section-title mt-4 mb-2.5 text-[0.95rem]">
                            <h2>Popular Searches</h2>
                          </div>
                          <div className="poster-grid grid grid-cols-2 gap-3">
                            {latestMovies.slice(0, 4).map((movie) => (
                              <button
                                type="button"
                                key={`mobile-popular-${movie.id}`}
                                className="popular-search-card flex cursor-pointer flex-col gap-2 rounded-2xl border border-white/[0.05] bg-white/[0.02] p-2.5 text-left transition-all duration-200"
                                onPointerEnter={() => prefetchMovie(movie.id)}
                                onClick={() => onPickPopular(movie)}
                              >
                                <img
                                  src={posterUrl(movie.poster_path)}
                                  alt={movie.title}
                                  loading="lazy"
                                  onError={handlePosterError}
                                  className="aspect-[2/3] w-full rounded-[10px] object-cover"
                                />
                                <div className="flex flex-col gap-0.5 overflow-hidden">
                                  <strong className="overflow-hidden text-[0.8rem] text-ellipsis whitespace-nowrap text-white">{movie.title}</strong>
                                  <span className="text-[0.75rem] text-[var(--muted)]">{movieYear(movie)}</span>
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

        <InnerPageOutlet
          page={page}
          titles={titles}
          token={token}
          username={username}
          onSelectMovie={onSetDialogMovie}
          onRequestLogin={() => onSetShowAuthModal(true)}
          onNavigate={onNavigate}
        />
      </div>

      {/* Bottom Navigation Bar */}
      <nav className="mobile-nav-bar" aria-label="Mobile navigation">
        <button
          className={`mobile-nav-tab ${page === "home" ? "active" : ""}`}
          type="button"
          onClick={() => { onOpenHome(); onSetShowMoreDrawer(false); }}
        >
          <Film size={20} />
          <span>Discover</span>
        </button>
        <button
          className={`mobile-nav-tab ${page === "search" ? "active" : ""}`}
          type="button"
          onClick={() => { onOpenSearch(); onSetShowMoreDrawer(false); }}
        >
          <Search size={20} />
          <span>Search</span>
        </button>
        <button
          className={`mobile-nav-tab ${page === "profile" ? "active" : ""}`}
          type="button"
          onClick={() => { onNavigate("profile"); onSetShowMoreDrawer(false); }}
        >
          <Bookmark size={20} />
          <span>Watchlist</span>
        </button>
        <button
          className={`mobile-nav-tab ${isEngineeringShowcasePage(page) ? "active" : ""}`}
          type="button"
          onClick={() => { onNavigate("data-platform"); onSetShowMoreDrawer(false); }}
        >
          <Database size={20} />
          <span>MLOps</span>
        </button>
        <button
          className={`mobile-nav-tab ${showMoreDrawer || page === "admin" ? "active" : ""}`}
          type="button"
          onClick={() => onSetShowMoreDrawer(true)}
        >
          <User size={20} />
          <span>Account</span>
        </button>
      </nav>

      {/* Slide-up bottom sheet drawer for "More" options */}
      {showMoreDrawer && (
        <div className="mobile-bottom-sheet-overlay" onClick={() => onSetShowMoreDrawer(false)} role="presentation">
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
          <div className="mobile-bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="More navigation options">
            <div className="sheet-handle" />
            <h3 className="sheet-title">More Options</h3>
            <div className="sheet-links">
              {username && (
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { onNavigate("profile"); onSetShowMoreDrawer(false); }}
                >
                  <User size={18} />
                  <span>My Profile</span>
                </button>
              )}
              <button
                className="sheet-link-btn"
                type="button"
                onClick={() => { onNavigate("dashboard"); onSetShowMoreDrawer(false); }}
              >
                <Activity size={18} />
                <span>System Dashboard</span>
              </button>
              {username === "admin" && (
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { onNavigate("admin"); onSetShowMoreDrawer(false); }}
                >
                  <Server size={18} />
                  <span>Admin Panel</span>
                </button>
              )}
              <button
                className="sheet-link-btn"
                type="button"
                onClick={() => { onNavigate("status"); onSetShowMoreDrawer(false); }}
              >
                <Database size={18} />
                <span>System Status</span>
              </button>
              <button
                className="sheet-link-btn border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400"
                type="button"
                onClick={async () => {
                  if (deferredPrompt) {
                    deferredPrompt.prompt();
                    const { outcome } = await deferredPrompt.userChoice;
                    if (outcome === "accepted") {
                      onClearDeferredPrompt();
                    }
                  } else {
                    window.alert("To install this app on your phone:\n\n1. Tap the Share button in your mobile browser.\n2. Select 'Add to Home Screen'.\n3. Launch Nova directly from your home screen!");
                  }
                  onSetShowMoreDrawer(false);
                }}
              >
                <Sparkles size={18} />
                <span>Download / Install App</span>
              </button>

              {username ? (
                <button
                  className="sheet-link-btn logout"
                  type="button"
                  onClick={() => {
                    onLogout();
                    onOpenHome();
                  }}
                >
                  <LogOut size={18} />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  className="sheet-link-btn bg-[var(--accent)] font-bold text-[var(--accent-ink)]"
                  type="button"
                  onClick={() => { onSetShowAuthModal(true); onSetShowMoreDrawer(false); }}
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
          onFeedback={onRecordFeedback}
          onRating={onRecordRating}
          onWatchlistToggle={onWatchlistToggle}
          relatedMovies={homeMovies}
          onSelectMovie={onSetDialogMovie}
          onClose={() => onSetDialogMovie(null)}
        />
      )}
      {showAuthModal && (
        <AuthModal
          onLogin={onLogin}
          onClose={() => onSetShowAuthModal(false)}
        />
      )}
    </div>
  );
}
