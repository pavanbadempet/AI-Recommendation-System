import React from "react";
import {
  Clock3,
  Film,
  Gauge,
  Loader2,
  Play,
  Server,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  WandSparkles,
} from "lucide-react";
import { recordEvent } from "../api";
import {
  cleanStage,
  compactGenres,
  confidence,
  evidenceChips,
  formatCount,
  handlePosterError,
  movieReasons,
  movieScore,
  movieYear,
  posterUrl,
  prefetchMovie,
  semanticPercent,
  serviceLabel,
} from "../movieHelpers";
import { KNOWN_TRAILERS } from "../trailers";
import type { Movie } from "../types";
import { shortId } from "./StatusPanels";

export type ResultsKind = "idle" | "search" | "recommendations";
export type FeedbackValue = "positive" | "negative";

export const MoviePoster = React.memo(function MoviePoster({
  movie,
  onSelect,
}: {
  movie: Movie;
  onSelect: (movie: Movie) => void;
}) {
  return (
    <button
      className="poster-card"
      type="button"
      onClick={() => onSelect(movie)}
      onPointerEnter={() => prefetchMovie(movie.id)}
      title={movie.title}
    >
      <img src={posterUrl(movie.poster_path)} alt={movie.title} loading="lazy" onError={handlePosterError} />
    </button>
  );
});

