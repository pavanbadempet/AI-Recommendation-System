import React from "react";
import {
  Bookmark,
  Calendar,
  Clock3,
  ExternalLink,
  Film,
  Play,
  Share2,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { getMovieEnriched } from "../api";
import {
  personInitials,
  resolveBackdropUrl,
  resolveCastList,
  resolveFilmAccent,
} from "../cinemaMeta";
import {
  compactGenres,
  directorLabel,
  formatMatchPercentage,
  handlePosterError,
  movieReasons,
  movieScore,
  movieYear,
  posterUrl,
} from "../movieHelpers";
import { safeGetLocalStorage, safeSetLocalStorage } from "../storage";
import { KNOWN_TRAILERS } from "../trailers";
import type { Movie } from "../types";
import { TrailerFrame } from "./TrailerFrame";

function RatingCircle({ score }: { score: string }) {
  const numScore = score === "NR" ? 0 : Number(score) || 0;
  const percent = numScore * 10;
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  let strokeColor = "var(--danger)";
  if (numScore >= 7) strokeColor = "var(--success)";
  else if (numScore >= 5) strokeColor = "var(--warn)";

  return (
    <div className="modern-rating-badge" aria-label={score === "NR" ? "Not Rated" : `Rating ${score} out of 10`}>
      <svg className="rating-svg" viewBox="0 0 44 44">
        <circle
          className="rating-track"
          cx="22"
          cy="22"
          r={radius}
          fill="transparent"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="3"
        />
        {score !== "NR" && (
          <circle
            className="rating-fill"
            cx="22"
            cy="22"
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
          />
        )}
      </svg>
      <div className="rating-value">
        <span>{score}</span>
      </div>
    </div>
  );
}

export const MovieDialog = React.memo(function MovieDialog({
  movie,
  onClose,
  feedback,
  onFeedback,
  onRating,
  onWatchlistToggle,
  relatedMovies,
  onSelectMovie,
}: {
  movie: Movie;
  onClose: () => void;
  feedback?: "positive" | "negative";
  onFeedback?: (movie: Movie, value: "positive" | "negative") => void;
  onRating?: (movie: Movie, stars: number) => void;
  onWatchlistToggle?: (movie: Movie, added: boolean) => void;
  relatedMovies?: Movie[];
  onSelectMovie?: (movie: Movie) => void;
}) {
  const director = directorLabel(movie);
  const castMembers = React.useMemo(() => resolveCastList(movie), [movie]);
  const filmAccentRgb = resolveFilmAccent(movie.id);
  const genreList = React.useMemo(
    () =>
      Array.isArray(movie.genres)
        ? movie.genres.map((g) => String(g).trim()).filter(Boolean)
        : typeof movie.genres === "string"
          ? movie.genres.split(/[,|]/).map((g) => g.trim()).filter(Boolean)
          : [],
    [movie.genres]
  );
  const relatedList = React.useMemo(() => {
    if (!relatedMovies || relatedMovies.length === 0) return [];
    const currentGenres = new Set(genreList.map((g) => g.toLowerCase()));
    return relatedMovies
      .filter((candidate) => candidate.id !== movie.id)
      .map((candidate) => {
        const gText = Array.isArray(candidate.genres)
          ? candidate.genres.join(",")
          : typeof candidate.genres === "string"
            ? candidate.genres
            : "";
        const overlap = gText
          .split(/[,|]/)
          .map((g) => g.trim().toLowerCase())
          .filter((g) => currentGenres.has(g)).length;
        const score = overlap * 10 + (Number(candidate.vote_average) || 0);
        return { candidate, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => entry.candidate);
  }, [relatedMovies, movie.id, genreList]);
  const runtime = movie.runtime ? `${movie.runtime} min` : "";
  const overview = movie.overview || "No overview is available for this title.";
  const explanation = movie.explanation_text || movieReasons(movie).join(" | ");
  const rating = movieScore(movie);

  // Masterpiece States
  const [userRating, setUserRating] = React.useState(0);
  const [hoverRating, setHoverRating] = React.useState(0);
  const WATCHLIST_STORAGE_KEY = "nova_watchlist_v2";
  const [inWatchlist, setInWatchlist] = React.useState(() => {
    try {
      const raw = safeGetLocalStorage(WATCHLIST_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) && list.some((m: { id?: number }) => m.id === movie.id);
    } catch {
      return false;
    }
  });
  const [toast, setToast] = React.useState("");
  const [currentTrailerKey, setCurrentTrailerKey] = React.useState<string | null>(
    movie.trailer_key || KNOWN_TRAILERS[movie.id] || null
  );

  React.useEffect(() => {
    setUserRating(0);
    setHoverRating(0);
    try {
      const raw = safeGetLocalStorage(WATCHLIST_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      setInWatchlist(Array.isArray(list) && list.some((m: { id?: number }) => m.id === movie.id));
    } catch {
      setInWatchlist(false);
    }
    const initialKey = movie.trailer_key || KNOWN_TRAILERS[movie.id] || null;
    setCurrentTrailerKey(initialKey);
    if (!initialKey) {
      getMovieEnriched(movie.id)
        .then((res) => {
          if (res.data.trailer_key) {
            setCurrentTrailerKey(res.data.trailer_key);
          }
        })
        .catch(() => {});
    }
  }, [movie.id, movie.trailer_key]);

  const dialogRef = React.useRef<HTMLElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [movie.id]);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
  }, []);

  React.useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 2200);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    document.body.classList.add("modal-open");
    window.addEventListener("keydown", onKeyDown);
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    firstFocusable?.focus();
    return () => {
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="movie-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-glow-aura" style={{ '--movie-backdrop': `url(${resolveBackdropUrl(movie)})`, '--hero-accent-rgb': filmAccentRgb } as React.CSSProperties} />

      <section
        ref={dialogRef}
        className="movie-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`${movie.title} details`}
        style={{ '--hero-accent-rgb': filmAccentRgb } as React.CSSProperties}
      >
        <div className="mobile-sheet-handle" style={{ width: "36px", height: "5px", background: "rgba(255, 255, 255, 0.15)", borderRadius: "10px", margin: "12px auto 0 auto", display: "none" }} />
        <div className="dialog-topbar">
          <div className="dialog-topbar-meta">
            <span className="dialog-topbar-badge">NOW SHOWING</span>
            <span className="dialog-topbar-title">{movieYear(movie)} · {compactGenres(movie.genres)}</span>
          </div>
          <button className="dialog-close" type="button" aria-label="Close movie details" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="dialog-content" ref={contentRef}>
          <div className="dialog-media">
            <TrailerFrame
              movie={movie}
              initialTrailerKey={currentTrailerKey}
              interactive={true}
              onTrailerResolved={setCurrentTrailerKey}
            />
          </div>

          <div className="dialog-grid">
            <div className="dialog-main">
              <div className="dialog-title-row">
                <h2>{movie.title}</h2>
                <RatingCircle score={rating} />
              </div>

              <div className="dialog-meta-row">
                <span className="meta-badge">
                  <Calendar size={14} />
                  <span>{movieYear(movie)}</span>
                </span>
                {runtime && (
                  <span className="meta-badge">
                    <Clock3 size={14} />
                    <span>{runtime}</span>
                  </span>
                )}
                {genreList.map((g) => (
                  <span key={g} className="meta-badge genre">
                    <Film size={14} />
                    <span>{g}</span>
                  </span>
                ))}
                {movie.similarity_score !== undefined && movie.similarity_score !== null && (
                  <span className="meta-badge" style={{ background: "rgba(6, 182, 212, 0.15)", color: "#22d3ee", border: "1px solid rgba(6, 182, 212, 0.25)" }}>
                    <Sparkles size={13} />
                    <span>{formatMatchPercentage(movie.similarity_score)}% Match</span>
                  </span>
                )}
              </div>

              <p className="dialog-overview" style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "#cbd5e1", margin: "14px 0 0 0" }}>
                {overview}
              </p>

              {explanation && (
                <div className="dialog-vibe-card">
                  <div className="vibe-header">
                    <Sparkles size={14} aria-hidden="true" />
                    <span>Why You&apos;ll Love This</span>
                  </div>
                  <p className="vibe-text">{explanation}</p>
                </div>
              )}

              {(director || castMembers.length > 0) && (
                <div className="dialog-credits-section" aria-label="Cast and crew">
                  <h3 className="dialog-section-label">Cast &amp; Crew</h3>
                  <div className="cast-strip">
                    {director && (
                      <div className="cast-chip director">
                        <span className="cast-avatar" aria-hidden="true">{personInitials(director)}</span>
                        <span className="cast-copy">
                          <strong>{director}</strong>
                          <small>Director</small>
                        </span>
                      </div>
                    )}
                    {castMembers.map((member) => (
                      <div key={member} className="cast-chip">
                        <span className="cast-avatar" aria-hidden="true">{personInitials(member)}</span>
                        <span className="cast-copy">
                          <strong>{member}</strong>
                          <small>Cast</small>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="dialog-sidebar">
              {onFeedback && (
                <div className="sidebar-section">
                  <h3>My Vibe</h3>
                  <div className="dialog-feedback-actions">
                    <button
                      type="button"
                      className={`feedback-btn thumbs-up ${feedback === "positive" ? "active" : ""}`}
                      onClick={() => {
                        onFeedback(movie, "positive");
                        showToast("Marked as Liked!");
                      }}
                      aria-label="Thumbs up"
                    >
                      <ThumbsUp size={16} />
                      <span>Like</span>
                    </button>
                    <button
                      type="button"
                      className={`feedback-btn thumbs-down ${feedback === "negative" ? "active" : ""}`}
                      onClick={() => {
                        onFeedback(movie, "negative");
                        showToast("Marked as Disliked.");
                      }}
                      aria-label="Thumbs down"
                    >
                      <ThumbsDown size={16} />
                      <span>Dislike</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="sidebar-section">
                <h3>My Rating</h3>
                <div className="star-rating-container">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= (hoverRating || userRating) ? "filled" : ""}`}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => {
                        setUserRating(star);
                        if (onRating) {
                          onRating(movie, star);
                        }
                        showToast(`Rated ${star} Star${star > 1 ? "s" : ""}! Real-time signal synced.`);
                      }}
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star size={20} fill={star <= (hoverRating || userRating) ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="sidebar-section">
                <h3>Collection</h3>
                <div className="sidebar-actions-grid">
                  <button
                    type="button"
                    className={`action-pill-btn ${inWatchlist ? "active" : ""}`}
                    onClick={() => {
                      try {
                        const raw = safeGetLocalStorage(WATCHLIST_STORAGE_KEY);
                        let list = raw ? JSON.parse(raw) : [];
                        if (!Array.isArray(list)) list = [];
                        const exists = list.some((m: { id?: number }) => m.id === movie.id);
                        if (exists) {
                          list = list.filter((m: { id?: number }) => m.id !== movie.id);
                          safeSetLocalStorage(WATCHLIST_STORAGE_KEY, JSON.stringify(list));
                          setInWatchlist(false);
                          showToast("Removed from Watchlist");
                          onWatchlistToggle?.(movie, false);
                        } else {
                          list = [movie, ...list.filter((m: { id?: number }) => m.id !== movie.id)];
                          safeSetLocalStorage(WATCHLIST_STORAGE_KEY, JSON.stringify(list));
                          setInWatchlist(true);
                          showToast("Saved to Watchlist!");
                          onWatchlistToggle?.(movie, true);
                        }
                      } catch {
                        setInWatchlist(!inWatchlist);
                      }
                    }}
                  >
                    <Bookmark size={15} fill={inWatchlist ? "currentColor" : "none"} />
                    <span>{inWatchlist ? "Watchlisted" : "Watchlist"}</span>
                  </button>
                  <button
                    type="button"
                    className="action-pill-btn"
                    onClick={() => {
                      try {
                        navigator.clipboard.writeText(window.location.href);
                        showToast("Copied link to clipboard!");
                      } catch {
                        showToast("Failed to copy link.");
                      }
                    }}
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                {currentTrailerKey ? (
                  <a className="dialog-action-btn primary" href={`https://www.youtube.com/watch?v=${currentTrailerKey}`} target="_blank" rel="noreferrer">
                    <Play size={16} fill="currentColor" />
                    <span>Watch Full Trailer</span>
                  </a>
                ) : (
                  <a className="dialog-action-btn primary" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(movie.title + " " + (movie.release_date?.slice(0, 4) || "") + " official trailer")}`} target="_blank" rel="noreferrer">
                    <Play size={16} fill="currentColor" />
                    <span>Find Trailer on YouTube</span>
                  </a>
                )}
                <a
                  className="dialog-action-btn secondary"
                  href={`https://www.themoviedb.org/movie/${movie.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                >
                  <ExternalLink size={14} />
                  <span>View on TMDB</span>
                </a>
              </div>
            </div>
          </div>

          {relatedList.length > 0 && onSelectMovie && (
            <div className="dialog-related-section" aria-label="More like this">
              <div className="dialog-related-header">
                <h3>More Like This</h3>
                <span>Shared genres &amp; acclaim</span>
              </div>
              <div className="dialog-related-grid">
                {relatedList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="dialog-related-card"
                    onClick={() => onSelectMovie(item)}
                  >
                    <div className="dialog-related-poster-wrap">
                      <img
                        src={posterUrl(item.poster_path)}
                        alt={item.title}
                        loading="lazy"
                        onError={handlePosterError}
                      />
                      <span className="dialog-related-play" aria-hidden="true">
                        <Play size={12} fill="currentColor" />
                      </span>
                    </div>
                    <strong className="dialog-related-title">{item.title}</strong>
                    <span className="dialog-related-meta">
                      <span>{movieYear(item)}</span>
                      {movieScore(item) !== "NR" && (
                        <span className="card-caption-score">★ {movieScore(item)}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {toast && (
          <div className="dialog-toast">
            <Sparkles size={14} />
            <span>{toast}</span>
          </div>
        )}
      </section>
    </div>
  );
});
