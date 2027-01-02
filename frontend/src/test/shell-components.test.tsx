import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DesktopHeader } from "../components/DesktopHeader";
import { MobileShell } from "../components/MobileShell";
import { SearchPage } from "../components/SearchPage";
import {
  getSessionId,
  loadCachedLatestMovies,
  loadCachedShowcaseMovies,
  saveCachedLatestMovies,
  saveCachedShowcaseMovies,
  type BeforeInstallPromptEvent,
} from "../lib/appCache";
import type { Movie, MovieTitle } from "../types";

vi.mock("../components/HomePage", () => ({
  HomePage: ({ onOpenMovie }: { onOpenMovie: (m: Movie) => void }) => (
    <div data-testid="mock-home-page">
      <button type="button" onClick={() => onOpenMovie(SAMPLE_MOVIE)}>
        Open Home Movie
      </button>
    </div>
  ),
}));

vi.mock("../components/InnerPageOutlet", () => ({
  InnerPageOutlet: ({ page }: { page: string }) => (
    <div data-testid="mock-inner-outlet">{page}</div>
  ),
}));

vi.mock("../components/MovieDialog", () => ({
  MovieDialog: ({ movie, onClose }: { movie: Movie; onClose: () => void }) => (
    <div data-testid="mock-movie-dialog">
      <span>{movie.title}</span>
      <button type="button" onClick={onClose}>Close Dialog</button>
    </div>
  ),
}));

vi.mock("../components/AuthModal", () => ({
  AuthModal: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="mock-auth-modal">
      <button type="button" onClick={onClose}>Close Auth</button>
    </div>
  ),
}));

const SAMPLE_MOVIE: Movie = {
  id: 550,
  title: "Fight Club",
  overview: "An insomniac office worker forms an underground club.",
  genres: "Drama|Thriller",
  release_date: "1999-10-15",
  vote_average: 8.4,
  vote_count: 25000,
  popularity: 85,
  poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
};

const SAMPLE_MOVIE_2: Movie = {
  id: 155,
  title: "The Dark Knight",
  genres: "Action|Crime",
  release_date: "2008-07-18",
  vote_average: 8.5,
  poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
};

const SAMPLE_TITLES: MovieTitle[] = [
  { id: 550, title: "Fight Club (1999)" },
  { id: 155, title: "The Dark Knight (2008)" },
];

describe("appCache helpers", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("loads fallback showcase and latest movies when storage is empty or invalid", () => {
    expect(loadCachedShowcaseMovies().length).toBeGreaterThan(0);
    expect(loadCachedLatestMovies().length).toBeGreaterThan(0);

    localStorage.setItem("nova_cached_showcase_movies_v1", "{bad-json");
    expect(loadCachedShowcaseMovies().length).toBeGreaterThan(0);

    localStorage.setItem("nova_cached_latest_movies_v1", "[]");
    expect(loadCachedLatestMovies().length).toBeGreaterThan(0);
  });

  it("saves and reloads showcase and latest movies with known trailers enriched", () => {
    saveCachedShowcaseMovies([]);
    saveCachedLatestMovies([]);
    saveCachedShowcaseMovies([SAMPLE_MOVIE]);
    saveCachedLatestMovies([SAMPLE_MOVIE_2]);

    const showcase = loadCachedShowcaseMovies();
    const latest = loadCachedLatestMovies();
    expect(showcase[0].id).toBe(550);
    expect(latest[0].id).toBe(155);
  });

  it("creates and reuses a session id", () => {
    const first = getSessionId();
    const second = getSessionId();
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });
});

