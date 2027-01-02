import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CinematicRow } from "../components/CinematicRow";
import { HomePage } from "../components/HomePage";
import { TrailerFrame } from "../components/TrailerFrame";
import type { Movie } from "../types";

vi.mock("../api", () => ({
  apiGet: vi.fn(() => Promise.resolve({ data: {} })),
  backendLabel: vi.fn((url: string) => url),
  checkVideoCacheStatus: vi.fn(() => Promise.resolve({ data: { cached: false } })),
  currentBackend: vi.fn(() => "http://127.0.0.1:8080"),
  fetchTmdbTrailer: vi.fn(() => Promise.resolve(null)),
}));

const showcase: Movie[] = [
  {
    id: 693134,
    title: "Dune: Part Two",
    overview: "Paul Atreides unites with Chani and the Fremen.",
    genres: ["Sci-Fi", "Adventure"],
    release_date: "2024-02-27",
    runtime: 166,
    vote_average: 8.3,
    poster_path: "/dune.jpg",
    director: "Denis Villeneuve",
    trailer_key: "Way9Dexny3w",
  },
  {
    id: 155,
    title: "The Dark Knight",
    overview: "Batman faces the Joker in Gotham.",
    genres: ["Action", "Crime"],
    release_date: "2008-07-18",
    runtime: 152,
    vote_average: 8.5,
    poster_path: "/tdk.jpg",
    director: "Christopher Nolan",
  },
  {
    id: 157336,
    title: "Interstellar",
    overview: "A team travels through a wormhole to save humanity.",
    genres: ["Sci-Fi", "Drama"],
    release_date: "2014-11-05",
    runtime: 169,
    vote_average: 8.4,
    poster_path: "/interstellar.jpg",
  },
  {
    id: 999001,
    title: "Indie Unknown",
    overview: "No known backdrop fallback test.",
    genres: ["Drama"],
    release_date: "2025-01-01",
    vote_average: 0,
    poster_path: "/indie.jpg",
  },
];

describe("CinematicRow", () => {
  it("returns null for empty movie lists", () => {
    const { container } = render(
      <CinematicRow title="Empty" movies={[]} onOpenMovie={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders standard, vault, top10, and anamorphic rows with hover and click actions", () => {
    const onOpenMovie = vi.fn();
    const onHoverMovie = vi.fn();

    const { rerender } = render(
      <CinematicRow
        title="Trending Now"
        subtitle="Curated picks"
        movies={showcase}
        onOpenMovie={onOpenMovie}
        onHoverMovie={onHoverMovie}
      />
    );
    expect(screen.getByText("Trending Now")).toBeInTheDocument();
    expect(screen.getByText("Curated picks")).toBeInTheDocument();

    const duneCard = screen.getByRole("button", { name: /Dune: Part Two/i });
    fireEvent.mouseEnter(duneCard);
    fireEvent.focus(duneCard);
    fireEvent.click(duneCard);
    expect(onHoverMovie).toHaveBeenCalledWith(693134);
    expect(onOpenMovie).toHaveBeenCalledWith(showcase[0]);

    // Top 10 numbered rail
    rerender(
      <CinematicRow
        title="Top 10"
        movies={showcase}
        isTop10={true}
        onOpenMovie={onOpenMovie}
        onHoverMovie={onHoverMovie}
      />
    );
    const topCard = screen.getByRole("button", { name: /The Dark Knight/i });
    fireEvent.click(topCard);
    expect(onOpenMovie).toHaveBeenCalledWith(showcase[1]);

    // Vault variant
    rerender(
      <CinematicRow
        title="Vault Classics"
        movies={showcase}
        variant="vault"
        onOpenMovie={onOpenMovie}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Interstellar/i }));
    expect(onOpenMovie).toHaveBeenCalledWith(showcase[2]);

    // Anamorphic variant (covers both known landscape backdrop and blur-inset fallback)
    rerender(
      <CinematicRow
        title="Director's Cut"
        movies={showcase}
        variant="anamorphic"
        onOpenMovie={onOpenMovie}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Indie Unknown/i }));
    expect(onOpenMovie).toHaveBeenCalledWith(showcase[3]);
  });
});

