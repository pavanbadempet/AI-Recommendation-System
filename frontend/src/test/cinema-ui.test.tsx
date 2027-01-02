import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

vi.mock("../api", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  getUserRecommendations: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  API_BASES: ["https://test-api.example.com"],
}));

import { apiGet, apiPost, getUserRecommendations, registerUser } from "../api";
import { DataEngineeringPage } from "../pages/DataEngineering";
import { LandingPage } from "../pages/Landing";
import { UserProfilePage } from "../pages/UserProfile";
import { Dashboard } from "../pages/Dashboard";
import { AdminPanel } from "../pages/AdminPanel";
import { AuthPage } from "../AuthPage";
import { SpotlightPalette } from "../SpotlightPalette";
import {
  KNOWN_BACKDROPS,
  personInitials,
  resolveBackdropUrl,
  resolveCastList,
  resolveFilmAccent,
} from "../cinemaMeta";

describe("Cinema UI integrity & honesty checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("DataEngineeringPage links to the canonical GitHub repository and renders clean multiplication symbol", () => {
    vi.mocked(apiGet).mockResolvedValue({ data: { status: "ok", total_events: 100 }, baseUrl: "https://test-api.example.com" });
    render(<DataEngineeringPage />);

    const repoLink = screen.getByRole("link", { name: /GitHub Repository/i });
    expect(repoLink).toHaveAttribute("href", "https://github.com/pavanbadempet/AI-Recommendation-System");
    expect(repoLink).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.queryByText(/\\times/)).not.toBeInTheDocument();
    expect(screen.getByText(/4\.2×/)).toBeInTheDocument();
  });

  it("DataEngineeringPage does not fabricate WAL success or increment count when ingest fails", async () => {
    vi.mocked(apiGet).mockResolvedValue({ data: { status: "ok", total_events: 100 }, baseUrl: "https://test-api.example.com" });
    vi.mocked(apiPost).mockRejectedValueOnce(new Error("Connection refused"));
    render(<DataEngineeringPage />);

    await waitFor(() => {
      expect(screen.getByText(/100 Events/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Real-Time Streaming/i }));
    fireEvent.click(screen.getByRole("button", { name: /Emit Ingestion Telemetry/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/unreachable|failed/i);
    });
    expect(screen.queryByText(/WAL appended/i)).not.toBeInTheDocument();
    expect(screen.getByText(/100 Total Ingested Events/i)).toBeInTheDocument();
  });

  it("LandingPage uses a valid Se7en poster URL and wires cinema preview actions to navigation", () => {
    const onNavigate = vi.fn();
    render(<LandingPage onNavigate={onNavigate} />);

    const poster = screen.getByAltText("Se7en") as HTMLImageElement;
    expect(poster.getAttribute("src")).toContain("/69Sns8WoET6CfaYlIkHbla4l7nC.jpg");
    expect(poster.getAttribute("src")).not.toContain("rPdtOFS5hgg2JMRIvGJA2IZ49aU");

    fireEvent.click(screen.getByRole("button", { name: /Add to Watchlist/i }));
    expect(onNavigate).toHaveBeenCalledWith("profile");

    fireEvent.click(screen.getByRole("button", { name: /Discover Similar Titles/i }));
    expect(onNavigate).toHaveBeenCalledWith("search");
  });

  it("UserProfilePage fallback poster uses NOVA CINEMA branding", () => {
    window.localStorage.setItem("nova_watchlist_v2", JSON.stringify([
      { id: 999999, title: "Posterless Film", genres: "Drama", vote_average: 7.5 },
    ]));
    vi.mocked(apiGet).mockResolvedValue({ data: { total_ratings: 0, avg_rating: 0, click_count: 0, view_count: 0 }, baseUrl: "https://test-api.example.com" });
    vi.mocked(getUserRecommendations).mockResolvedValue({ data: [], baseUrl: "https://test-api.example.com" });

    render(
      <UserProfilePage
        token="tok"
        username="lo"
        onRequestLogin={vi.fn()}
        onSelectMovie={vi.fn()}
      />
    );

    const img = screen.getByAltText("Poster for Posterless Film");
    const src = img.getAttribute("src") || "";
    expect(src).toContain("NOVA CINEMA");
    expect(src).not.toContain("NULLA");
  });

  it("Dashboard labels simulated client-side terminal logs honestly", () => {
    vi.mocked(apiGet).mockResolvedValue({ data: { status: "online", movie_count: 10 }, baseUrl: "https://test-api.example.com" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <Dashboard />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/SIMULATED PREVIEW/i)).toBeInTheDocument();
  });

  it("DataEngineeringPage labels static KPI cards as Spec when backend telemetry is offline", async () => {
    vi.mocked(apiGet).mockRejectedValueOnce(new Error("Offline"));
    render(<DataEngineeringPage />);

    await waitFor(() => {
      expect(screen.getByText(/Enterprise Lakehouse Architecture/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/^Spec$/i)).toHaveLength(4);
    expect(screen.queryByText(/● Active/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/● Live/i)).not.toBeInTheDocument();
  });

  it("AdminPanel renders an accessible access-gate card when unauthenticated", () => {
    render(<AdminPanel token={null} />);
    expect(screen.getByRole("heading", { name: /Admin Panel/i })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Admin access required/i);
  });

  it("cinemaMeta resolves verified widescreen backdrops and film-specific ambient accents", () => {
    expect(Object.keys(KNOWN_BACKDROPS).length).toBeGreaterThanOrEqual(30);
    expect(resolveBackdropUrl({ id: 693134, poster_path: "/poster.jpg" })).toContain("/w1280/uhUO7vQQKvCTfQWubOt5MAKokbL.jpg");
    expect(resolveBackdropUrl({ id: 9999999, backdrop_path: "/custom-bg.jpg", poster_path: "/poster.jpg" })).toContain("/w1280/custom-bg.jpg");
    expect(resolveFilmAccent(693134)).toBe("212, 132, 62");
    expect(resolveFilmAccent(157336)).toBe("92, 152, 214");
    expect(resolveCastList({ id: 693134 })).toContain("Timothée Chalamet");
    expect(resolveCastList({ id: 693134, cast: "Alice Smith, Bob Jones" })).toEqual(["Alice Smith", "Bob Jones"]);
    expect(personInitials("Denis Villeneuve")).toBe("DV");
  });

  it("SpotlightPalette supports semantic search trigger, movie jump, and Escape close", () => {
    const onClose = vi.fn();
    const onOpenMovie = vi.fn();
    const onNavigate = vi.fn();
    const onSemanticSearch = vi.fn();
    const onPickTitle = vi.fn();

    render(
      <SpotlightPalette
        open
        onClose={onClose}
        movies={[{ id: 693134, title: "Dune: Part Two", release_date: "2024-02-27", vote_average: 8.3, director: "Denis Villeneuve" }]}
        titles={[{ id: 155, title: "The Dark Knight" }]}
        onOpenMovie={onOpenMovie}
        onNavigate={onNavigate}
        onSemanticSearch={onSemanticSearch}
        onPickTitle={onPickTitle}
      />
    );

    const input = screen.getByLabelText("Spotlight search");
    fireEvent.change(input, { target: { value: "desert" } });
    fireEvent.click(screen.getByText(/AI Semantic Search: “desert”/i));
    expect(onSemanticSearch).toHaveBeenCalledWith("desert");
    expect(onClose).toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "dune" } });
    fireEvent.click(screen.getByText("Dune: Part Two"));
    expect(onOpenMovie).toHaveBeenCalledWith(expect.objectContaining({ id: 693134 }));

    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("AuthPage provides accessible input labels, autocomplete attributes, and status role on registration", async () => {
    vi.mocked(registerUser).mockResolvedValueOnce({ data: { username: "lo" }, baseUrl: "https://test-api.example.com" });
    render(<AuthPage onLogin={vi.fn()} />);

    const userInput = screen.getByLabelText("Username");
    const passInput = screen.getByLabelText("Password");
    expect(userInput).toHaveAttribute("autocomplete", "username");
    expect(passInput).toHaveAttribute("autocomplete", "current-password");

    fireEvent.click(screen.getByRole("button", { name: /Sign up/i }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "lo" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Registration successful! Please sign in.");
    });
  });
});
