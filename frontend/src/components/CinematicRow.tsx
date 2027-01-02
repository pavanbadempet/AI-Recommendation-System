import React from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { resolveBackdropPath, resolveBackdropUrl } from "../cinemaMeta";
import {
  directorLabel,
  handlePosterError,
  movieScore,
  movieYear,
  posterUrl,
  prefetchMovie,
} from "../movieHelpers";
import type { Movie } from "../types";

export function CinematicRow({
  title,
  subtitle,
  movies,
  variant = "standard",
  isTop10 = false,
  onOpenMovie,
  onHoverMovie,
}: {
  title: string;
  subtitle?: string;
  movies: Movie[];
  variant?: "standard" | "anamorphic" | "vault";
  isTop10?: boolean;
  onOpenMovie: (movie: Movie) => void;
  onHoverMovie?: (movieId?: number) => void;
}) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(true);

  const effectiveVariant: "standard" | "anamorphic" | "vault" =
    variant !== "standard" ? variant : isTop10 ? "vault" : "standard";

  const checkScroll = React.useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  }, []);

  React.useEffect(() => {
    checkScroll();
    const el = rowRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [checkScroll, movies.length]);

  const handleScroll = (direction: "left" | "right") => {
    const el = rowRef.current;
    if (!el) return;
    const distance = el.clientWidth * 0.75;
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  if (!movies || movies.length === 0) return null;

  return (
    <div className={`cinematic-row cinematic-row-${effectiveVariant}`}>
      <div className="row-header">
        <h3 className="row-title">{title}</h3>
        {subtitle && <span className="row-subtitle">{subtitle}</span>}
      </div>
      <div className="carousel-wrapper">
        {canScrollLeft && (
          <button
            type="button"
            className="carousel-arrow carousel-arrow-left"
            onClick={() => handleScroll("left")}
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft size={24} />
          </button>
        )}
        <div className="carousel-track" ref={rowRef}>
          {movies.map((movie, index) => {
            if (isTop10) {
              return (
                <div
                  key={`${title}-${movie.id}-${index}`}
                  className="top10-card-container"
                >
                  <button
                    type="button"
                    className="top10-movie-card"
                    onClick={() => onOpenMovie(movie)}
                    onPointerEnter={() => prefetchMovie(movie.id)}
                    onMouseEnter={() => onHoverMovie?.(movie.id)}
                    onFocus={() => onHoverMovie?.(movie.id)}
                    title={`#${index + 1} ${movie.title} (${movieYear(movie)})`}
                  >
                    <span className="top10-rank-numeral" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div className="top10-poster-col">
                      <div className="vault-poster-wrap">
                        <img
                          src={posterUrl(movie.poster_path)}
                          alt={movie.title}
                          loading="lazy"
                          className="card-poster"
                          onError={handlePosterError}
                        />
                        <div className="card-overlay-gradient" />
                        <div className="card-quick-badge">
                          <Play size={12} fill="currentColor" />
                        </div>
                      </div>
                      <div className="card-caption">
                        <span className="card-caption-title">{movie.title}</span>
                        <div className="card-caption-meta">
                          <span className="card-caption-info">{movieYear(movie)}</span>
                          {movieScore(movie) !== "NR" && (
                            <span className="card-caption-score">★ {movieScore(movie)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              );
            }

            if (effectiveVariant === "vault") {
              return (
                <div
                  key={`${title}-${movie.id}-${index}`}
                  className="vault-card-container"
                >
                  <button
                    type="button"
                    className="vault-movie-card"
                    onClick={() => onOpenMovie(movie)}
                    onPointerEnter={() => prefetchMovie(movie.id)}
                    onMouseEnter={() => onHoverMovie?.(movie.id)}
                    onFocus={() => onHoverMovie?.(movie.id)}
                    title={`${movie.title} (${movieYear(movie)}) - Watch Trailer`}
                  >
                    <div className="vault-poster-wrap">
                      <img
                        src={posterUrl(movie.poster_path)}
                        alt={movie.title}
                        loading="lazy"
                        className="card-poster"
                        onError={handlePosterError}
                      />
                      <div className="card-overlay-gradient" />
                      <div className="card-quick-badge">
                        <Play size={12} fill="currentColor" />
                      </div>
                    </div>
                    <div className="card-caption">
                      <span className="card-caption-title">{movie.title}</span>
                      <div className="card-caption-meta">
                        <span className="card-caption-info">
                          {movieYear(movie)}
                          {directorLabel(movie) ? ` • ${directorLabel(movie)}` : ""}
                        </span>
                        {movieScore(movie) !== "NR" && (
                          <span className="card-caption-score">★ {movieScore(movie)}</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              );
            }

            if (effectiveVariant === "anamorphic") {
              const hasLandscape = Boolean(resolveBackdropPath(movie));
              return (
                <div
                  key={`${title}-${movie.id}-${index}`}
                  className="anamorphic-card-container"
                >
                  <button
                    type="button"
                    className="anamorphic-movie-card"
                    onClick={() => onOpenMovie(movie)}
                    onPointerEnter={() => prefetchMovie(movie.id)}
                    onMouseEnter={() => onHoverMovie?.(movie.id)}
                    onFocus={() => onHoverMovie?.(movie.id)}
                    title={`${movie.title} (${movieYear(movie)}) - Watch Trailer`}
                  >
                    <div className="anamorphic-frame-wrap">
                      {hasLandscape ? (
                        <img
                          src={resolveBackdropUrl(movie)}
                          alt={movie.title}
                          loading="lazy"
                          className="anamorphic-frame-img"
                          onError={handlePosterError}
                        />
                      ) : (
                        <>
                          <img
                            src={posterUrl(movie.poster_path)}
                            alt=""
                            aria-hidden="true"
                            className="anamorphic-blur-bg"
                            onError={handlePosterError}
                          />
                          <img
                            src={posterUrl(movie.poster_path)}
                            alt={movie.title}
                            loading="lazy"
                            className="anamorphic-poster-inset"
                            onError={handlePosterError}
                          />
                        </>
                      )}
                      <div className="card-overlay-gradient" />
                      <div className="card-quick-badge">
                        <Play size={12} fill="currentColor" />
                      </div>
                    </div>
                    <div className="card-caption">
                      <span className="card-caption-title">{movie.title}</span>
                      <div className="card-caption-meta">
                        <span className="card-caption-info">
                          {movieYear(movie)}
                          {movie.runtime ? ` • ${movie.runtime}m` : ""}
                          {directorLabel(movie) ? ` • ${directorLabel(movie)}` : ""}
                        </span>
                        {movieScore(movie) !== "NR" && (
                          <span className="card-caption-score">★ {movieScore(movie)}</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              );
            }

            return (
              <div
                key={`${title}-${movie.id}-${index}`}
                className="movie-card-container"
              >
                <button
                  type="button"
                  className="cinematic-movie-card"
                  onClick={() => onOpenMovie(movie)}
                  onPointerEnter={() => prefetchMovie(movie.id)}
                  onMouseEnter={() => onHoverMovie?.(movie.id)}
                  onFocus={() => onHoverMovie?.(movie.id)}
                  title={`${movie.title} (${movieYear(movie)}) - Watch Cinema Trailer`}
                >
                  <div className="card-poster-wrap">
                    <img
                      src={posterUrl(movie.poster_path)}
                      alt={movie.title}
                      loading="lazy"
                      className="card-poster"
                      onError={handlePosterError}
                    />
                    <div className="card-overlay-gradient" />
                    <div className="card-quick-badge">
                      <Play size={12} fill="currentColor" />
                    </div>
                  </div>
                  <div className="card-caption">
                    <span className="card-caption-title">{movie.title}</span>
                    <div className="card-caption-meta">
                      <span className="card-caption-info">{movieYear(movie)}</span>
                      {movieScore(movie) !== "NR" && (
                        <span className="card-caption-score">★ {movieScore(movie)}</span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
        {canScrollRight && (
          <button
            type="button"
            className="carousel-arrow carousel-arrow-right"
            onClick={() => handleScroll("right")}
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>
    </div>
  );
}
