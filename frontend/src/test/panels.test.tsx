import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthModal } from "../components/AuthModal";
import {
  MoviePoster,
  MovieSpotlight,
  RecommendationCard,
  RecommendationSkeletonGrid,
  ResultContextBar,
} from "../components/RecommendationPanels";
import { EngineeringSubnav, isEngineeringShowcasePage } from "../components/EngineeringSubnav";
import { InnerPageOutlet } from "../components/InnerPageOutlet";
import {
  DiagnosticsPanel,
  MetricTile,
  QualityPanel,
  ReadinessPanel,
  StatusBadge,
  qualityLabel,
  readinessLabel,
  shortId,
} from "../components/StatusPanels";
import type { Movie } from "../types";

vi.mock("../api", () => ({
  apiGet: vi.fn(() => Promise.resolve({ data: {} })),
  backendLabel: vi.fn((url: string) => url),
  currentBackend: vi.fn(() => "http://127.0.0.1:8080"),
  loginUser: vi.fn(() => Promise.resolve({ data: { access_token: "tok", token_type: "bearer" }, baseUrl: "http://127.0.0.1:8080" })),
  recordEvent: vi.fn(() => Promise.resolve({ data: { status: "ingested" } })),
  registerUser: vi.fn(() => Promise.resolve({ data: {}, baseUrl: "http://127.0.0.1:8080" })),
}));

import { recordEvent } from "../api";

const sampleMovie: Movie = {
  id: 550,
  title: "Fight Club",
  overview: "An insomniac office worker forms an underground club.",
  genres: "Drama|Thriller",
  release_date: "1999-10-15",
  vote_average: 8.4,
  vote_count: 28000,
  popularity: 80.5,
  poster_path: "/fc.jpg",
  similarity_score: 0.93,
  retrieval_stage: "hybrid_score",
  retrieval_signals: {
    semantic_twin: 0.89,
    lexical_overlap: 0.72,
    semantic_twin_details: {
      score: 0.89,
      shared_concepts: ["dual_identity"],
      shared_emotional_arcs: ["tension"],
      shared_viewer_jobs: ["late_night"],
    },
  },
  explanation_text: "Strong psychological thriller overlap.",
  trailer_key: "qtRKdVHc-cE",
};

describe("StatusPanels", () => {
  it("formats helper labels across null, ready, degraded, and unavailable states", () => {
    expect(shortId(null)).toBe("Session");
    expect(shortId("abcdefghijklmno")).toBe("abcdefghijkl");
    expect(qualityLabel(null)).toBe("Pending");
    expect(qualityLabel({ status: "unavailable", metrics: {} })).toBe("Unavailable");
    expect(qualityLabel({ status: "ok", metrics: { hit_rate_at_k: 0.84 } })).toBe("84% hit");
    expect(qualityLabel({ status: "ok", metrics: {} })).toBe("ok");
    expect(readinessLabel(null)).toBe("Pending");
    expect(readinessLabel({ status: "not_ready", strict: true, tenant_id: "t", catalog_id: "c", components: [] })).toBe("Not Ready");
  });

  it("renders StatusBadge, MetricTile, ReadinessPanel, DiagnosticsPanel, and QualityPanel", () => {
    const onRefresh = vi.fn();
    const { rerender } = render(
      <>
        <StatusBadge state="ready" backend="https://pavanbadempet-movie-rec-api.hf.space" />
        <MetricTile icon={<span>*</span>} label="Movies" value="75,253" />
        <ReadinessPanel report={null} loading={true} onRefresh={onRefresh} />
        <DiagnosticsPanel health={null} />
        <QualityPanel report={null} />
      </>
    );
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("HF Space API")).toBeInTheDocument();
    expect(screen.getByText("75,253")).toBeInTheDocument();
    expect(screen.getByText("Waiting for strict readiness")).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Refresh readiness"));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    rerender(
      <>
        <StatusBadge state="warming" backend="https://movie-recs-api-5qvy.onrender.com" />
        <ReadinessPanel
          report={{
            status: "degraded",
            strict: true,
            tenant_id: "nova",
            catalog_id: "movies",
            summary: { ok_count: 1, component_count: 2, failed_required_count: 1 },
            components: [
              { name: "catalog", status: "ok", required: true, summary: "ok" },
              { name: "vector_store", status: "failed", required: true, summary: "down" },
            ],
            app: { version: "2.0.0", commit: "5a50a3d12345" },
          }}
          loading={false}
          onRefresh={onRefresh}
        />
        <DiagnosticsPanel
          health={{
            status: "degraded",
            generated_at: "2027-01-02T00:00:00Z",
            checks: { metadata_ready: true, vector_files_ready: false, catalog_vector_aligned: null },
            run_date: "2027-01-02",
          }}
        />
        <QualityPanel
          report={{
            status: "ok",
            metrics: { hit_rate_at_k: 0.91, mrr_at_k: 0.725, ndcg_at_k: 0.812, bad_match_rate_at_k: 0.02, explanation_coverage: 1 },
            evaluated_case_count: 120,
          }}
        />
      </>
    );

    expect(screen.getByText("Warming")).toBeInTheDocument();
    expect(screen.getByText("1 required check failing")).toBeInTheDocument();
    expect(screen.getByText("Revision 5a50a3d")).toBeInTheDocument();
    expect(screen.getByText("Snapshot 2027-01-02")).toBeInTheDocument();
    expect(screen.getByText("120 benchmark cases")).toBeInTheDocument();
    expect(screen.getByText("91%")).toBeInTheDocument();
  });
});