export const RecommendationCard = React.memo(function RecommendationCard({
  movie,
  rank,
  onSelect,
  feedback,
  onFeedback,
}: {
  movie: Movie;
  rank?: number;
  onSelect: (movie: Movie) => void;
  feedback?: FeedbackValue;
  onFeedback: (movie: Movie, value: FeedbackValue) => void;
}) {
  const reasons = movieReasons(movie);
  const semantic = semanticPercent(movie);
  const chips = evidenceChips(movie);
  return (
    <article className="recommendation-card">
      <div className="card-media">
        <MoviePoster movie={movie} onSelect={onSelect} />
        {rank ? <span className="rank-pill">#{rank}</span> : null}
      </div>
      <div className="recommendation-body">
        <div className="card-title-row">
          <strong>{movie.title}</strong>
          <span>{movieYear(movie)}</span>
        </div>
        <div className="signal-row">
          <span>
            <Gauge size={14} />
            {confidence(movie)}
          </span>
          <span>
            <Star size={14} fill="currentColor" />
            {movieScore(movie)}
          </span>
          {semantic && (
            <span>
              <Sparkles size={14} />
              {semantic}
            </span>
          )}
        </div>
        <div className="genre-line">{compactGenres(movie.genres)}</div>
        {/* Retrieval stage badge — Requirements 7.1, 7.2 */}
        {movie.retrieval_stage && (
          <div className="retrieval-stage-badge" aria-label={`Retrieved via ${movie.retrieval_stage}`}>
            {cleanStage(movie.retrieval_stage)}
          </div>
        )}
        {/* Retrieval signals — Requirements 7.3 */}
        {movie.retrieval_signals && Object.keys(movie.retrieval_signals).length > 0 && (
          <dl className="retrieval-signals-dl" aria-label="Retrieval signals">
            {Object.entries(movie.retrieval_signals)
              .filter(([, v]) => v != null && typeof v !== "object")
              .slice(0, 3)
              .map(([k, v]) => (
                <div key={k} className="retrieval-signal-row">
                  <dt>{k.replaceAll("_", " ")}</dt>
                  <dd>{typeof v === "number" ? (v as number).toFixed(3) : String(v)}</dd>
                </div>
              ))}
          </dl>
        )}
        {/* Explanation text — Requirements 7.4 */}
        {movie.explanation_text && (
          <p className="card-explanation" aria-label="AI explanation">{movie.explanation_text}</p>
        )}
        {chips.length > 0 && (
          <div className="evidence-chips">
            {chips.map((chip) => (
              <span key={chip}>{chip}</span>
            ))}
          </div>
        )}
        {reasons.length > 0 && reasons[0] !== movie.explanation_text && <p>{reasons[0]}</p>}
        <div className="feedback-row" role="group" aria-label={`Feedback for ${movie.title}`}>
          <button
            className={feedback === "positive" ? "active positive" : ""}
            type="button"
            title="More like this"
            onClick={() => onFeedback(movie, "positive")}
          >
            <ThumbsUp size={14} />
            <span>More</span>
          </button>
          <button
            className={feedback === "negative" ? "active negative" : ""}
            type="button"
            title="Less like this"
            onClick={() => onFeedback(movie, "negative")}
          >
            <ThumbsDown size={14} />
            <span>Less</span>
          </button>
        </div>
      </div>
    </article>
  );
});

export function ResultContextBar({
  kind,
  backend,
  sourceMovie,
  requestId,
  query,
}: {
  kind: ResultsKind;
  backend: string;
  sourceMovie: Movie | null;
  requestId: string | null;
  query: string;
}) {
  const sourceLabel =
    kind === "recommendations"
      ? sourceMovie?.title || "Selected title"
      : query.trim() || "Catalog query";
  return (
    <div className="result-context" aria-label="Result context">
      <span>
        <Film size={14} />
        {sourceLabel}
      </span>
      {kind === "recommendations" && (
        <span>
          <Sparkles size={14} />
          {shortId(requestId)}
        </span>
      )}
      <span>
        <Server size={14} />
        {serviceLabel(backend)}
      </span>
    </div>
  );
}

export const MovieSpotlight = React.memo(function MovieSpotlight({
  movie,
  loading,
  onRecommend,
  userId,
  sessionId,
}: {
  movie: Movie;
  loading: boolean;
  onRecommend: () => void;
  userId: string | null;
  sessionId: string;
}) {
  const [likedStatus, setLikedStatus] = React.useState<"none" | "liked" | "disliked">("none");
  const reasons = movieReasons(movie);
  const semantic = semanticPercent(movie);
  const chips = evidenceChips(movie);
  return (
    <section
      className="spotlight"
      style={{ "--poster-bg": `url(${posterUrl(movie.poster_path)})` } as React.CSSProperties}
    >
      <div className="poster-column">
        <img className="detail-poster" src={posterUrl(movie.poster_path)} alt={movie.title} onError={handlePosterError} />
        <div className="poster-stat">
          <Star size={16} fill="currentColor" />
          <span>{movieScore(movie)}</span>
          <small>{formatCount(movie.vote_count)} votes</small>
        </div>
      </div>
      <div className="spotlight-copy">
        <div className="eyebrow">
          <Film size={15} />
          {compactGenres(movie.genres)}
        </div>
        <h1>{movie.title}</h1>
        <div className="meta-row">
          <span>
            <Clock3 size={15} />
            {movieYear(movie)}
          </span>
          <span>
            <TrendingUp size={15} />
            Popularity {formatCount(movie.popularity)}
          </span>
          <span>
            <WandSparkles size={15} />
            {cleanStage(movie.retrieval_stage)}
          </span>
          {semantic && (
            <span>
              <Sparkles size={15} />
              {semantic}
            </span>
          )}
        </div>
        <p>{movie.overview || "No overview is available for this title."}</p>

        <div className="interaction-panel">
          <button
            className={`interaction-btn ${likedStatus === "liked" ? "active-like" : ""}`}
            title="Like this movie"
            onClick={async () => {
              try {
                await recordEvent({
                  user_id: userId ?? undefined,
                  event_type: "rating",
                  movie_id: movie.id,
                  rating: 5.0,
                  session_id: sessionId,
                });
                setLikedStatus("liked");
              } catch (e) {
                console.error("Failed to rate", e);
              }
            }}
          >
            <ThumbsUp size={16} fill={likedStatus === "liked" ? "currentColor" : "none"} /> Like
          </button>
          <button
            className={`interaction-btn ${likedStatus === "disliked" ? "active-dislike" : ""}`}
            title="Dislike this movie"
            onClick={async () => {
              try {
                await recordEvent({
                  user_id: userId ?? undefined,
                  event_type: "rating",
                  movie_id: movie.id,
                  rating: 1.0,
                  session_id: sessionId,
                });
                setLikedStatus("disliked");
              } catch (e) {
                console.error("Failed to rate", e);
              }
            }}
          >
            <ThumbsDown size={16} fill={likedStatus === "disliked" ? "currentColor" : "none"} /> Dislike
          </button>
        </div>

        {reasons.length > 0 && (
          <div className="reason-panel">
            <strong>Why it matched</strong>
            {reasons.map((reason) => (
              <span key={reason}>{reason}</span>
            ))}
            {chips.length > 0 && (
              <div className="evidence-chips wide">
                {chips.map((chip) => (
                  <span key={chip}>{chip}</span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="action-row">
          <button className="primary-action" type="button" onClick={onRecommend} disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : <Sparkles size={18} />}
            {loading ? "Getting similar recommendations" : "Get Similar Recommendations"}
          </button>
          {(movie.trailer_key || KNOWN_TRAILERS[movie.id]) && (
            <a className="ghost-action" href={`https://www.youtube.com/watch?v=${movie.trailer_key || KNOWN_TRAILERS[movie.id]}`} target="_blank" rel="noreferrer">
              <Play size={18} />
              Trailer
            </a>
          )}
        </div>
      </div>
    </section>
  );
});

export function RecommendationSkeletonGrid({
  eyebrow,
  heading,
  count = 6,
}: {
  eyebrow: string;
  heading: string;
  count?: number;
}) {
  return (
    <section className="results-section" aria-busy="true">
      <div className="section-title">
        <div>
          <span>{eyebrow}</span>
          <h2>{heading}</h2>
        </div>
      </div>
      <div className="poster-grid">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="recommendation-card skeleton-card"
            style={{
              height: "380px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.05)",
              borderRadius: "16px",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div className="skeleton" style={{ height: "180px", borderRadius: "12px" }} />
            <div className="skeleton" style={{ height: "24px", width: "80%", borderRadius: "6px" }} />
            <div className="skeleton" style={{ height: "16px", width: "40%", borderRadius: "4px" }} />
            <div className="skeleton" style={{ height: "48px", width: "100%", borderRadius: "8px" }} />
            <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }} />
              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}