describe("DesktopHeader", () => {
  const baseProps = {
    page: "home" as const,
    mode: "title" as const,
    titleQuery: "",
    username: null,
    onOpenHome: vi.fn(),
    onOpenSearch: vi.fn(),
    onNavigate: vi.fn(),
    onQueryChange: vi.fn(),
    onQueryFocus: vi.fn(),
    onQueryEscape: vi.fn(),
    onSubmitSearch: vi.fn(),
    onClearQuery: vi.fn(),
    onToggleMode: vi.fn(),
    onOpenPalette: vi.fn(),
    onRequestLogin: vi.fn(),
    onLogout: vi.fn(),
  };

  beforeEach(() => vi.clearAllMocks());

  it("handles signed-out navigation, search input, keyboard actions, and mode toggle", () => {
    render(<DesktopHeader {...baseProps} />);

    fireEvent.click(screen.getByRole("button", { name: "NOVA Home" }));
    expect(baseProps.onOpenHome).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(baseProps.onOpenSearch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Watchlist" }));
    expect(baseProps.onNavigate).toHaveBeenCalledWith("profile");

    fireEvent.click(screen.getByRole("button", { name: "Lakehouse & MLOps" }));
    expect(baseProps.onNavigate).toHaveBeenCalledWith("data-platform");

    const input = screen.getByLabelText("Quick movie search");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Inception" } });
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(baseProps.onQueryFocus).toHaveBeenCalled();
    expect(baseProps.onQueryChange).toHaveBeenCalledWith("Inception");
    expect(baseProps.onQueryEscape).toHaveBeenCalled();
    expect(baseProps.onSubmitSearch).toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("Open Spotlight command palette (Ctrl+K)"));
    expect(baseProps.onOpenPalette).toHaveBeenCalled();

    fireEvent.click(screen.getByTitle("Switch to AI/Plot search"));
    expect(baseProps.onToggleMode).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(baseProps.onRequestLogin).toHaveBeenCalled();
  });

  it("handles signed-in profile, logout, semantic mode, and clear query", () => {
    render(
      <DesktopHeader
        {...baseProps}
        page="data-platform"
        mode="semantic"
        titleQuery="heist"
        username="alex"
      />,
    );

    expect(screen.getByPlaceholderText("Describe mood...")).toBeInTheDocument();
    expect(screen.getByTitle("Switch to Title search")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Clear search query"));
    expect(baseProps.onClearQuery).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /alex/i }));
    expect(baseProps.onNavigate).toHaveBeenCalledWith("profile");

    fireEvent.click(screen.getByLabelText("Logout"));
    expect(baseProps.onLogout).toHaveBeenCalled();
  });
});

describe("SearchPage", () => {
  function renderSearch(overrides: Partial<React.ComponentProps<typeof SearchPage>> = {}) {
    const props: React.ComponentProps<typeof SearchPage> = {
      mode: "title",
      titleQuery: "",
      activeQuery: "",
      hasTitleQuery: false,
      isEditingTitle: false,
      showTitleSuggestions: false,
      titleSelectRef: React.createRef<HTMLDivElement>(),
      filteredTitles: SAMPLE_TITLES,
      totalTitles: SAMPLE_TITLES.length,
      catalogState: "ready",
      catalogValue: 75253,
      rankerValue: "Learned",
      readinessReport: null,
      artifactReport: null,
      qualityReport: null,
      signalsLoading: false,
      showNotice: false,
      notice: "Warming",
      backend: "https://pavanbadempet-movie-rec-api.hf.space",
      selectedMovie: null,
      results: [],
      resultsKind: "idle",
      resultHeading: "Search matches",
      recommendationSource: null,
      lastRecommendationRequestId: "req-123",
      feedbackByMovieId: {},
      feedbackNotice: "",
      isSearching: false,
      isSelecting: false,
      loadingRecs: false,
      latestMovies: [SAMPLE_MOVIE, SAMPLE_MOVIE_2],
      recentMovies: [SAMPLE_MOVIE],
      username: "alex",
      sessionId: "sess-1",
      onSelectMode: vi.fn(),
      onTitleQueryChange: vi.fn(),
      onTitleFocus: vi.fn(),
      onTitleBlur: vi.fn(),
      onTitleEscape: vi.fn(),
      onSubmitSearch: vi.fn(),
      onClearTitle: vi.fn(),
      onChooseTitle: vi.fn(),
      onRetryBootstrap: vi.fn(),
      onRefreshSignals: vi.fn(),
      onRecommend: vi.fn(),
      onSelectResultMovie: vi.fn(),
      onRecordFeedback: vi.fn(),
      onPickPopular: vi.fn(),
      onPickRecent: vi.fn(),
      ...overrides,
    };
    return { props, ...render(<SearchPage {...props} />) };
  }

  it("renders popular searches and recent picks when query is empty", () => {
    const { props } = renderSearch();
    expect(screen.getByText("Popular Searches")).toBeInTheDocument();
    expect(screen.getByText("Recent Picks")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /The Dark Knight/i }));
    expect(props.onPickPopular).toHaveBeenCalledWith(SAMPLE_MOVIE_2);

    const recentBtn = screen.getByRole("button", { name: "Fight Club" });
    fireEvent.click(recentBtn);
    expect(props.onPickRecent).toHaveBeenCalledWith(SAMPLE_MOVIE);

    fireEvent.click(screen.getByRole("button", { name: /Title Search/i }));
    fireEvent.click(screen.getByRole("button", { name: /AI Semantic Search/i }));
    expect(props.onSelectMode).toHaveBeenCalledWith("title");
    expect(props.onSelectMode).toHaveBeenCalledWith("semantic");
  });

  it("handles search controls, notice retry, clear button, and keyboard events", () => {
    const { props } = renderSearch({
      titleQuery: "Fight",
      hasTitleQuery: true,
      showTitleSuggestions: true,
      showNotice: true,
      catalogState: "warming",
      catalogValue: 0,
    });

    const input = screen.getByPlaceholderText("Search by title, e.g. Inception...");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Fight Club" } });
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(props.onTitleFocus).toHaveBeenCalled();
    expect(props.onTitleQueryChange).toHaveBeenCalledWith("Fight Club");
    expect(props.onTitleEscape).toHaveBeenCalled();
    expect(props.onSubmitSearch).toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("Clear selected title"));
    expect(props.onClearTitle).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Retry now" }));
    expect(props.onRetryBootstrap).toHaveBeenCalled();
  });

  it("renders skeleton, no-results, semantic idle, and ranked results states", () => {
    const { unmount } = renderSearch({ isSearching: true, mode: "semantic" });
    expect(screen.getByText("Searching catalog by intent...")).toBeInTheDocument();
    unmount();

    const r2 = renderSearch({ isSearching: true, mode: "title" });
    expect(screen.getByText("Searching movie database...")).toBeInTheDocument();
    r2.unmount();

    const r3 = renderSearch({ loadingRecs: true });
    expect(screen.getByText("Generating recommendations...")).toBeInTheDocument();
    r3.unmount();

    const r4 = renderSearch({ titleQuery: "nope", resultsKind: "search" });
    expect(screen.getByText(/No matches found/)).toBeInTheDocument();
    r4.unmount();

    const r5 = renderSearch({ titleQuery: "moody heist", resultsKind: "idle", mode: "semantic" });
    expect(screen.getByText("Press Enter to search by intent")).toBeInTheDocument();
    r5.unmount();

    const { props } = renderSearch({
      titleQuery: "Fight Club",
      selectedMovie: SAMPLE_MOVIE,
      results: [SAMPLE_MOVIE_2],
      resultsKind: "recommendations",
      resultHeading: "Recommendations similar to Fight Club",
      feedbackNotice: "Preference saved",
    });
    expect(screen.getByText("Recommendations similar to Fight Club")).toBeInTheDocument();
    expect(screen.getByText("Preference saved")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Get Similar Recommendations/i }));
    expect(props.onRecommend).toHaveBeenCalled();
  });
});

