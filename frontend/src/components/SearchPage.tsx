import React from "react";
import { Activity, BarChart3, Database, Film, Gauge, Search, Server, Sparkles, X } from "lucide-react";
import type { SearchMode } from "../lib/routes";
import { handlePosterError, movieYear, posterUrl, prefetchMovie } from "../movieHelpers";
import type {
  ArtifactHealth,
  Movie,
  MovieTitle,
  PlatformReadiness,
  SemanticBenchmark,
} from "../types";
import {
  MovieSpotlight,
  RecommendationCard,
  RecommendationSkeletonGrid,
  ResultContextBar,
  type FeedbackValue,
  type ResultsKind,
} from "./RecommendationPanels";
import {
  DiagnosticsPanel,
  MetricTile,
  QualityPanel,
  ReadinessPanel,
  healthLabel,
  qualityLabel,
  readinessLabel,
  type CatalogState,
} from "./StatusPanels";
import { VirtualizedTitleList } from "./VirtualizedTitleList";

export interface SearchPageProps {
  mode: SearchMode;
  titleQuery: string;
  activeQuery: string;
  hasTitleQuery: boolean;
  isEditingTitle: boolean;
  showTitleSuggestions: boolean;
  titleSelectRef: React.RefObject<HTMLDivElement | null>;
  filteredTitles: MovieTitle[];
  totalTitles: number;
  catalogState: CatalogState;
  catalogValue: number;
  rankerValue: string;
  readinessReport: PlatformReadiness | null;
  artifactReport: ArtifactHealth | null;
  qualityReport: SemanticBenchmark | null;
  signalsLoading: boolean;
  showNotice: boolean;
  notice: string;
  backend: string;
  selectedMovie: Movie | null;
  results: Movie[];
  resultsKind: ResultsKind;
  resultHeading: string;
  recommendationSource: Movie | null;
  lastRecommendationRequestId: string | null;
  feedbackByMovieId: Record<number, FeedbackValue>;
  feedbackNotice: string;
  isSearching: boolean;
  isSelecting: boolean;
  loadingRecs: boolean;
  latestMovies: Movie[];
  recentMovies: Movie[];
  username: string | null;
  sessionId: string;
  onSelectMode: (mode: SearchMode) => void;
  onTitleQueryChange: (value: string) => void;
  onTitleFocus: () => void;
  onTitleBlur: (event: React.FocusEvent<HTMLDivElement>) => void;
  onTitleEscape: () => void;
  onSubmitSearch: () => void;
  onClearTitle: () => void;
  onChooseTitle: (item: MovieTitle) => void;
  onRetryBootstrap: () => void;
  onRefreshSignals: () => void;
  onRecommend: (movie?: Movie) => void;
  onSelectResultMovie: (movie: Movie) => void;
  onRecordFeedback: (movie: Movie, value: FeedbackValue) => void;
  onPickPopular: (movie: Movie) => void;
  onPickRecent: (movie: Movie) => void;
}