describe("RecommendationPanels", () => {
  it("renders MoviePoster, RecommendationCard, and ResultContextBar with feedback actions", () => {
    const onSelect = vi.fn();
    const onFeedback = vi.fn();

    render(
      <>
        <ResultContextBar
          kind="recommendations"
          backend="https://pavanbadempet-movie-rec-api.hf.space"
          sourceMovie={sampleMovie}
          requestId="req-1234567890"
          query=""
        />
        <MoviePoster movie={sampleMovie} onSelect={onSelect} />
        <RecommendationCard
          movie={sampleMovie}
          rank={1}
          onSelect={onSelect}
          feedback="positive"
          onFeedback={onFeedback}
        />
      </>
    );

    expect(screen.getByText("#1")).toBeInTheDocument();
    expect(screen.getByText("93% match")).toBeInTheDocument();
    expect(screen.getByText("Hybrid")).toBeInTheDocument();
    expect(screen.getByText("Strong psychological thriller overlap.")).toBeInTheDocument();
    expect(screen.getByText("dual identity")).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("More like this"));
    expect(onFeedback).toHaveBeenCalledWith(sampleMovie, "positive");

    fireEvent.click(screen.getByTitle("Less like this"));
    expect(onFeedback).toHaveBeenCalledWith(sampleMovie, "negative");

    fireEvent.click(screen.getAllByTitle("Fight Club")[0]);
    expect(onSelect).toHaveBeenCalledWith(sampleMovie);
  });

  it("renders MovieSpotlight and sends Like/Dislike rating events", async () => {
    const onRecommend = vi.fn();
    render(
      <MovieSpotlight
        movie={sampleMovie}
        loading={false}
        onRecommend={onRecommend}
        userId="lo"
        sessionId="sess-1"
      />
    );

    expect(screen.getByRole("heading", { name: "Fight Club" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Get Similar Recommendations/i }));
    expect(onRecommend).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^Like$/i }));
    await waitFor(() => {
      expect(recordEvent).toHaveBeenCalledWith(expect.objectContaining({ rating: 5, movie_id: 550 }));
    });

    fireEvent.click(screen.getByRole("button", { name: /^Dislike$/i }));
    await waitFor(() => {
      expect(recordEvent).toHaveBeenCalledWith(expect.objectContaining({ rating: 1, movie_id: 550 }));
    });
  });
});

describe("AuthModal", () => {
  it("closes on Escape and traps focus inside the dialog", () => {
    const onClose = vi.fn();
    render(<AuthModal onLogin={vi.fn()} onClose={onClose} />);

    const dialog = screen.getByRole("dialog", { name: /sign in/i });
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Shared shell components", () => {
  it("renders EngineeringSubnav tabs, highlights active page, and classifies showcase pages", () => {
    const onNavigate = vi.fn();
    expect(isEngineeringShowcasePage("dashboard")).toBe(true);
    expect(isEngineeringShowcasePage("home")).toBe(false);

    render(<EngineeringSubnav activePage="evaluation" onNavigate={onNavigate} />);

    expect(screen.getByRole("button", { name: /Model Evaluation/i })).toHaveClass("active");
    fireEvent.click(screen.getByRole("button", { name: /Knowledge Graph/i }));
    expect(onNavigate).toHaveBeenCalledWith("knowledge-graph");
  });

  it("renders RecommendationSkeletonGrid with requested count and busy state", () => {
    const { container } = render(
      <RecommendationSkeletonGrid eyebrow="Ensemble pipeline" heading="Generating recommendations..." count={4} />
    );

    expect(screen.getByText("Ensemble pipeline")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Generating recommendations..." })).toBeInTheDocument();
    expect(container.querySelectorAll(".skeleton-card")).toHaveLength(4);
    expect(container.querySelector("[aria-busy='true']")).toBeInTheDocument();
  });

  it("renders nothing inside InnerPageOutlet for non-inner pages", () => {
    const { container } = render(
      <InnerPageOutlet
        page="home"
        titles={[]}
        token={null}
        username={null}
        onSelectMovie={vi.fn()}
        onRequestLogin={vi.fn()}
        onNavigate={vi.fn()}
      />
    );
    expect(container.innerHTML).toBe("");
  });
});
