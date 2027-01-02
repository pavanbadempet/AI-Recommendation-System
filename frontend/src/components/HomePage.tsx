import React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock3,
  Fingerprint,
  Info,
  Loader2,
  Orbit,
  Play,
  Plus,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  SPOTLIGHT_IDS,
  resolveBackdropPath,
  resolveFilmAccent,
} from "../cinemaMeta";
import {
  compactGenres,
  directorLabel,
  movieScore,
  movieYear,
} from "../movieHelpers";
import { safeGetLocalStorage, safeSetLocalStorage } from "../storage";
import { KNOWN_TRAILERS } from "../trailers";
import type { AppPage, Movie } from "../types";
import { CinematicRow } from "./CinematicRow";
import { TrailerFrame } from "./TrailerFrame";

type MoodId = "all" | "action" | "scifi" | "crime" | "animation" | "drama";

interface MoodOption {
  id: MoodId;
  label: string;
  icon: React.ReactNode;
  flagshipTitle: string;
}

const MOOD_FILTERS: MoodOption[] = [
  { id: "all", label: "All Films", icon: <Sparkles size={14} aria-hidden="true" />, flagshipTitle: "Dune: Part Two" },
  { id: "action", label: "Action & Thrillers", icon: <Zap size={14} aria-hidden="true" />, flagshipTitle: "The Dark Knight" },
  { id: "scifi", label: "Sci-Fi & Mind-Benders", icon: <Orbit size={14} aria-hidden="true" />, flagshipTitle: "Interstellar" },
  { id: "crime", label: "Crime & Mystery", icon: <Fingerprint size={14} aria-hidden="true" />, flagshipTitle: "The Godfather" },
  { id: "animation", label: "Animation & Family", icon: <Clapperboard size={14} aria-hidden="true" />, flagshipTitle: "Spider-Man: Into the Spider-Verse" },
  { id: "drama", label: "Dramas & Epics", icon: <Clock3 size={14} aria-hidden="true" />, flagshipTitle: "The Shawshank Redemption" },
];

