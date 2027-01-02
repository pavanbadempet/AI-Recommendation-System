import {
  FALLBACK_POSTER_SVG,
  RECENT_STORAGE_KEY,
  cleanStage,
  compactGenres,
  confidence,
  dedupeMovies,
  directorLabel,
  evidenceChips,
  formatCount,
  formatMatchPercentage,
  handlePosterError,
  loadRecentMovies,
  matchLabel,
  movieReasons,
  movieScore,
  movieYear,
  posterUrl,
  saveRecentMovies,
  selectTitleLabel,
  semanticPercent,
  serviceLabel,
} from "../movieHelpers";
import {
  safeGetLocalStorage,
  safeGetSessionStorage,
  safeRemoveLocalStorage,
  safeSetLocalStorage,
  safeSetSessionStorage,
} from "../storage";
import type { Movie } from "../types";

const baseMovie: Movie = {
  id: 550,
  title: "Fight Club",
  genres: "Drama|Thriller",
  release_date: "1999-10-15",
  vote_average: 8.43,
};

describe("movieHelpers", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resolves posters and applies one-shot SVG fallback on image error", () => {
    expect(posterUrl()).toBe(FALLBACK_POSTER_SVG);
    expect(posterUrl("https://cdn.example.com/poster.jpg")).toBe("https://cdn.example.com/poster.jpg");
    expect(posterUrl("/abc.jpg")).toContain("/abc.jpg");

    const el = document.createElement("img");
    el.src = "https://broken.example.com/x.jpg";
    handlePosterError({ currentTarget: el } as React.SyntheticEvent<HTMLImageElement>);
    expect(el.dataset.hasFallback).toBe("true");
    expect(el.src).toBe(FALLBACK_POSTER_SVG);

    // Second error is a no-op once fallback flag is set
    el.src = "https://custom.example.com/keep.jpg";
    handlePosterError({ currentTarget: el } as React.SyntheticEvent<HTMLImageElement>);
    expect(el.src).toBe("https://custom.example.com/keep.jpg");
  });

  it("formats year, score, count, and genres across string/array/empty shapes", () => {
    expect(movieYear(baseMovie)).toBe("1999");
    expect(movieYear({ ...baseMovie, release_date: undefined })).toBe("TBA");

    expect(movieScore(baseMovie)).toBe("8.4");
    expect(movieScore({ ...baseMovie, vote_average: 0 })).toBe("NR");

    expect(formatCount(12500)).toBe((12500).toLocaleString());
    expect(formatCount(0)).toBe("0");
    expect(formatCount(null)).toBe("0");

    expect(compactGenres(undefined)).toBe("Catalog");
    expect(compactGenres(["Sci-Fi", "Drama", "Action"])).toBe("Sci-Fi / Drama");
    expect(compactGenres(["  ", ""])).toBe("Catalog");
    expect(compactGenres("Crime, Drama, Thriller")).toBe("Crime / Drama");
    expect(compactGenres(" , | ")).toBe("Catalog");
    expect(compactGenres(123 as unknown as string)).toBe("Catalog");
  });

  it("formats select title labels cleanly with and without year or genres", () => {
    expect(selectTitleLabel(baseMovie)).toBe("Fight Club (1999) - Drama, Thriller");
    expect(selectTitleLabel({ ...baseMovie, title: "Fight Club (1999)", genres: "" })).toBe("Fight Club (1999)");
    expect(selectTitleLabel({ ...baseMovie, release_date: undefined, genres: undefined })).toBe("Fight Club");
  });

  it("normalizes match percentages, confidence, retrieval stages, and labels", () => {
    expect(formatMatchPercentage(undefined)).toBe(95);
    expect(formatMatchPercentage(Number.NaN)).toBe(95);
    expect(formatMatchPercentage(0)).toBe(75);
    expect(formatMatchPercentage(0.2)).toBe(65);
    expect(formatMatchPercentage(0.88)).toBe(88);
    expect(formatMatchPercentage(2.5)).toBeGreaterThanOrEqual(72);
    expect(formatMatchPercentage(2.5)).toBeLessThanOrEqual(99);

    expect(confidence({ ...baseMovie, similarity_score: 0.91 })).toBe("91% match");

    expect(matchLabel("llm_rerank")).toBe("AI rerank");
    expect(matchLabel("hybrid_score")).toBe("Hybrid rank");
    expect(matchLabel("dense_vector_faiss")).toBe("Vector recall");
    expect(matchLabel("sparse_tfidf")).toBe("Lexical recall");
    expect(matchLabel(null)).toBe("Content match");

    expect(cleanStage("hybrid_score")).toBe("Hybrid");
    expect(cleanStage("vector_recall")).toBe("Vector");
  });

  it("builds movie reasons, semantic evidence chips, and director labels", () => {
    expect(movieReasons({ ...baseMovie, explanation: ["R1", "R2", "R3"] })).toEqual(["R1", "R2"]);
    expect(movieReasons({ ...baseMovie, explanation_text: "First reason. Second reason. Third reason." })).toEqual([
      "First reason.",
      "Second reason.",
    ]);
    expect(movieReasons(baseMovie)).toEqual(["Shares drama / thriller signals."]);
    expect(movieReasons({ ...baseMovie, genres: "" })).toEqual([]);

    expect(semanticPercent(baseMovie)).toBeNull();
    expect(
      semanticPercent({
        ...baseMovie,
        retrieval_signals: { semantic_twin_details: { score: 0.87 } },
      })
    ).toBe("87% semantic");

    expect(evidenceChips(baseMovie)).toEqual([]);
    expect(
      evidenceChips({
        ...baseMovie,
        semantic_signals: {
          semantic_twin_details: {
            shared_concepts: ["dual_identity"],
            shared_emotional_arcs: ["slow_burn"],
            shared_viewer_jobs: ["midnight_watch", "rebel_catharsis", "overflow"],
          },
        },
      })
    ).toEqual(["dual identity", "slow burn", "midnight watch", "rebel catharsis"]);

    expect(directorLabel({ ...baseMovie, director: "David Fincher" })).toBe("David Fincher");
    expect(directorLabel({ ...baseMovie, explanation: ["Same director (David Fincher)"] })).toBe("David Fincher");
    expect(directorLabel(baseMovie)).toBe("");
  });

  it("dedupes movies by id and title and maps backend service labels", () => {
    const deduped = dedupeMovies([
      baseMovie,
      { ...baseMovie },
      { id: 0, title: "Untitled" },
      { id: 0, title: "untitled" },
    ]);
    expect(deduped).toHaveLength(2);

    expect(serviceLabel(window.location.origin)).toBe("Same-origin API");
    expect(serviceLabel("https://pavanbadempet-movie-rec-api.hf.space")).toBe("HF Space API");
    expect(serviceLabel("https://movie-recs-api-5qvy.onrender.com")).toBe("Render API");
    expect(serviceLabel("http://127.0.0.1:8080")).toBeTruthy();
  });

  it("persists and restores recent movies with safe truncation and corrupt JSON guard", () => {
    const items = Array.from({ length: 8 }, (_, i) => ({ ...baseMovie, id: i + 1, title: `Movie ${i + 1}` }));
    saveRecentMovies(items);
    expect(loadRecentMovies()).toHaveLength(6);

    window.localStorage.setItem(RECENT_STORAGE_KEY, "{not-json");
    expect(loadRecentMovies()).toEqual([]);

    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify({ not: "array" }));
    expect(loadRecentMovies()).toEqual([]);

    // saveRecentMovies swallows serialization errors safely
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(() => saveRecentMovies([circular as unknown as Movie])).not.toThrow();
  });
});

describe("storage helpers", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads, writes, and removes keys using browser storage", () => {
    safeSetLocalStorage("k1", "v1");
    expect(safeGetLocalStorage("k1")).toBe("v1");
    safeRemoveLocalStorage("k1");
    expect(safeGetLocalStorage("k1")).toBeNull();

    safeSetSessionStorage("s1", "sv1");
    expect(safeGetSessionStorage("s1")).toBe("sv1");
  });

  it("falls back to in-memory map when browser storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    safeSetLocalStorage("mem-key", "mem-val");
    expect(safeGetLocalStorage("mem-key")).toBe("mem-val");
    safeRemoveLocalStorage("mem-key");
    expect(safeGetLocalStorage("mem-key")).toBeNull();

    safeSetSessionStorage("mem-sess", "sess-val");
    expect(safeGetSessionStorage("mem-sess")).toBe("sess-val");
  });
});