describe("MobileShell", () => {
  function renderMobile(overrides: Partial<React.ComponentProps<typeof MobileShell>> = {}) {
    const props: React.ComponentProps<typeof MobileShell> = {
      page: "home",
      isEngineeringShowcase: false,
      catalogState: "ready",
      backend: "https://pavanbadempet-movie-rec-api.hf.space",
      username: null,
      token: null,
      titles: SAMPLE_TITLES,
      filteredTitles: SAMPLE_TITLES,
      homeMovies: [SAMPLE_MOVIE],
      homeHeroIndex: 0,
      homeLoading: false,
      homeError: "",
      recentMovies: [SAMPLE_MOVIE],
      forYouMovies: [],
      forYouLoading: false,
      latestMovies: [SAMPLE_MOVIE_2],
      latestLoading: false,
      homeMode: "trending",
      catalogValue: 75253,
      readinessReport: null,
      qualityReport: null,
      artifactReport: null,
      mode: "title",
      titleQuery: "",
      titleSelectRef: React.createRef<HTMLDivElement>(),
      showTitleSuggestions: false,
      selectedMovie: null,
      isEditingTitle: false,
      isSearching: false,
      loadingRecs: false,
      results: [],
      resultsKind: "idle",
      feedbackByMovieId: {},
      sessionId: "sess-1",
      showMoreDrawer: false,
      deferredPrompt: null,
      dialogMovie: null,
      showAuthModal: false,
      onOpenHome: vi.fn(),
      onOpenSearch: vi.fn(),
      onNavigate: vi.fn(),
      onHeroIndex: vi.fn(),
      onToggleMode: vi.fn(),
      onHoverMovie: vi.fn(),
      onTrailerResolved: vi.fn(),
      onWatchlistToggle: vi.fn(),
      onTitleQueryChange: vi.fn(),
      onTitleFocus: vi.fn(),
      onTitleEscape: vi.fn(),
      onSubmitSearch: vi.fn(),
      onToggleSearchMode: vi.fn(),
      onChooseTitle: vi.fn(),
      onRecommend: vi.fn(),
      onSelectResultMovie: vi.fn(),
      onRecordFeedback: vi.fn(),
      onRecordRating: vi.fn(),
      onPickPopular: vi.fn(),
      onSetDialogMovie: vi.fn(),
      onSetShowMoreDrawer: vi.fn(),
      onClearDeferredPrompt: vi.fn(),
      onSetShowAuthModal: vi.fn(),
      onLogin: vi.fn(),
      onLogout: vi.fn(),
      ...overrides,
    };
    return { props, ...render(<MobileShell {...props} />) };
  }

  it("renders home, engineering subnav, bottom nav, and modals", () => {
    const { props } = renderMobile({
      isEngineeringShowcase: true,
      dialogMovie: SAMPLE_MOVIE,
      showAuthModal: true,
    });
    expect(screen.getByTestId("mock-home-page")).toBeInTheDocument();
    expect(screen.getByTestId("mock-movie-dialog")).toBeInTheDocument();
    expect(screen.getByTestId("mock-auth-modal")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(screen.getByRole("button", { name: "Watchlist" }));
    fireEvent.click(screen.getByRole("button", { name: "MLOps" }));
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    expect(props.onOpenHome).toHaveBeenCalled();
    expect(props.onOpenSearch).toHaveBeenCalled();
    expect(props.onNavigate).toHaveBeenCalledWith("profile");
    expect(props.onNavigate).toHaveBeenCalledWith("data-platform");
    expect(props.onSetShowMoreDrawer).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "Close Dialog" }));
    fireEvent.click(screen.getByRole("button", { name: "Close Auth" }));
    expect(props.onSetDialogMovie).toHaveBeenCalledWith(null);
    expect(props.onSetShowAuthModal).toHaveBeenCalledWith(false);
  });

  it("covers mobile search empty, trending tags, loading, and ranked results", () => {
    const { props, unmount } = renderMobile({ page: "search" });
    const input = screen.getByPlaceholderText("Movie title...");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Batman" } });
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(props.onTitleFocus).toHaveBeenCalled();
    expect(props.onTitleQueryChange).toHaveBeenCalledWith("Batman");
    expect(props.onTitleEscape).toHaveBeenCalled();
    expect(props.onSubmitSearch).toHaveBeenCalledWith("title");

    fireEvent.click(screen.getByRole("button", { name: "Batman" }));
    expect(props.onSubmitSearch).toHaveBeenCalledWith("title", "Batman");
    fireEvent.click(screen.getByRole("button", { name: /The Dark Knight/i }));
    expect(props.onPickPopular).toHaveBeenCalledWith(SAMPLE_MOVIE_2);
    unmount();

    const r2 = renderMobile({
      page: "search",
      mode: "semantic",
      isSearching: true,
      selectedMovie: SAMPLE_MOVIE,
    });
    expect(screen.getByPlaceholderText("Plot, mood...")).toBeInTheDocument();
    r2.unmount();

    const r3 = renderMobile({
      page: "search",
      results: [SAMPLE_MOVIE_2],
      resultsKind: "recommendations",
      username: "admin",
      showMoreDrawer: true,
    });
    expect(screen.getByText("Similar Movies")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Admin Panel" }));
    fireEvent.click(screen.getByRole("button", { name: "My Profile" }));
    fireEvent.click(screen.getByRole("button", { name: "System Dashboard" }));
    fireEvent.click(screen.getByRole("button", { name: "System Status" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(r3.props.onNavigate).toHaveBeenCalledWith("admin");
    expect(r3.props.onLogout).toHaveBeenCalled();
  });

  it("handles PWA install prompt and alert fallback inside drawer", async () => {
    const promptFn = vi.fn().mockResolvedValue(undefined);
    const fakePrompt = {
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    } as BeforeInstallPromptEvent;

    const { props, unmount } = renderMobile({ showMoreDrawer: true, deferredPrompt: fakePrompt });
    fireEvent.click(screen.getByRole("button", { name: "Download / Install App" }));
    await Promise.resolve();
    await Promise.resolve();
    expect(promptFn).toHaveBeenCalled();
    expect(props.onClearDeferredPrompt).toHaveBeenCalled();
    unmount();

    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const r2 = renderMobile({ showMoreDrawer: true });
    fireEvent.click(screen.getByRole("button", { name: "Download / Install App" }));
    expect(alertSpy).toHaveBeenCalled();
    const drawer = screen.getByRole("dialog", { name: "More navigation options" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Sign In" }));
    expect(r2.props.onSetShowAuthModal).toHaveBeenCalledWith(true);
    alertSpy.mockRestore();
  });
});