export const HomePage = React.memo(function HomePage({
  movies,
  heroIndex,
  loading,
  error,
  onHeroIndex,
  onOpenMovie,
  recentMovies,
  forYouMovies,
  forYouLoading: _forYouLoading,
  latestMovies: _latestMovies,
  latestLoading: _latestLoading,
  homeMode: _homeMode,
  onToggleMode: _onToggleMode,
  onNavigate: _onNavigate,
  onHoverMovie,
  onTrailerResolved,
  onToggleWatchlist,
}: {
  movies: Movie[];
  heroIndex: number;
  loading: boolean;
  error: string;
  onHeroIndex: (index: number) => void;
  onOpenMovie: (movie: Movie) => void;
  recentMovies: Movie[];
  forYouMovies: Movie[];
  forYouLoading: boolean;
  latestMovies: Movie[];
  latestLoading: boolean;
  homeMode: "foryou" | "latest" | "trending";
  onToggleMode: (mode: "foryou" | "latest" | "trending") => void;
  onNavigate?: (page: AppPage) => void;
  onHoverMovie?: (movieId?: number) => void;
  onTrailerResolved?: (movieId: number, trailerKey: string) => void;
  onToggleWatchlist?: (movie: Movie, added: boolean) => void;
}) {
  const hero = movies[heroIndex] || movies[0] || null;
  const isLoading = loading && movies.length === 0;

  const handleNoTrailer = React.useCallback(() => {
    const playableIndex = movies.findIndex((m, idx) => {
      return idx !== heroIndex && Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]);
    });
    if (playableIndex >= 0) {
      onHeroIndex(playableIndex);
    }
  }, [movies, heroIndex, onHeroIndex]);

  const handleTrailerResolved = React.useCallback((key: string) => {
    if (hero) {
      onTrailerResolved?.(hero.id, key);
    }
  }, [hero, onTrailerResolved]);

  const [activeMood, setActiveMood] = React.useState<MoodId>("all");
  const [heroMuted, setHeroMuted] = React.useState(true);
  const [heroHovered, setHeroHovered] = React.useState(false);
  const [heroTrailerPlaying, setHeroTrailerPlaying] = React.useState(false);

  const spotlightIndices = React.useMemo(() => {
    const picked: number[] = [];
    for (const id of SPOTLIGHT_IDS) {
      const idx = movies.findIndex((m) => m.id === id);
      if (idx >= 0 && !picked.includes(idx)) picked.push(idx);
    }
    if (picked.length < 5) {
      movies.forEach((m, idx) => {
        if (picked.length < 6 && !picked.includes(idx) && resolveBackdropPath(m)) {
          picked.push(idx);
        }
      });
    }
    return picked.length > 0 ? picked : movies.length > 0 ? [0] : [];
  }, [movies]);

  const activeSpotlightPos = spotlightIndices.indexOf(heroIndex);
  const heroAccentRgb = resolveFilmAccent(hero?.id);

  const stepSpotlight = React.useCallback((delta: number) => {
    if (spotlightIndices.length <= 1) return;
    const currentPos = spotlightIndices.indexOf(heroIndex);
    const nextPos = currentPos >= 0
      ? (currentPos + delta + spotlightIndices.length) % spotlightIndices.length
      : 0;
    onHeroIndex(spotlightIndices[nextPos]);
  }, [spotlightIndices, heroIndex, onHeroIndex]);

  React.useEffect(() => {
    if (heroHovered || heroTrailerPlaying || spotlightIndices.length <= 1) return;
    const timer = window.setTimeout(() => {
      stepSpotlight(1);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [heroIndex, heroHovered, heroTrailerPlaying, spotlightIndices.length, stepSpotlight]);

  // Watchlist state for billboard button
  const [isHeroInWatchlist, setIsHeroInWatchlist] = React.useState(false);

  React.useEffect(() => {
    if (!hero?.id) return;
    try {
      const raw = safeGetLocalStorage("nova_watchlist_v2");
      const list = raw ? JSON.parse(raw) : [];
      setIsHeroInWatchlist(Array.isArray(list) && list.some((m: { id?: number }) => m.id === hero.id));
    } catch {
      setIsHeroInWatchlist(false);
    }
  }, [hero?.id]);

  const handleToggleWatchlist = React.useCallback(() => {
    if (!hero?.id) return;
    try {
      const raw = safeGetLocalStorage("nova_watchlist_v2");
      const list = raw ? JSON.parse(raw) : [];
      let updated: Movie[];
      if (list.some((m: { id?: number }) => m.id === hero.id)) {
        updated = list.filter((m: { id?: number }) => m.id !== hero.id);
        setIsHeroInWatchlist(false);
        onToggleWatchlist?.(hero, false);
      } else {
        updated = [hero, ...list];
        setIsHeroInWatchlist(true);
        onToggleWatchlist?.(hero, true);
      }
      safeSetLocalStorage("nova_watchlist_v2", JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }, [hero, onToggleWatchlist]);

  const heroOverview = hero?.overview
    ? hero.overview.length > 200
      ? `${hero.overview.slice(0, 200).replace(/\s+\S*$/, "")}...`
      : hero.overview
    : "";

  // Themed Curated Rails
  const vaultMovies = React.useMemo(() => {
    return [...movies]
      .sort((a, b) => ((b.vote_average ?? 0) * 1000 + (b.popularity ?? 0)) - ((a.vote_average ?? 0) * 1000 + (a.popularity ?? 0)))
      .slice(0, 10);
  }, [movies]);

  const anamorphicMovies = React.useMemo(() => {
    const titles = [
      "Dune: Part Two",
      "Interstellar",
      "The Matrix",
      "Gladiator",
      "Avatar",
      "Jurassic Park",
      "Inception",
      "The Dark Knight",
      "The Lord of the Rings: The Return of the King",
    ];
    const filtered = movies.filter((m) =>
      titles.some((t) => m.title.toLowerCase().includes(t.toLowerCase()))
    );
    return filtered.length >= 4 ? filtered : movies.slice(0, 8);
  }, [movies]);

  const scifiMovies = React.useMemo(() => {
    return movies.filter((m) => {
      const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
      return /science fiction|sci-fi/i.test(g);
    });
  }, [movies]);

  const crimeMovies = React.useMemo(() => {
    return movies.filter((m) => {
      const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
      return /crime|thriller|mystery/i.test(g);
    });
  }, [movies]);

  const epicsMovies = React.useMemo(() => {
    return movies.filter((m) => {
      const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
      return /drama|history|adventure/i.test(g) && !/science fiction|sci-fi|animation/i.test(g);
    });
  }, [movies]);

  const animationMovies = React.useMemo(() => {
    return movies.filter((m) => {
      const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
      return /animation|family/i.test(g);
    });
  }, [movies]);

  const actionMovies = React.useMemo(() => {
    return movies.filter((m) => {
      const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
      return /action|adventure/i.test(g) && !/animation/i.test(g);
    });
  }, [movies]);

  return (
    <main
      className="home-shell full-width-layout cinema-stage-shell"
      style={{ "--hero-accent-rgb": heroAccentRgb } as React.CSSProperties}
    >
      {hero ? (
        <div className="home-showcase full-width">
          {/* Full-Bleed Edge-to-Edge Spotlight Hero */}
          <section
            className="billboard-container hero-stage-fullbleed"
            aria-label="Featured film spotlight"
            onMouseEnter={() => setHeroHovered(true)}
            onMouseLeave={() => setHeroHovered(false)}
          >
            <div className="billboard-video">
              <TrailerFrame
                movie={hero}
                heroMuted={heroMuted}
                onPlaybackChange={setHeroTrailerPlaying}
                onNoTrailer={handleNoTrailer}
                onTrailerResolved={handleTrailerResolved}
              />
            </div>
            <div className="cinema-grain" aria-hidden="true" />
            <div className="hero-stage-inner">
              <div className="billboard-info">
                <div className="bb-eyebrow-row">
                  <span className="bb-tagline-badge">
                    <Sparkles size={11} aria-hidden="true" />
                    <span>FEATURED SPOTLIGHT</span>
                  </span>
                  {activeSpotlightPos >= 0 && (
                    <span className="bb-spotlight-counter">
                      0{activeSpotlightPos + 1} / 0{spotlightIndices.length}
                    </span>
                  )}
                </div>
                <h1 className="bb-title">{hero.title}</h1>
                <div className="bb-meta">
                  {movieScore(hero) !== "NR" && (
                    <span className="bb-rating-pill">★ {movieScore(hero)}</span>
                  )}
                  <span className="bb-year">{movieYear(hero)}</span>
                  {hero.runtime && <span className="bb-runtime">{hero.runtime} MIN</span>}
                  <span className="bb-genres">{compactGenres(hero.genres)}</span>
                </div>
                <p className="bb-overview">{heroOverview}</p>
                {directorLabel(hero) && (
                  <div className="bb-credits">
                    <span>
                      Directed by <strong>{directorLabel(hero)}</strong>
                    </span>
                  </div>
                )}
                <div className="billboard-actions">
                  <button
                    className="bb-play-btn"
                    type="button"
                    onClick={() => onOpenMovie(hero)}
                  >
                    <Play size={18} fill="currentColor" />
                    <span>Watch Trailer</span>
                  </button>
                  <button
                    className={`bb-list-btn ${isHeroInWatchlist ? "in-list" : ""}`}
                    type="button"
                    onClick={handleToggleWatchlist}
                  >
                    {isHeroInWatchlist ? <Check size={18} /> : <Plus size={18} />}
                    <span>{isHeroInWatchlist ? "In My List" : "My List"}</span>
                  </button>
                  <button
                    className="bb-info-btn"
                    type="button"
                    onClick={() => onOpenMovie(hero)}
                  >
                    <Info size={18} />
                    <span>More Info</span>
                  </button>
                  <button
                    className="bb-mute-btn"
                    type="button"
                    onClick={() => setHeroMuted((m) => !m)}
                    aria-label={heroMuted ? "Unmute spotlight trailer" : "Mute spotlight trailer"}
                    title={heroMuted ? "Unmute" : "Mute"}
                  >
                    {heroMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                  </button>
                </div>
              </div>

              {spotlightIndices.length > 1 && (
                <div className="spotlight-controls" aria-label="Spotlight carousel controls">
                  <div className="spotlight-pips" role="tablist" aria-label="Featured films">
                    {spotlightIndices.map((idx, pos) => {
                      const item = movies[idx];
                      const isActive = idx === heroIndex;
                      return (
                        <button
                          key={item?.id ?? idx}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={`Spotlight ${pos + 1}: ${item?.title || "Film"}`}
                          title={item?.title}
                          className={`spotlight-pip ${isActive ? "active" : ""} ${heroHovered || heroTrailerPlaying ? "paused" : ""}`}
                          onClick={() => onHeroIndex(idx)}
                        >
                          <span className="spotlight-pip-fill" />
                        </button>
                      );
                    })}
                  </div>
                  <div className="spotlight-arrows">
                    <button
                      type="button"
                      className="spotlight-arrow-btn"
                      aria-label="Previous featured film"
                      onClick={() => stepSpotlight(-1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="spotlight-arrow-btn"
                      aria-label="Next featured film"
                      onClick={() => stepSpotlight(1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Browse by Mood Quick Filters */}
          <div className="mood-deck-container" role="region" aria-label="Browse by Mood">
            <div className="mood-deck-header">
              <span className="mood-deck-title">Browse by Mood</span>
              {activeMood !== "all" && (
                <button
                  type="button"
                  className="mood-reset-btn"
                  onClick={() => setActiveMood("all")}
                >
                  Clear filter (Show All)
                </button>
              )}
            </div>
            <div className="mood-pills-row" role="tablist" aria-label="Movie moods and categories">
              {MOOD_FILTERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={activeMood === m.id}
                  className={`mood-pill ${activeMood === m.id ? "active" : ""}`}
                  onClick={() => {
                    setActiveMood(m.id);
                    const matchIdx = movies.findIndex((movie) =>
                      movie.title.toLowerCase().includes(m.flagshipTitle.toLowerCase())
                    );
                    if (matchIdx !== -1) {
                      onHeroIndex(matchIdx);
                    }
                  }}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Curated Rails */}
          <div className="category-rows">
            {activeMood === "action" && (
              <>
                <CinematicRow
                  title="Featured Action & Thrillers"
                  subtitle={`Showing ${actionMovies.length} high-octane blockbusters and adrenaline-fueled sagas`}
                  movies={actionMovies}
                  variant="vault"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Action Spectacles in Widescreen"
                  subtitle="Monumental action sequences captured for expansive widescreen presentation"
                  movies={actionMovies.filter((m) =>
                    ["The Dark Knight", "The Matrix", "Gladiator", "Avengers: Endgame", "Jurassic Park", "Dune: Part Two"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Mind-Bending Action Thrillers"
                  subtitle="High concepts, psychological stakes, and intense pacing"
                  movies={movies.filter((m) =>
                    ["Inception", "The Matrix", "The Dark Knight", "Fight Club"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
              </>
            )}

            {activeMood === "scifi" && (
              <>
                <CinematicRow
                  title="Featured Sci-Fi & Mind-Benders"
                  subtitle={`Showing ${scifiMovies.length} speculative masterworks, space voyages, and future visions`}
                  movies={scifiMovies}
                  variant="vault"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Cosmic Voyages in Widescreen"
                  subtitle="Expansive interstellar and planetary visual masterworks"
                  movies={scifiMovies.filter((m) =>
                    ["Interstellar", "Dune: Part Two", "The Matrix", "Avatar", "Jurassic Park"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Time Loops & Simulated Realities"
                  subtitle="Mind-bending realities and alternate timelines"
                  movies={scifiMovies.filter((m) =>
                    ["Inception", "The Matrix", "Back to the Future", "Blade Runner 2049"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
              </>
            )}

            {activeMood === "crime" && (
              <>
                <CinematicRow
                  title="Featured Crime & Mystery"
                  subtitle={`Showing ${crimeMovies.length} legendary mob sagas, noir investigations, and psychological thrillers`}
                  movies={crimeMovies}
                  variant="vault"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Epic Crime Sagas in Widescreen"
                  subtitle="Monumental underworld masterpieces and sprawling crime chronicles"
                  movies={crimeMovies.filter((m) =>
                    ["The Godfather", "The Dark Knight", "GoodFellas", "Pulp Fiction"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Dark Psychology & Investigations"
                  subtitle="Twisted puzzles, forensic mind games, and serial investigations"
                  movies={crimeMovies.filter((m) =>
                    ["Seven", "The Silence of the Lambs", "Fight Club", "Parasite"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
              </>
            )}

            {activeMood === "animation" && (
              <>
                <CinematicRow
                  title="Featured Animation & Family"
                  subtitle={`Showing ${animationMovies.length} boundary-pushing visual styles, anime masterworks, and heartfelt stories`}
                  movies={animationMovies}
                  variant="vault"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Stylized Universes in Widescreen"
                  subtitle="Vibrant animation spectacles and fantasy landscapes"
                  movies={animationMovies}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Family & Fantasy Adventures"
                  subtitle="Heartwarming adventures and imaginative family classics"
                  movies={movies.filter((m) =>
                    ["Spirited Away", "Coco", "Barbie", "Spider-Man: Into the Spider-Verse"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
              </>
            )}

            {activeMood === "drama" && (
              <>
                <CinematicRow
                  title="Featured Dramas & Epics"
                  subtitle={`Showing ${epicsMovies.length} monumental human stories, emotional depth, and award-winning legacies`}
                  movies={epicsMovies}
                  variant="vault"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Historical & Monumental Sagas in Widescreen"
                  subtitle="Expansive cinematic journeys of courage, redemption, and history"
                  movies={epicsMovies.filter((m) =>
                    ["Gladiator", "The Lord of the Rings: The Return of the King", "Titanic", "Oppenheimer", "Forrest Gump"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
                <CinematicRow
                  title="Intimate Human Dramas"
                  subtitle="Unforgettable character studies of perseverance and conviction"
                  movies={epicsMovies.filter((m) =>
                    ["The Shawshank Redemption", "Schindler's List", "12 Angry Men", "Whiplash"].some((t) =>
                      m.title.toLowerCase().includes(t.toLowerCase())
                    )
                  )}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />
              </>
            )}

            {activeMood === "all" && (
              <>
                {/* Top 10 Today */}
                <CinematicRow
                  title="Top 10 in the Vault"
                  subtitle="Highest-rated landmarks ranked by critical acclaim and audience pull"
                  movies={vaultMovies}
                  variant="vault"
                  isTop10
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Epic Widescreen Spectacles */}
                <CinematicRow
                  title="Epic Widescreen Spectacles"
                  subtitle="Visually expansive masterpieces made for the big screen"
                  movies={anamorphicMovies}
                  variant="anamorphic"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Personalized Recommendations (if available) */}
                {forYouMovies.length > 0 && (
                  <CinematicRow
                    title="Recommended For You"
                    subtitle="Personalized picks based on your watch history and taste"
                    movies={forYouMovies}
                    variant="standard"
                    onOpenMovie={onOpenMovie}
                    onHoverMovie={onHoverMovie}
                  />
                )}

                {/* Mind-Bending Sci-Fi */}
                <CinematicRow
                  title="Mind-Bending Sci-Fi"
                  subtitle="Time loops, space exploration, and futuristic worlds"
                  movies={scifiMovies}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Crime & Thriller Classics */}
                <CinematicRow
                  title="Crime & Thriller Classics"
                  subtitle="Gripping suspense, iconic mob dramas, and investigations"
                  movies={crimeMovies}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Award-Winning Dramas & Epics */}
                <CinematicRow
                  title="Award-Winning Dramas & Epics"
                  subtitle="Unforgettable stories of human courage, redemption, and history"
                  movies={epicsMovies}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Animation & Family Favorites */}
                <CinematicRow
                  title="Animation & Family Favorites"
                  subtitle="Boundary-pushing animated worlds and family favorites"
                  movies={animationMovies}
                  variant="standard"
                  onOpenMovie={onOpenMovie}
                  onHoverMovie={onHoverMovie}
                />

                {/* Recently Viewed / History */}
                {recentMovies.length > 0 && (
                  <CinematicRow
                    title="Continue Watching & Recently Explored"
                    movies={recentMovies}
                    variant="standard"
                    onOpenMovie={onOpenMovie}
                    onHoverMovie={onHoverMovie}
                  />
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <section className="billboard-container empty">
          <div>
            <Loader2 className={isLoading ? "spin" : undefined} size={28} />
            <h2>{isLoading ? "Loading Showcase" : "Unavailable"}</h2>
            <p>{error || "The recommendation service is warming up."}</p>
          </div>
        </section>
      )}
    </main>
  );
});