export function SearchPage({
  mode,
  titleQuery,
  activeQuery,
  hasTitleQuery,
  isEditingTitle,
  showTitleSuggestions,
  titleSelectRef,
  filteredTitles,
  totalTitles,
  catalogState,
  catalogValue,
  rankerValue,
  readinessReport,
  artifactReport,
  qualityReport,
  signalsLoading,
  showNotice,
  notice,
  backend,
  selectedMovie,
  results,
  resultsKind,
  resultHeading,
  recommendationSource,
  lastRecommendationRequestId,
  feedbackByMovieId,
  feedbackNotice,
  isSearching,
  isSelecting,
  loadingRecs,
  latestMovies,
  recentMovies,
  username,
  sessionId,
  onSelectMode,
  onTitleQueryChange,
  onTitleFocus,
  onTitleBlur,
  onTitleEscape,
  onSubmitSearch,
  onClearTitle,
  onChooseTitle,
  onRetryBootstrap,
  onRefreshSignals,
  onRecommend,
  onSelectResultMovie,
  onRecordFeedback,
  onPickPopular,
  onPickRecent,
}: SearchPageProps) {
  return (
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
              onClick={() => onSelectMode("title")}
            >
              <Search size={14} />
              Title Search
            </button>
            <button
              className={`search-mode-tab ${mode === "semantic" ? "active" : ""}`}
              type="button"
              onClick={() => onSelectMode("semantic")}
            >
              <Sparkles size={14} />
              AI Semantic Search
            </button>
          </div>

          <div className="title-select" ref={titleSelectRef} onBlur={onTitleBlur}>
            <div className="search-box title-select-box relative flex w-full items-center">
              {mode === "semantic" ? (
                <Sparkles size={18} className="mode-icon-semantic shrink-0 text-[var(--cinema-cyan)]" />
              ) : (
                <Search size={18} className="shrink-0 text-[var(--quiet)]" />
              )}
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
                    onSubmitSearch();
                  }
                }}
                placeholder={mode === "title" ? "Search by title, e.g. Inception..." : "Describe a plot, mood, or genre..."}
                className="ml-2 flex-1"
              />
              {hasTitleQuery && (
                <button
                  className="clear-title mr-2 grid cursor-pointer place-items-center border-0 bg-transparent p-1 text-[var(--muted)]"
                  type="button"
                  aria-label="Clear selected title"
                  onClick={onClearTitle}
                >
                  <X size={16} />
                </button>
              )}
              <button
                className="search-btn-primary"
                type="button"
                onClick={onSubmitSearch}
                aria-label="Search"
              >
                {mode === "semantic" ? <Sparkles size={14} /> : <Search size={14} />}
                <span>Search</span>
              </button>
            </div>

            {showTitleSuggestions && mode === "title" && (
              <VirtualizedTitleList
                items={filteredTitles}
                totalTitles={totalTitles}
                catalogLoading={catalogState !== "ready"}
                onSelect={onChooseTitle}
                className="title-list streamlit-title-list"
                maxHeight={320}
                rowHeight={38}
                preventBlurOnMouseDown={true}
              />
            )}
          </div>

          {showNotice && (
            <div className={`notice ${catalogState}`}>
              <span>{notice}</span>
              <button type="button" onClick={onRetryBootstrap}>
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
              <ReadinessPanel report={readinessReport} loading={signalsLoading} onRefresh={onRefreshSignals} />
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
              onRecommend={() => onRecommend()}
              userId={username}
              sessionId={sessionId}
            />
          ) : null}

          {isSearching ? (
            <RecommendationSkeletonGrid
              eyebrow={mode === "semantic" ? "AI Semantic Search" : "Catalog Search"}
              heading={mode === "semantic" ? "Searching catalog by intent..." : "Searching movie database..."}
            />
          ) : loadingRecs ? (
            <RecommendationSkeletonGrid
              eyebrow="Ensemble pipeline"
              heading="Generating recommendations..."
            />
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
                    onSelect={onSelectResultMovie}
                    feedback={feedbackByMovieId[movie.id]}
                    onFeedback={onRecordFeedback}
                  />
                ))}
              </div>
            </section>
          ) : results.length === 0 && resultsKind === "search" && titleQuery.trim() && !isSearching && !isSelecting ? (
            <section className="results-section no-results">
              <div className="px-6 py-12 text-center text-[var(--muted)]">
                <Film size={48} className="mb-4 opacity-50" />
                <h3>No matches found for &quot;{titleQuery}&quot;</h3>
                <p className="text-[0.9rem]">Try checking your spelling or describe a plot using our AI Search mode!</p>
              </div>
            </section>
          ) : resultsKind === "idle" && titleQuery.trim() && !isSearching && !isSelecting ? (
            <section className="results-section no-results">
              <div className="px-6 py-12 text-center text-[var(--muted)]">
                <Sparkles size={48} className="mode-icon-semantic mb-4 text-[var(--accent)] opacity-50" />
                <h3>Press Enter to search by intent</h3>
                <p className="text-[0.9rem]">Type your query and press Enter, or wait a moment for AI Search to automatically run.</p>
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
                    onClick={() => onPickPopular(movie)}
                  >
                    <img
                      src={posterUrl(movie.poster_path)}
                      alt={movie.title}
                      loading="lazy"
                      onError={handlePosterError}
                      className="aspect-[2/3] w-full rounded-[10px] object-cover"
                    />
                    <strong className="line-clamp-1 text-[0.9rem] text-white">{movie.title}</strong>
                    <span className="text-[0.78rem] text-[var(--muted)]">{movieYear(movie)}</span>
                  </button>
                ))}
              </div>

              {recentMovies.length > 0 && (
                <div className="recent-picks-section mt-6">
                  <div className="section-title mb-3">
                    <div>
                      <span>Recent</span>
                      <h2>Recent Picks</h2>
                    </div>
                  </div>
                  <div className="recent-list flex gap-3 overflow-x-auto pb-2">
                    {recentMovies.map((movie) => (
                      <button
                        type="button"
                        key={`recent-${movie.id}`}
                        className="recent-pick-pill"
                        onPointerEnter={() => prefetchMovie(movie.id)}
                        onClick={() => onPickRecent(movie)}
                      >
                        <img
                          src={posterUrl(movie.poster_path)}
                          alt=""
                          loading="lazy"
                          onError={handlePosterError}
                          className="aspect-[2/3] w-8 rounded object-cover"
                        />
                        <span className="overflow-hidden text-[0.85rem] text-ellipsis whitespace-nowrap text-[var(--text)]">
                          {movie.title}
                        </span>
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
  );
}
