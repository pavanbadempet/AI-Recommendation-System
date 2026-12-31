import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Bookmark,
  Compass,
  Database,
  Film,
  Home,
  Network,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import type { Movie, MovieTitle } from "./types";
import { resolvePosterUrl } from "./cinemaMeta";

export interface PaletteRoute {
  id: string;
  label: string;
  hint: string;
  group: "Discover" | "Engineering" | "Product";
}

const PALETTE_ROUTES: PaletteRoute[] = [
  { id: "home", label: "Discover Showcase", hint: "Featured spotlight & shelves", group: "Discover" },
  { id: "search", label: "Search & Filter", hint: "Title & semantic search workspace", group: "Discover" },
  { id: "profile", label: "Watchlist & Taste", hint: "Saved films & rating history", group: "Discover" },
  { id: "data-platform", label: "Lakehouse Architecture", hint: "Delta Medallion & streaming spec", group: "Engineering" },
  { id: "dashboard", label: "System Telemetry", hint: "Hardware profile & SLO metrics", group: "Engineering" },
  { id: "evaluation", label: "Model Evaluation", hint: "Benchmarks & offline metrics", group: "Engineering" },
  { id: "knowledge-graph", label: "Knowledge Graph", hint: "Multi-hop semantic explorer", group: "Engineering" },
  { id: "vector-space", label: "3D Neural Vector Galaxy", hint: "Poincaré embedding space", group: "Engineering" },
  { id: "pricing", label: "Pricing & Plans", hint: "API tiers & limits", group: "Product" },
  { id: "status", label: "Platform Status", hint: "Service uptime & latency", group: "Product" },
];

function routeIcon(id: string) {
  switch (id) {
    case "home": return <Home size={15} />;
    case "search": return <Search size={15} />;
    case "profile": return <Bookmark size={15} />;
    case "data-platform": return <Database size={15} />;
    case "dashboard": return <Activity size={15} />;
    case "evaluation": return <BarChart3 size={15} />;
    case "knowledge-graph": return <Network size={15} />;
    case "vector-space": return <Compass size={15} />;
    case "pricing": return <Tag size={15} />;
    default: return <Film size={15} />;
  }
}

type PaletteItem =
  | { kind: "semantic"; key: string; query: string }
  | { kind: "movie"; key: string; movie: Movie }
  | { kind: "title"; key: string; title: MovieTitle }
  | { kind: "route"; key: string; route: PaletteRoute };

export function SpotlightPalette({
  open,
  onClose,
  movies,
  titles,
  onOpenMovie,
  onNavigate,
  onSemanticSearch,
  onPickTitle,
}: {
  open: boolean;
  onClose: () => void;
  movies: Movie[];
  titles: MovieTitle[];
  onOpenMovie: (movie: Movie) => void;
  onNavigate: (page: string) => void;
  onSemanticSearch: (query: string) => void;
  onPickTitle: (title: MovieTitle) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [open, onClose]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    if (q.length >= 2) {
      list.push({ kind: "semantic", key: `sem:${q}`, query: query.trim() });
    }

    const matchedMovies = movies
      .filter((m) => {
        if (!q) return true;
        const g = typeof m.genres === "string" ? m.genres : Array.isArray(m.genres) ? m.genres.join(" ") : "";
        return (
          m.title.toLowerCase().includes(q) ||
          g.toLowerCase().includes(q) ||
          (m.director || "").toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 6 : 5);

    for (const movie of matchedMovies) {
      list.push({ kind: "movie", key: `m:${movie.id}`, movie });
    }

    if (q.length >= 2 && matchedMovies.length < 6) {
      const seenIds = new Set(matchedMovies.map((m) => m.id));
      const catalogHits = titles
        .filter((t) => !seenIds.has(t.id) && t.title.toLowerCase().includes(q))
        .slice(0, 6 - matchedMovies.length);
      for (const t of catalogHits) {
        list.push({ kind: "title", key: `t:${t.id}`, title: t });
      }
    }

    const matchedRoutes = PALETTE_ROUTES.filter(
      (r) =>
        !q ||
        r.label.toLowerCase().includes(q) ||
        r.hint.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q)
    ).slice(0, q ? 5 : 6);

    for (const route of matchedRoutes) {
      list.push({ kind: "route", key: `r:${route.id}`, route });
    }

    return list;
  }, [movies, titles, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function activate(item: PaletteItem) {
    onClose();
    if (item.kind === "semantic") {
      onSemanticSearch(item.query);
    } else if (item.kind === "movie") {
      onOpenMovie(item.movie);
    } else if (item.kind === "title") {
      onPickTitle(item.title);
    } else {
      onNavigate(item.route.id);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      activate(items[activeIndex]);
    }
  }

  if (!open) return null;

  return (
    <div
      className="spotlight-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="spotlight-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Spotlight command palette"
      >
        <div className="spotlight-input-row">
          <Search size={18} className="spotlight-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="spotlight-input"
            placeholder="Search films, directors, moods, or jump to any view..."
            aria-label="Spotlight search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="spotlight-kbd">ESC</kbd>
          <button
            type="button"
            className="spotlight-close-btn"
            aria-label="Close command palette"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="spotlight-results" role="listbox" aria-label="Command palette results">
          {items.length === 0 ? (
            <div className="spotlight-empty">No matching titles or destinations.</div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === activeIndex;
              if (item.kind === "semantic") {
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`spotlight-item semantic ${isSelected ? "selected" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate(item)}
                  >
                    <span className="spotlight-item-icon accent">
                      <Sparkles size={15} />
                    </span>
                    <span className="spotlight-item-copy">
                      <strong>AI Semantic Search: &ldquo;{item.query}&rdquo;</strong>
                      <small>Search by plot, mood, tone, or theme</small>
                    </span>
                    <span className="spotlight-item-tag">Semantic</span>
                  </button>
                );
              }
              if (item.kind === "movie") {
                const year = item.movie.release_date?.slice(0, 4) || "";
                const rating = item.movie.vote_average ? item.movie.vote_average.toFixed(1) : "";
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`spotlight-item ${isSelected ? "selected" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate(item)}
                  >
                    <img
                      src={resolvePosterUrl(item.movie.poster_path)}
                      alt=""
                      className="spotlight-poster"
                      loading="lazy"
                    />
                    <span className="spotlight-item-copy">
                      <strong>{item.movie.title}</strong>
                      <small>
                        {[year, item.movie.director].filter(Boolean).join(" · ") || "Film"}
                      </small>
                    </span>
                    {rating && <span className="spotlight-rating">★ {rating}</span>}
                  </button>
                );
              }
              if (item.kind === "title") {
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`spotlight-item ${isSelected ? "selected" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate(item)}
                  >
                    <span className="spotlight-item-icon">
                      <Film size={15} />
                    </span>
                    <span className="spotlight-item-copy">
                      <strong>{item.title.title}</strong>
                      <small>Catalog title</small>
                    </span>
                    <span className="spotlight-item-tag">Title</span>
                  </button>
                );
              }
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`spotlight-item ${isSelected ? "selected" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => activate(item)}
                >
                  <span className="spotlight-item-icon">{routeIcon(item.route.id)}</span>
                  <span className="spotlight-item-copy">
                    <strong>{item.route.label}</strong>
                    <small>{item.route.hint}</small>
                  </span>
                  <span className="spotlight-item-tag">{item.route.group}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="spotlight-footer">
          <span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span>
          <span><kbd>↵</kbd> Open</span>
          <span><kbd>⌘K</kbd> Toggle</span>
        </div>
      </section>
    </div>
  );
}