describe("HomePage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders loading and error empty states when movies list is empty", () => {
    const { rerender } = render(
      <HomePage
        movies={[]}
        heroIndex={0}
        loading={true}
        error=""
        onHeroIndex={vi.fn()}
        onOpenMovie={vi.fn()}
        recentMovies={[]}
        forYouMovies={[]}
        forYouLoading={false}
        latestMovies={[]}
        latestLoading={false}
        homeMode="trending"
        onToggleMode={vi.fn()}
      />
    );
    expect(screen.getByText("Loading Showcase")).toBeInTheDocument();

    rerender(
      <HomePage
        movies={[]}
        heroIndex={0}
        loading={false}
        error="Backend warming up"
        onHeroIndex={vi.fn()}
        onOpenMovie={vi.fn()}
        recentMovies={[]}
        forYouMovies={[]}
        forYouLoading={false}
        latestMovies={[]}
        latestLoading={false}
        homeMode="trending"
        onToggleMode={vi.fn()}
      />
    );
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Backend warming up")).toBeInTheDocument();
  });

  it("renders hero spotlight, mood chips, watchlist toggle, and carousel navigation", () => {
    const onHeroIndex = vi.fn();
    const onOpenMovie = vi.fn();
    const onToggleWatchlist = vi.fn();

    render(
      <HomePage
        movies={showcase}
        heroIndex={0}
        loading={false}
        error=""
        onHeroIndex={onHeroIndex}
        onOpenMovie={onOpenMovie}
        recentMovies={[showcase[2]]}
        forYouMovies={[showcase[1]]}
        forYouLoading={false}
        latestMovies={showcase}
        latestLoading={false}
        homeMode="foryou"
        onToggleMode={vi.fn()}
        onToggleWatchlist={onToggleWatchlist}
      />
    );

    expect(screen.getByRole("heading", { name: "Dune: Part Two" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /More Info/i }));
    expect(onOpenMovie).toHaveBeenCalledWith(showcase[0]);

    const watchlistBtn = screen.getByRole("button", { name: /^My List$/i });
    fireEvent.click(watchlistBtn);
    expect(onToggleWatchlist).toHaveBeenCalledWith(showcase[0], true);
    fireEvent.click(screen.getByRole("button", { name: /^In My List$/i }));
    expect(onToggleWatchlist).toHaveBeenCalledWith(showcase[0], false);

    const muteBtn = screen.getByRole("button", { name: /unmute spotlight trailer/i });
    fireEvent.click(muteBtn);
    expect(screen.getByRole("button", { name: /mute spotlight trailer/i })).toBeInTheDocument();

    const nextBtn = screen.getByRole("button", { name: /next featured film/i });
    fireEvent.click(nextBtn);
    expect(onHeroIndex).toHaveBeenCalled();

    const prevBtn = screen.getByRole("button", { name: /previous featured film/i });
    fireEvent.click(prevBtn);
    expect(onHeroIndex).toHaveBeenCalledTimes(2);

    const scifiChip = screen.getByRole("tab", { name: /Sci-Fi/i });
    fireEvent.click(scifiChip);
    expect(scifiChip).toHaveClass("active");
    fireEvent.click(screen.getByRole("button", { name: /Clear filter/i }));
    expect(scifiChip).not.toHaveClass("active");

    // Exercise mood filtering for remaining branches
    fireEvent.click(screen.getByRole("tab", { name: /Action & Thrillers/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Crime & Mystery/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Animation & Family/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Dramas & Epics/i }));
  });
});

describe("TrailerFrame", () => {
  it("invokes onNoTrailer when no trailer key exists", async () => {
    const onNoTrailer = vi.fn();
    render(
      <TrailerFrame
        movie={{ id: 999002, title: "Silent Film", genres: "Drama" }}
        onNoTrailer={onNoTrailer}
      />
    );
    await waitFor(() => {
      expect(onNoTrailer).toHaveBeenCalled();
    });
  });

  it("renders YouTube iframe in interactive mode for known trailer keys", () => {
    const { container } = render(
      <TrailerFrame movie={showcase[0]} interactive={true} />
    );
    const iframe = container.querySelector("iframe");
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute("src")).toContain("Way9Dexny3w");
  });
});
