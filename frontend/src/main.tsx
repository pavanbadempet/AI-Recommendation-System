import React from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bookmark,
  CheckCircle2,
  Clock3,
  Database,
  Film,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  WandSparkles,
  X,
  User,
  LogOut,
  Network,
} from "lucide-react";
import {
  apiGet,
  artifactHealth,
  aiSearch,
  backendLabel,
  currentBackend,
  getMovie,
  getRecommendations,
  getUserRecommendations,
  loadTitles,
  pingApi,
  platformReadiness,
  platformStatus,
  recordEvent,
  searchMovies,
  getShowcaseMovies,
  semanticBenchmark,
} from "./api";
import type {
  AppPage,
  ArtifactHealth,
  EventPayload,
  Movie,
  MovieTitle,
  PlatformReadiness,
  PlatformStatus,
  SemanticBenchmark,
} from "./types";
import "./styles.css";
import "./apex-product.css";
import "./profile-sota.css";
import { AuthPage } from "./AuthPage";
import { ErrorBoundary } from "./ErrorBoundary";
import {
  safeGetLocalStorage,
  safeSetLocalStorage,
  safeRemoveLocalStorage,
  safeGetSessionStorage,
  safeSetSessionStorage,
} from "./storage";
import { SPOTLIGHT_IDS } from "./cinemaMeta";
import { SpotlightPalette } from "./SpotlightPalette";
import { MovieDialog } from "./components/MovieDialog";
import { HomePage } from "./components/HomePage";
import { prefetchMovie } from "./movieHelpers";
export { MovieDialog, prefetchMovie };
import {
  cleanStage,
  compactGenres,
  confidence,
  dedupeMovies,
  evidenceChips,
  formatCount,
  handlePosterError,
  loadRecentMovies,
  movieReasons,
  movieScore,
  movieYear,
  posterUrl,
  saveRecentMovies,
  selectTitleLabel,
  semanticPercent,
  serviceLabel,
} from "./movieHelpers";
const Dashboard = React.lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const KnowledgeGraphPage = React.lazy(() => import("./pages/KnowledgeGraph").then(m => ({ default: m.KnowledgeGraphPage })));
const EvaluationPage = React.lazy(() => import("./pages/Evaluation").then(m => ({ default: m.EvaluationPage })));
const UserProfilePage = React.lazy(() => import("./pages/UserProfile").then(m => ({ default: m.UserProfilePage })));
const AdminPanel = React.lazy(() => import("./pages/AdminPanel").then(m => ({ default: m.AdminPanel })));
const LandingPage = React.lazy(() => import("./pages/Landing").then(m => ({ default: m.LandingPage })));
const SignupPage = React.lazy(() => import("./pages/Signup").then(m => ({ default: m.SignupPage })));
const PricingPage = React.lazy(() => import("./pages/Pricing").then(m => ({ default: m.PricingPage })));
const GettingStartedPage = React.lazy(() => import("./pages/GettingStarted").then(m => ({ default: m.GettingStartedPage })));
const StatusPage = React.lazy(() => import("./pages/Status").then(m => ({ default: m.StatusPage })));
const VectorSpace = React.lazy(() => import("./VectorSpace").then(m => ({ default: m.VectorSpace })));
const DataEngineeringPage = React.lazy(() => import("./pages/DataEngineering").then(m => ({ default: m.DataEngineeringPage })));

function SuspenseFallback() {
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "200px", width: "100%", height: "100%" }}>
      <Loader2 className="spin" size={28} style={{ color: "var(--accent)" }} />
    </div>
  );
}


const SESSION_STORAGE_KEY = "nova_session_id_v1";
const SHOWCASE_STORAGE_KEY = "nova_cached_showcase_movies_v1";
const LATEST_STORAGE_KEY = "nova_cached_latest_movies_v1";
const TITLE_CATALOG_LIMIT = 5000;

import { KNOWN_TRAILERS } from "./trailers";
export { KNOWN_TRAILERS };

type SearchMode = "title" | "semantic";
type CatalogState = "booting" | "warming" | "ready" | "error";
type ResultsKind = "idle" | "search" | "recommendations";
type SelectionSource = "title_search" | "semantic_search" | "search_result" | "recommendation_card" | "recent_pick";
type FeedbackValue = "positive" | "negative";

export function getPageFromPath(pathname: string): AppPage {
  const clean = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (clean === "/search") return "search";
  if (clean === "/discover") return "search";
  if (clean === "/3d-galaxy" || clean === "/vector-space" || clean === "/galaxy") return "vector-space";
  if (clean === "/data-platform" || clean === "/platform" || clean === "/pipeline") return "data-platform";
  if (clean === "/watchlist" || clean === "/profile") return "profile";
  if (clean === "/dashboard") return "dashboard";
  if (clean === "/knowledge-graph" || clean === "/graph") return "knowledge-graph";
  if (clean === "/evaluation" || clean === "/eval") return "evaluation";
  if (clean === "/admin") return "admin";
  if (clean === "/landing") return "landing";
  if (clean === "/signup") return "signup";
  if (clean === "/pricing") return "pricing";
  if (clean === "/getting-started") return "getting-started";
  if (clean === "/status") return "status";
  return "home";
}

export function pageToPath(targetPage: AppPage, searchMode?: SearchMode): string {
  switch (targetPage) {
    case "home": return "/";
    case "search": return searchMode === "semantic" ? "/discover" : "/search";
    case "vector-space": return "/3d-galaxy";
    case "data-platform": return "/data-platform";
    case "profile": return "/watchlist";
    case "dashboard": return "/dashboard";
    case "knowledge-graph": return "/knowledge-graph";
    case "evaluation": return "/evaluation";
    case "admin": return "/admin";
    case "landing": return "/landing";
    case "signup": return "/signup";
    case "pricing": return "/pricing";
    case "getting-started": return "/getting-started";
    case "status": return "/status";
    default: return "/";
  }
}

const SEED_SHOWCASE_MOVIES: Movie[] = [
  {
    id: 1318447,
    title: "Apex",
    overview: "A grieving woman pushing her limits on a solo adventure in the Australian wild is ensnared in a twisted game with a cunning killer who thinks she's prey.",
    genres: "Action, Thriller",
    vote_average: 6.5,
    vote_count: 522,
    popularity: 571.8,
    release_date: "2026-04-24",
    poster_path: "/eTp7gSPkSF3Aw79mNx1NkBP1PZT.jpg",
    trailer_key: "kgv8jf_8dm0",
    director: "Jeremy Rush",
    runtime: 105,
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    overview: "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.",
    genres: "Science Fiction, Adventure",
    vote_average: 8.3,
    vote_count: 14200,
    popularity: 180.0,
    release_date: "2024-02-27",
    poster_path: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    trailer_key: "Way9Dexny3w",
    director: "Denis Villeneuve",
    runtime: 166,
  },
  {
    id: 157336,
    title: "Interstellar",
    overview: "The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel and conquer the vast distances involved in an interstellar voyage.",
    genres: "Adventure, Drama, Science Fiction",
    vote_average: 8.4,
    vote_count: 32100,
    popularity: 142.1,
    release_date: "2014-11-05",
    poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    trailer_key: "zSWdZVtXT7E",
    director: "Christopher Nolan",
    runtime: 169,
  },
  {
    id: 27205,
    title: "Inception",
    overview: "A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea.",
    genres: "Action, Science Fiction, Adventure",
    vote_average: 8.4,
    vote_count: 34500,
    popularity: 125.4,
    release_date: "2010-07-15",
    poster_path: "/xlaY2zyzMfkhk0HSC5VUwzoZPU1.jpg",
    trailer_key: "YoHD9XEInc0",
    director: "Christopher Nolan",
    runtime: 148,
  },
  {
    id: 155,
    title: "The Dark Knight",
    overview: "Batman raises the stakes in his war on crime with the help of Lt. Jim Gordon and District Attorney Harvey Dent against the Joker.",
    genres: "Drama, Action, Crime, Thriller",
    vote_average: 8.5,
    vote_count: 30500,
    popularity: 118.6,
    release_date: "2008-07-16",
    poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    trailer_key: "EXeTwQWrcwY",
    director: "Christopher Nolan",
    runtime: 152,
  },
  {
    id: 872585,
    title: "Oppenheimer",
    overview: "The story of J. Robert Oppenheimer's role in the development of the atomic bomb during World War II.",
    genres: "Drama, History",
    vote_average: 8.1,
    vote_count: 12500,
    popularity: 160.0,
    release_date: "2023-07-19",
    poster_path: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    trailer_key: "uYPbbksJxIg",
    director: "Christopher Nolan",
    runtime: 180,
  },
  {
    id: 238,
    title: "The Godfather",
    overview: "Spanning the years 1945 to 1955, a chronicle of the fictional Italian-American Corleone crime family.",
    genres: "Drama, Crime",
    vote_average: 8.7,
    vote_count: 18900,
    popularity: 115.0,
    release_date: "1972-03-14",
    poster_path: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg",
    trailer_key: "sY1S34973zA",
    director: "Francis Ford Coppola",
    runtime: 175,
  },
  {
    id: 680,
    title: "Pulp Fiction",
    overview: "A burger-loving hit man, his philosophical partner, a drug-addled gangster's moll and a washed-up boxer converge in four tales of violence.",
    genres: "Thriller, Crime",
    vote_average: 8.5,
    vote_count: 26000,
    popularity: 105.1,
    release_date: "1994-09-10",
    poster_path: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
    trailer_key: "s7EdQ4FqbhY",
    director: "Quentin Tarantino",
    runtime: 154,
  },
  {
    id: 603,
    title: "The Matrix",
    overview: "Set in the 22nd century, The Matrix tells the story of a computer hacker who joins a group of underground insurgents fighting the machines.",
    genres: "Action, Science Fiction",
    vote_average: 8.2,
    vote_count: 24000,
    popularity: 95.0,
    release_date: "1999-03-30",
    poster_path: "/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
    trailer_key: "vKQi3bBA1y8",
    director: "Lana Wachowski, Lilly Wachowski",
    runtime: 136,
  },
  {
    id: 496243,
    title: "Parasite",
    overview: "All unemployed, Ki-taek's family takes peculiar interest in the wealthy and glamorous Parks for their livelihood until they get entangled in an unexpected incident.",
    genres: "Comedy, Thriller, Drama",
    vote_average: 8.5,
    vote_count: 16500,
    popularity: 108.0,
    release_date: "2019-05-30",
    poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    trailer_key: "5xH0RZE7t4E",
    director: "Bong Joon-ho",
    runtime: 132,
  },
  {
    id: 278,
    title: "The Shawshank Redemption",
    overview: "Framed in the 1940s for the double murder of his wife and her lover, upstanding banker Andy Dufresne begins a new life at the Shawshank prison.",
    genres: "Drama, Crime",
    vote_average: 8.7,
    vote_count: 26000,
    popularity: 140.0,
    release_date: "1994-09-23",
    poster_path: "/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg",
    trailer_key: "PLl99DlL6b4",
    director: "Frank Darabont",
    runtime: 142,
  },
  {
    id: 324857,
    title: "Spider-Man: Into the Spider-Verse",
    overview: "Miles Morales is juggling his life between being a high school student and being a spider-man when he crosses paths with five counterparts from other dimensions.",
    genres: "Animation, Action, Adventure, Science Fiction",
    vote_average: 8.4,
    vote_count: 14500,
    popularity: 120.0,
    release_date: "2018-12-06",
    poster_path: "/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg",
    trailer_key: "tg52up16eq0",
    director: "Bob Persichetti, Peter Ramsey",
    runtime: 117,
  },
  {
    id: 129,
    title: "Spirited Away",
    overview: "A young girl, Chihiro, becomes trapped in a strange new world of spirits. When her parents undergo a mysterious transformation, she must call upon the courage she never knew she had.",
    genres: "Animation, Family, Fantasy",
    vote_average: 8.5,
    vote_count: 15000,
    popularity: 92.0,
    release_date: "2001-07-20",
    poster_path: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
    trailer_key: "ByXuk9QqQkk",
    director: "Hayao Miyazaki",
    runtime: 125,
  },
  {
    id: 98,
    title: "Gladiator",
    overview: "In the year 180, the death of emperor Marcus Aurelius throws the Roman Empire into turmoil. Maximus Decimus Meridius is betrayed and becomes a gladiator.",
    genres: "Action, Drama, Adventure",
    vote_average: 8.2,
    vote_count: 16800,
    popularity: 88.0,
    release_date: "2000-05-01",
    poster_path: "/ty8TGRuvJLPUmAR1H1nRIsgwvim.jpg",
    trailer_key: "owK1qxDselE",
    director: "Ridley Scott",
    runtime: 155,
  },
  {
    id: 19995,
    title: "Avatar",
    overview: "In the 22nd century, a paraplegic Marine is dispatched to the moon Pandora on a unique mission, but becomes torn between following orders and protecting an alien civilization.",
    genres: "Action, Adventure, Fantasy, Science Fiction",
    vote_average: 7.6,
    vote_count: 29800,
    popularity: 110.0,
    release_date: "2009-12-15",
    poster_path: "/kyeqWdyUXW608qlYkRqosgbbJyK.jpg",
    trailer_key: "5PSNL1qE6VY",
    director: "James Cameron",
    runtime: 162,
  },
  {
    id: 597,
    title: "Titanic",
    overview: "101-year-old Rose DeWitt Bukater tells the story of her life aboard the Titanic, 84 years later. A young Rose boards the ship with her mother and fiance.",
    genres: "Drama, Romance",
    vote_average: 7.9,
    vote_count: 23700,
    popularity: 102.0,
    release_date: "1997-11-18",
    poster_path: "/9xjZS2rlVxm8SFx8kPC3aIGCOYQ.jpg",
    trailer_key: "2e-eXJ6HgkQ",
    director: "James Cameron",
    runtime: 194,
  },
  {
    id: 550,
    title: "Fight Club",
    overview: "An insomniac office worker looking for a way to change his life crosses paths with a devil-may-care soap maker.",
    genres: "Drama, Thriller",
    vote_average: 8.4,
    vote_count: 27200,
    popularity: 98.4,
    release_date: "1999-10-15",
    poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
    trailer_key: "qtRKdVHc-cE",
    director: "David Fincher",
    runtime: 139,
  },
  {
    id: 244786,
    title: "Whiplash",
    overview: "Under the direction of a ruthless instructor, a talented young drummer begins to pursue perfection at any cost, even his humanity.",
    genres: "Drama, Music",
    vote_average: 8.4,
    vote_count: 13800,
    popularity: 85.0,
    release_date: "2014-10-10",
    poster_path: "/7fn624j5lj3xTme2SgiLCeuedmO.jpg",
    trailer_key: "7d_jQycdQGo",
    director: "Damien Chazelle",
    runtime: 107,
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    overview: "Thirty years after the events of the first film, a new blade runner, LAPD Officer K, unearths a long-buried secret that has the potential to plunge what's left of society into chaos.",
    genres: "Science Fiction, Drama",
    vote_average: 7.9,
    vote_count: 12500,
    popularity: 95.0,
    release_date: "2017-10-04",
    poster_path: "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
    trailer_key: "gCcx85zbxz4",
    director: "Denis Villeneuve",
    runtime: 164,
  },
  {
    id: 769,
    title: "GoodFellas",
    overview: "The true story of Henry Hill, a half-Irish, half-Sicilian Brooklyn kid who is adopted by neighborhood gangsters at an early age and climbs the ranks of a Mafia family.",
    genres: "Drama, Crime",
    vote_average: 8.5,
    vote_count: 11800,
    popularity: 78.0,
    release_date: "1990-09-12",
    poster_path: "/aKuFiU82s5ISJpGZp7YkIr3kCUd.jpg",
    trailer_key: "2ilzidi_J8Q",
    director: "Martin Scorsese",
    runtime: 145,
  },
  {
    id: 807,
    title: "Seven",
    overview: "Two homicide detectives are on a desperate hunt for a serial killer whose crimes are based on the 'seven deadly sins'.",
    genres: "Crime, Mystery, Thriller",
    vote_average: 8.4,
    vote_count: 19400,
    popularity: 84.0,
    release_date: "1995-09-22",
    poster_path: "/69Sns8WoET6CfaYlIkHbla4l7nC.jpg",
    trailer_key: "znmZoVkCjpI",
    director: "David Fincher",
    runtime: 127,
  },
  {
    id: 13,
    title: "Forrest Gump",
    overview: "A man with a low IQ has accomplished great things in his life and been present during significant historic events—in each case, far exceeding what anyone imagined he could do.",
    genres: "Comedy, Drama, Romance",
    vote_average: 8.5,
    vote_count: 25500,
    popularity: 115.0,
    release_date: "1994-07-06",
    poster_path: "/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg",
    trailer_key: "bLvqoHBptjg",
    director: "Robert Zemeckis",
    runtime: 142,
  },
  {
    id: 329,
    title: "Jurassic Park",
    overview: "A wealthy entrepreneur secretly creates a theme park featuring living dinosaurs drawn from prehistoric DNA.",
    genres: "Adventure, Science Fiction",
    vote_average: 7.9,
    vote_count: 15300,
    popularity: 90.0,
    release_date: "1993-06-11",
    poster_path: "/oU7Oq2kFAAlGqbU4VoAE36g4hoI.jpg",
    trailer_key: "lc0UehYemQA",
    director: "Steven Spielberg",
    runtime: 127,
  },
  {
    id: 105,
    title: "Back to the Future",
    overview: "Eighties teenager Marty McFly is accidentally sent back in time to 1955 in a plutonium-powered DeLorean by his eccentric scientist friend Doc Brown.",
    genres: "Adventure, Comedy, Science Fiction",
    vote_average: 8.3,
    vote_count: 18500,
    popularity: 88.0,
    release_date: "1985-07-03",
    poster_path: "/fNOH9f1aA7XRTzl1sAOx9iF553Q.jpg",
    trailer_key: "qvsgGtivCgs",
    director: "Robert Zemeckis",
    runtime: 116,
  },
  {
    id: 354912,
    title: "Coco",
    overview: "Despite his family’s baffling generations-old ban on music, Miguel dreams of becoming an accomplished musician like his idol, Ernesto de la Cruz.",
    genres: "Animation, Family, Music, Adventure",
    vote_average: 8.2,
    vote_count: 17900,
    popularity: 94.0,
    release_date: "2017-10-27",
    poster_path: "/gGEsBPAijhVUFoiNpgZXqRVWJt2.jpg",
    trailer_key: "Rvr68u6k5sI",
    director: "Lee Unkrich",
    runtime: 105,
  },
  {
    id: 348,
    title: "Alien",
    overview: "During its return to the earth, the commercial spaceship Nostromo intercepts a distress signal from a distant planet and discovers a deadly extraterrestrial life form.",
    genres: "Horror, Science Fiction",
    vote_average: 8.1,
    vote_count: 13400,
    popularity: 76.0,
    release_date: "1979-05-25",
    poster_path: "/vfrQk5IPloGg1v9Rzbh2Eg3VGyM.jpg",
    trailer_key: "LjLamj-b0I8",
    director: "Ridley Scott",
    runtime: 117,
  },
  {
    id: 274,
    title: "The Silence of the Lambs",
    overview: "Clarice Starling is a top student at the FBI's training academy. Jack Crawford wants Clarice to interview Dr. Hannibal Lecter, a brilliant psychiatrist who is also a violent psychopath.",
    genres: "Crime, Drama, Thriller",
    vote_average: 8.3,
    vote_count: 14900,
    popularity: 82.0,
    release_date: "1991-02-01",
    poster_path: "/uS9m8OBk1A8eM9I042bx8XXpqAq.jpg",
    trailer_key: "W6Mm8Sbe__o",
    director: "Jonathan Demme",
    runtime: 118,
  },
  {
    id: 299534,
    title: "Avengers: Endgame",
    overview: "After the devastating events of Avengers: Infinity War, the universe is in ruins. With the help of remaining allies, the Avengers assemble once more to reverse Thanos' actions.",
    genres: "Adventure, Science Fiction, Action",
    vote_average: 8.3,
    vote_count: 23800,
    popularity: 155.0,
    release_date: "2019-04-24",
    poster_path: "/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
    trailer_key: "TcMBFSGVi1c",
    director: "Anthony Russo, Joe Russo",
    runtime: 181,
  },
  {
    id: 346698,
    title: "Barbie",
    overview: "Barbie and Ken are having the time of their lives in the colorful and seemingly perfect world of Barbie Land. However, when they get a chance to go to the real world, they soon discover the joys and perils of living among humans.",
    genres: "Comedy, Adventure",
    vote_average: 7.1,
    vote_count: 8400,
    popularity: 135.0,
    release_date: "2023-07-19",
    poster_path: "/iuFNMS8U5cb6xfzi51Dbkovj7vM.jpg",
    trailer_key: "pBk4NYhWNMM",
    director: "Greta Gerwig",
    runtime: 114,
  },
  {
    id: 120,
    title: "The Lord of the Rings: The Fellowship of the Ring",
    overview: "Young hobbit Frodo Baggins, after inheriting a mysterious ring from his uncle Bilbo, must leave his home to destroy it.",
    genres: "Adventure, Fantasy, Action",
    vote_average: 8.4,
    vote_count: 23500,
    popularity: 130.0,
    release_date: "2001-12-18",
    poster_path: "/6oom5QYQ2yQTMJIbnvbkBL9cHo6.jpg",
    trailer_key: "V75dMMW-qqc",
    director: "Peter Jackson",
    runtime: 178,
  },
  {
    id: 122,
    title: "The Lord of the Rings: The Return of the King",
    overview: "As armies mass for a final battle that will decide the fate of the world, one member of the Fellowship of the Ring is revealed as the noble heir to the throne of Men.",
    genres: "Adventure, Fantasy, Action",
    vote_average: 8.5,
    vote_count: 22400,
    popularity: 125.0,
    release_date: "2003-12-01",
    poster_path: "/rCzpDGLbOoPwLjy3OAm5NUPOTrC.jpg",
    trailer_key: "r5X-hFf6Bwo",
    director: "Peter Jackson",
    runtime: 201,
  },
];

function loadCachedShowcaseMovies(): Movie[] {
  try {
    const raw = safeGetLocalStorage(SHOWCASE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Movie[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
      }
    }
  } catch {
    /* ignore */
  }
  return SEED_SHOWCASE_MOVIES;
}

function saveCachedShowcaseMovies(movies: Movie[]) {
  try {
    if (movies.length > 0) {
      safeSetLocalStorage(SHOWCASE_STORAGE_KEY, JSON.stringify(movies.slice(0, 30)));
    }
  } catch {
    /* ignore */
  }
}

function loadCachedLatestMovies(): Movie[] {
  try {
    const raw = safeGetLocalStorage(LATEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Movie[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
      }
    }
  } catch {
    /* ignore */
  }
  return SEED_SHOWCASE_MOVIES.slice().reverse();
}

function saveCachedLatestMovies(movies: Movie[]) {
  try {
    if (movies.length > 0) {
      safeSetLocalStorage(LATEST_STORAGE_KEY, JSON.stringify(movies.slice(0, 30)));
    }
  } catch {
    /* ignore */
  }
}

function createSessionId(): string {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getSessionId(): string {
  try {
    const existing = safeGetSessionStorage(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const next = createSessionId();
    safeSetSessionStorage(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return createSessionId();
  }
}

function StatusBadge({
  state,
  backend,
}: {
  state: CatalogState;
  backend: string;
}) {
  const isBusy = state === "booting" || state === "warming";
  const Icon = state === "ready" ? CheckCircle2 : state === "error" ? AlertTriangle : Loader2;
  return (
    <div className={`status-badge ${state}`} title={backendLabel(backend)}>
      <Icon size={17} className={isBusy ? "spin" : undefined} />
      <span>{state === "ready" ? "Live" : state === "warming" ? "Warming" : state === "error" ? "Retrying" : "Connecting"}</span>
      <strong>{serviceLabel(backend)}</strong>
    </div>
  );
}

function MetricTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="metric-tile">
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function healthLabel(health: ArtifactHealth | null): string {
  if (!health) return "Pending";
  if (health.status === "ready") return "Ready";
  if (health.status === "degraded") return "Degraded";
  if (health.status === "unavailable") return "Unavailable";
  return health.status || "Unknown";
}

function checkValue(value: unknown): string {
  if (value === true) return "OK";
  if (value === false) return "Fail";
  if (value === null || value === undefined) return "N/A";
  return String(value);
}

function percentValue(value?: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return `${Math.round(value * 100)}%`;
}

function decimalValue(value?: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return value.toFixed(3);
}

function shortId(value?: string | null): string {
  if (!value) return "Session";
  return value.length > 12 ? value.slice(0, 12) : value;
}

function qualityLabel(report: SemanticBenchmark | null): string {
  if (!report) return "Pending";
  if (report.status === "unavailable") return "Unavailable";
  const hitRate = report.metrics?.hit_rate_at_k;
  return typeof hitRate === "number" ? `${Math.round(hitRate * 100)}% hit` : report.status;
}

function titleCaseStatus(status?: string | null): string {
  if (!status) return "Pending";
  return status
    .replaceAll("_", " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function readinessLabel(report: PlatformReadiness | null): string {
  if (!report) return "Pending";
  return titleCaseStatus(report.status);
}

function readinessSummaryText(report: PlatformReadiness | null): string {
  if (!report) return "Waiting for strict readiness";
  const summary = report.summary || {};
  const ok = Number(summary.ok_count || 0);
  const total = Number(summary.component_count || report.components?.length || 0);
  const failed = Number(summary.failed_required_count || 0);
  if (report.status === "ready") return `${ok}/${total} checks passing`;
  if (failed > 0) return `${failed} required check${failed === 1 ? "" : "s"} failing`;
  return `${ok}/${total} checks passing`;
}

function ReadinessPanel({
  report,
  loading,
  onRefresh,
}: {
  report: PlatformReadiness | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  const components = report?.components || [];
  const summary = report?.summary || {};
  const visibleComponents = [...components]
    .sort((left, right) => {
      const leftOk = left.status === "ok" ? 1 : 0;
      const rightOk = right.status === "ok" ? 1 : 0;
      if (leftOk !== rightOk) return leftOk - rightOk;
      if (left.required !== right.required) return left.required ? -1 : 1;
      return left.name.localeCompare(right.name);
    })
    .slice(0, 6);

  return (
    <div className={`readiness-panel ${report?.status || "pending"}`}>
      <div className="section-mini-title">
        <span>Platform readiness</span>
        <button className="panel-icon-button" type="button" onClick={onRefresh} title="Refresh readiness">
          <RefreshCw size={14} className={loading ? "spin" : undefined} />
        </button>
      </div>
      <div className="readiness-headline">
        <strong>{readinessLabel(report)}</strong>
        <span>{readinessSummaryText(report)}</span>
      </div>
      <div className="readiness-metrics">
        <div>
          <span>Components</span>
          <strong>
            {Number(summary.ok_count || 0)}/{Number(summary.component_count || components.length || 0)}
          </strong>
        </div>
        <div>
          <span>Required failures</span>
          <strong>{Number(summary.failed_required_count || 0)}</strong>
        </div>
      </div>
      {visibleComponents.length > 0 && (
        <div className="component-list">
          {visibleComponents.map((component) => (
            <div className={`component-row ${component.status}`} key={component.name}>
              <span>{component.name.replaceAll("_", " ")}</span>
              <strong>{titleCaseStatus(component.status)}</strong>
            </div>
          ))}
        </div>
      )}
      {report?.app?.commit && <div className="quiet-line">Revision {report.app.commit.slice(0, 7)}</div>}
    </div>
  );
}

function DiagnosticsPanel({ health }: { health: ArtifactHealth | null }) {
  const checks = health?.checks || {};
  const rows = [
    ["Catalog", checks.metadata_ready],
    ["Vectors", checks.vector_files_ready],
    ["ID map", checks.catalog_vector_aligned],
    ["Semantic twins", checks.semantic_catalog_aligned],
    ["Summary", checks.semantic_summary_aligned],
  ];
  return (
    <div className={`diagnostics-panel ${health?.status || "pending"}`}>
      <div className="section-mini-title">
        <span>Artifact health</span>
        <small>{healthLabel(health)}</small>
      </div>
      <div className="diagnostic-rows">
        {rows.map(([label, value]) => (
          <div className="diagnostic-row" key={String(label)}>
            <span>{label}</span>
            <strong>{checkValue(value)}</strong>
          </div>
        ))}
      </div>
      {health?.run_date && <div className="quiet-line">Snapshot {health.run_date}</div>}
    </div>
  );
}

function QualityPanel({ report }: { report: SemanticBenchmark | null }) {
  const metrics = report?.metrics || {};
  const rows = [
    ["Hit rate", percentValue(metrics.hit_rate_at_k)],
    ["MRR", decimalValue(metrics.mrr_at_k)],
    ["NDCG", decimalValue(metrics.ndcg_at_k)],
    ["Bad matches", percentValue(metrics.bad_match_rate_at_k)],
    ["Explanations", percentValue(metrics.explanation_coverage)],
  ];
  return (
    <div className={`quality-panel ${report?.status || "pending"}`}>
      <div className="section-mini-title">
        <span>Serving quality</span>
        <small>{report?.status || "Pending"}</small>
      </div>
      <div className="diagnostic-rows">
        {rows.map(([label, value]) => (
          <div className="diagnostic-row" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {report?.evaluated_case_count ? <div className="quiet-line">{report.evaluated_case_count} benchmark cases</div> : null}
    </div>
  );
}


const MoviePoster = React.memo(function MoviePoster({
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

const RecommendationCard = React.memo(function RecommendationCard({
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
        {reasons.length > 0 && <p>{reasons[0]}</p>}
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

function ResultContextBar({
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

const MovieSpotlight = React.memo(function MovieSpotlight({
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


// ─── Auth Modal (shared, focus-trapped) ──────────────────────────────────────

function AuthModal({
  onLogin,
  onClose,
}: {
  onLogin: (tok: string, user: string) => void;
  onClose: () => void;
}) {
  const overlayRef = React.useRef<HTMLDivElement>(null);

  // Move focus into the modal on mount; restore on unmount
  React.useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const firstFocusable = overlayRef.current?.querySelector<HTMLElement>(
      'button, input, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();
    return () => { previousFocus?.focus(); };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key !== "Tab") return;
    const modal = overlayRef.current;
    if (!modal) return;
    const focusable = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={overlayRef}
      className="auth-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to your account"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <AuthPage onLogin={(tok, user) => { onLogin(tok, user); }} onClose={onClose} />
    </div>
  );
}

function App() {
  const [token, setToken] = React.useState<string | null>(() => safeGetLocalStorage("nova_jwt_token"));
  const [username, setUsername] = React.useState<string | null>(() => safeGetLocalStorage("nova_username"));
  const [page, setPage] = React.useState<AppPage>(() => typeof window !== "undefined" ? getPageFromPath(window.location.pathname) : "home");
  const [showAuthModal, setShowAuthModal] = React.useState(false);
  const [showPalette, setShowPalette] = React.useState(false);
  const [titles, setTitles] = React.useState<MovieTitle[]>([]);
  const [titleQuery, setTitleQuery] = React.useState("");
  const [mode, setMode] = React.useState<SearchMode>("title");
  const [selectedMovie, setSelectedMovie] = React.useState<Movie | null>(null);
  const [results, setResults] = React.useState<Movie[]>([]);
  const [resultsKind, setResultsKind] = React.useState<ResultsKind>("idle");
  const [catalogState, setCatalogState] = React.useState<CatalogState>("booting");
  const [backend, setBackend] = React.useState(currentBackend());
  const [notice, setNotice] = React.useState("Connecting to recommendation API");
  const [retryCount, setRetryCount] = React.useState(0);
  const [isSearching, setIsSearching] = React.useState(false);
  const [isSelecting, setIsSelecting] = React.useState(false);
  const [loadingRecs, setLoadingRecs] = React.useState(false);
  const [_lastUpdated, setLastUpdated] = React.useState("");
  const [platform, setPlatform] = React.useState<PlatformStatus | null>(null);
  const [readinessReport, setReadinessReport] = React.useState<PlatformReadiness | null>(null);
  const [artifactReport, setArtifactReport] = React.useState<ArtifactHealth | null>(null);
  const [qualityReport, setQualityReport] = React.useState<SemanticBenchmark | null>(null);
  const [signalsLoading, setSignalsLoading] = React.useState(false);
  const [recentMovies, setRecentMovies] = React.useState<Movie[]>(() => loadRecentMovies());
  const [feedbackByMovieId, setFeedbackByMovieId] = React.useState<Record<number, FeedbackValue>>({});
  const [feedbackNotice, setFeedbackNotice] = React.useState("");
  const [lastRecommendationRequestId, setLastRecommendationRequestId] = React.useState<string | null>(null);
  const [recommendationSource, setRecommendationSource] = React.useState<Movie | null>(null);
  const [dialogMovie, setDialogMovie] = React.useState<Movie | null>(null);
  const [titleSelectOpen, setTitleSelectOpen] = React.useState(false);
  const [homeMovies, setHomeMovies] = React.useState<Movie[]>(() => loadCachedShowcaseMovies());
  const [homeHeroIndex, setHomeHeroIndex] = React.useState(() => {
    const cached = loadCachedShowcaseMovies();
    for (const id of SPOTLIGHT_IDS) {
      const idx = cached.findIndex((m) => m.id === id);
      if (idx >= 0) return idx;
    }
    const idx = cached.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
    return idx >= 0 ? idx : 0;
  });

  React.useEffect(() => {
    function handleSpotlightShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleSpotlightShortcut);
    return () => window.removeEventListener("keydown", handleSpotlightShortcut);
  }, []);
  const [homeLoading, setHomeLoading] = React.useState(false);
  const [homeError, setHomeError] = React.useState("");
  const [forYouMovies, setForYouMovies] = React.useState<Movie[]>([]);
  const [forYouLoading, setForYouLoading] = React.useState(false);
  const [latestMovies, setLatestMovies] = React.useState<Movie[]>(() => loadCachedLatestMovies());
  const [latestLoading, setLatestLoading] = React.useState(false);
  const [homeMode, setHomeMode] = React.useState<"foryou" | "latest" | "trending">(() => loadRecentMovies().length > 0 ? "foryou" : "trending");
  const [sessionId] = React.useState(() => getSessionId());
  const [isMobileViewport, setIsMobileViewport] = React.useState(() => typeof window !== "undefined" ? window.innerWidth <= 768 : false);
  const [showMoreDrawer, setShowMoreDrawer] = React.useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredPrompt, setDeferredPrompt] = React.useState<any>(null);

  React.useEffect(() => {
    function handleInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e);
    }
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
  }, []);

  React.useEffect(() => {
    function handleResize() {
      setIsMobileViewport(window.innerWidth <= 768);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobileMode = isMobileViewport;
  const titleSelectRef = React.useRef<HTMLDivElement>(null);
  const bootstrapped = React.useRef(false);
  const loadedPlatform = React.useRef(false);
  const loadedHomeShowcase = React.useRef(false);
  const _loadedForYou = React.useRef(false);
  const userStarted = React.useRef(false);
  const activeQuery = titleQuery;
  const hasTitleQuery = titleQuery.trim().length > 0;
  const selectedTitleLabel = selectedMovie ? selectTitleLabel(selectedMovie) : "";
  const isSelectedTitleQuery = Boolean(selectedMovie && titleQuery === selectedTitleLabel);
  const isEditingTitle = Boolean(selectedMovie && hasTitleQuery && !isSelectedTitleQuery);
  const showTitleSuggestions = titleSelectOpen && hasTitleQuery && !isSelectedTitleQuery;
  const showNotice = catalogState !== "ready";

  const filteredTitles = React.useMemo(() => {
    const normalized = titleQuery.trim().toLowerCase();
    if (!normalized) return titles.slice(0, 34);
    const scoreTitle = (title: string) => {
      const value = title.toLowerCase();
      const cleanValue = value.replace(/^the\s+/, "");
      const index = Math.min(
        value.includes(normalized) ? value.indexOf(normalized) : Number.POSITIVE_INFINITY,
        cleanValue.includes(normalized) ? cleanValue.indexOf(normalized) : Number.POSITIVE_INFINITY,
      );
      const prefix = value.startsWith(normalized) || cleanValue.startsWith(normalized) ? 0 : 1;
      const exact = value === normalized || cleanValue === normalized ? 0 : 1;
      return { exact, prefix, index, length: value.length, value };
    };

    return titles
      .filter((item) => item.title.toLowerCase().replace(/^the\s+/, "").includes(normalized) || item.title.toLowerCase().includes(normalized))
      .sort((a, b) => {
        const left = scoreTitle(a.title);
        const right = scoreTitle(b.title);
        return (
          left.exact - right.exact ||
          left.prefix - right.prefix ||
          left.index - right.index ||
          left.length - right.length ||
          left.value.localeCompare(right.value)
        );
      })
      .slice(0, 34);
  }, [titles, titleQuery]);

  const resultHeading =
    resultsKind === "recommendations"
      ? `Recommendations similar to ${(recommendationSource || selectedMovie)?.title || "this title"}`
      : "Search matches";

  const prefetchSetRef = React.useRef<Set<number>>(new Set());
  const _prefetchMovieIntent = React.useCallback((movieId?: number) => {
    if (!movieId || prefetchSetRef.current.has(movieId)) return;
    prefetchSetRef.current.add(movieId);
    void getRecommendations(movieId, 8, 5000).catch(() => {});
  }, []);

  function rememberMovie(movie: Movie) {
    const next = dedupeMovies([movie, ...recentMovies]).slice(0, 6);
    setRecentMovies(next);
    saveRecentMovies(next);
  }

  const handleTrailerResolvedInApp = React.useCallback((movieId: number, trailerKey: string) => {
    setHomeMovies((prev) => {
      const idx = prev.findIndex((m) => m.id === movieId);
      if (idx >= 0 && !prev[idx].trailer_key) {
        const next = [...prev];
        next[idx] = { ...next[idx], trailer_key: trailerKey };
        saveCachedShowcaseMovies(next);
        return next;
      }
      return prev;
    });
  }, []);

  function emitBehaviorEvent(payload: EventPayload) {
    const eventPayload: EventPayload = {
      ...payload,
      session_id: payload.session_id || sessionId,
      user_id: payload.user_id || username || undefined,
      metadata: {
        client: "react",
        surface: "web",
        auth_state: username ? "authenticated" : "anonymous",
        username: username || undefined,
        ...(payload.metadata || {}),
      },
    };
    if (eventPayload.movie_id !== null && eventPayload.movie_id !== undefined && !eventPayload.content_id) {
      eventPayload.content_id = String(eventPayload.movie_id);
    }

    void recordEvent(eventPayload).catch((error) => {
      console.warn("Behavior event was not recorded", error);
    });
  }

  async function loadHomeShowcase() {
    setHomeLoading(true);
    setHomeError("");

    // Phase 1: Instant showcase from in-memory catalog (no TMDB, no ML — sub-200ms)
    try {
      const showcaseResponse = await getShowcaseMovies(30);
      if (showcaseResponse.data && showcaseResponse.data.length > 0) {
        const movies = dedupeMovies(showcaseResponse.data).slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setBackend(showcaseResponse.baseUrl);
        setHomeMovies(movies);
        saveCachedShowcaseMovies(movies);
        const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
        setCatalogState("ready");
        setHomeLoading(false);

        // Phase 2: Lazy-warmup ML recommendations in background for For You rail
        const seeds = [155, 27205, 157336, 680, 238];
        const seedId = seeds[Math.floor(Math.random() * seeds.length)];
        getRecommendations(seedId, 10, 8000)
          .then((recResponse) => {
            const recMovies = dedupeMovies(recResponse.data.recommendations || []).slice(0, 10).map((m) => ({
              ...m,
              trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
            }));
            if (recMovies.length > 0) {
              setForYouMovies(recMovies);
            }
          })
          .catch(() => { /* Showcase already visible, ML upgrade is optional */ });
        return;
      }
    } catch (e) {
      console.warn("[SHOWCASE] Fast showcase unavailable, falling back:", e);
    }

    // Phase 1b fallback: search query (still fast, just reads DB)
    try {
      const searchResponse = await searchMovies("Batman");
      if (searchResponse.data && searchResponse.data.length > 0) {
        const movies = dedupeMovies(searchResponse.data).slice(0, 30).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setBackend(searchResponse.baseUrl);
        setHomeMovies(movies);
        saveCachedShowcaseMovies(movies);
        const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
        setCatalogState("ready");
      } else if (homeMovies.length === 0) {
        setHomeError("No movies found in catalog.");
      }
    } catch (error) {
      if (homeMovies.length === 0) {
        setHomeError(error instanceof Error ? error.message : "Movies unavailable during warmup.");
      }
    } finally {
      setHomeLoading(false);
    }
  }

  async function loadForYouShowcase(userId?: string) {
    setForYouLoading(true);
    try {
      if (userId && userId !== "Guest") {
        try {
          const response = await getUserRecommendations(userId, 8);
          const movies = dedupeMovies(response.data || []).slice(0, 8).map((m) => ({
            ...m,
            trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
          }));
          if (movies.length > 0) {
            setForYouMovies(movies);
            setBackend(response.baseUrl);
            const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
            setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
            return;
          }
        } catch {
          // If user recs fails (e.g. 401 unauthenticated), proceed to recent movies fallback
        }
      }
      const recent = loadRecentMovies();
      if (recent.length > 0 && recent[0].id) {
        const response = await getRecommendations(recent[0].id, 8, 4000);
        const movies = dedupeMovies(response.data.recommendations || []).slice(0, 8).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        if (movies.length > 0) {
          setForYouMovies(movies);
          const playableIdx = movies.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
          setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
          return;
        }
      }
      // If neither personalized source was available, fall back to trending
      setHomeMode("trending");
    } catch {
      // Fall back to trending silently
      setHomeMode("trending");
    } finally {
      setForYouLoading(false);
    }
  }

  async function loadLatestShowcase() {
    setLatestLoading(true);
    try {
      // Fetch real latest/trending movies from TMDB via backend
      const response = await apiGet<Movie[]>("/movies/latest", { limit: 8 }, 6000);
      const movies = response.data || [];
      if (movies.length > 0) {
        const deduped = dedupeMovies(movies).slice(0, 8).map((m) => ({
          ...m,
          trailer_key: m.trailer_key || KNOWN_TRAILERS[m.id] || null,
        }));
        setLatestMovies(deduped);
        saveCachedLatestMovies(deduped);
        const playableIdx = deduped.findIndex((m) => Boolean(m.trailer_key || KNOWN_TRAILERS[m.id]));
        setHomeHeroIndex(playableIdx >= 0 ? playableIdx : 0);
      }
      setCatalogState("ready");
    } catch { /* silent fallback */ }
    finally { setLatestLoading(false); }
  }

  function selectMovie(movie: Movie, source: SelectionSource, track = true) {
    setSelectedMovie(movie);
    rememberMovie(movie);
    if (!track) return;
    emitBehaviorEvent({
      event_type: "view",
      movie_id: movie.id,
      metadata: {
        source,
        title: movie.title,
        results_kind: resultsKind,
      },
    });
  }

  function selectResultMovie(movie: Movie) {
    if (resultsKind === "recommendations") {
      const sourceMovie = recommendationSource || selectedMovie;
      emitBehaviorEvent({
        event_type: "click",
        movie_id: movie.id,
        source_content_id: sourceMovie ? String(sourceMovie.id) : undefined,
        request_id: lastRecommendationRequestId,
        metadata: {
          title: movie.title,
          source_title: sourceMovie?.title,
          retrieval_stage: movie.retrieval_stage,
          similarity_score: movie.similarity_score,
        },
      });
      rememberMovie(movie);
      setDialogMovie(movie);
      return;
    }
    setDialogMovie(movie);
    selectMovie(movie, "search_result");
  }

  function recordFeedback(movie: Movie, value: FeedbackValue) {
    const rating = value === "positive" ? 5 : 1;
    const sourceMovie = resultsKind === "recommendations" ? recommendationSource || selectedMovie : selectedMovie;
    setFeedbackByMovieId((current) => ({ ...current, [movie.id]: value }));
    setFeedbackNotice(value === "positive" ? "Preference saved" : "Negative signal saved");
    emitBehaviorEvent({
      event_type: "rating",
      movie_id: movie.id,
      source_content_id: sourceMovie && sourceMovie.id !== movie.id ? String(sourceMovie.id) : undefined,
      rating,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        source_title: sourceMovie?.title,
        sentiment: value,
        results_kind: resultsKind,
        retrieval_stage: movie.retrieval_stage,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  function recordRating(movie: Movie, stars: number) {
    const sourceMovie = resultsKind === "recommendations" ? recommendationSource || selectedMovie : selectedMovie;
    emitBehaviorEvent({
      event_type: "rating",
      movie_id: movie.id,
      source_content_id: sourceMovie && sourceMovie.id !== movie.id ? String(sourceMovie.id) : undefined,
      rating: stars,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        source_title: sourceMovie?.title,
        sentiment: stars >= 4 ? "positive" : stars <= 2 ? "negative" : "neutral",
        stars,
        results_kind: resultsKind,
        retrieval_stage: movie.retrieval_stage,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  function handleWatchlistToggle(movie: Movie, added: boolean) {
    emitBehaviorEvent({
      event_type: added ? "watchlist_add" : "watchlist_remove",
      movie_id: movie.id,
      request_id: lastRecommendationRequestId,
      metadata: {
        title: movie.title,
        action: added ? "watchlist_add" : "watchlist_remove",
        results_kind: resultsKind,
        similarity_score: movie.similarity_score,
      },
    });
    void loadForYouShowcase(username || undefined);
  }

  async function bootstrap(silent = false) {
    setCatalogState(silent ? "warming" : "booting");
    setNotice(silent ? "Checking the service again" : "Connecting to recommendation API");
    try {
      const ping = await pingApi();
      setBackend(ping.baseUrl);
      setNotice("Service online. Loading catalog.");

      const result = await loadTitles(TITLE_CATALOG_LIMIT);
      setTitles(result.data);
      setBackend(result.baseUrl);
      setCatalogState("ready");
      setRetryCount(0);
      setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setNotice(`${result.data.length.toLocaleString()} searchable titles loaded`);
    } catch (error) {
      setCatalogState("warming");
      setRetryCount((count) => count + 1);
      setNotice(error instanceof Error ? `Service warming. ${error.message}` : "Service warming.");
    }
  }

  function loadOperationalSignals() {
    setSignalsLoading(true);

    const settle = <T,>(request: Promise<{ data: T; baseUrl: string }>, onValue: (data: T, baseUrl: string) => void) =>
      request
        .then((response) => {
          setBackend(response.baseUrl);
          onValue(response.data, response.baseUrl);
          return true;
        })
        .catch((error) => {
          console.warn("Operational signal unavailable", error);
          return false;
        });

    const requests = [
      settle(platformStatus(), (data) => setPlatform(data)),
      settle(platformReadiness(true, 10), (data) => setReadinessReport(data)),
      settle(artifactHealth(), (data) => setArtifactReport(data)),
      settle(semanticBenchmark(10), (data) => setQualityReport(data)),
    ];

    void Promise.all(requests).then((results) => {
      setSignalsLoading(false);
      if (results.every((success) => !success)) {
        loadedPlatform.current = false;
      }
    });
  }

  React.useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    void bootstrap();
  }, []);

  React.useEffect(() => {
    if (loadedHomeShowcase.current) return;
    loadedHomeShowcase.current = true;
    void loadHomeShowcase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    void loadForYouShowcase(username || "Guest");
  }, [username]);

  const loadedLatest = React.useRef(false);
  React.useEffect(() => {
    if (loadedLatest.current) return;
    loadedLatest.current = true;
    void loadLatestShowcase();
  }, []);

  React.useEffect(() => {
    if (catalogState !== "warming") return;
    const delay = Math.min(30000, 7000 + retryCount * 4000);
    const retry = window.setTimeout(() => void bootstrap(true), delay);
    return () => window.clearTimeout(retry);
  }, [catalogState, retryCount]);

  React.useEffect(() => {
    if (catalogState === "ready") {
      if (homeMovies.length === 0 && !homeLoading) {
        void loadHomeShowcase();
      }
      if (latestMovies.length === 0 && !latestLoading) {
        void loadLatestShowcase();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogState, homeMovies.length, homeLoading, latestMovies.length, latestLoading]);

  React.useEffect(() => {
    if (catalogState !== "ready" || loadedPlatform.current) return;
    loadedPlatform.current = true;
    const timer = window.setTimeout(() => {
      loadOperationalSignals();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [catalogState]);

  React.useEffect(() => {
    const query = titleQuery.trim();
    if (!query) {
      setResults([]);
      setResultsKind("idle");
      return;
    }
    if (selectedMovie && query === selectTitleLabel(selectedMovie)) {
      return;
    }

    const delay = mode === "semantic" ? 1000 : 300;
    const timer = window.setTimeout(() => {
      void runSearch(mode);
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleQuery, mode]);

  async function chooseTitle(
    item: MovieTitle,
    options: { track?: boolean; autoRecommend?: boolean } = {},
  ) {
    setIsSelecting(true);
    setTitleQuery(item.title);
    setResults([]);
    setResultsKind("idle");
    setLastRecommendationRequestId(null);
    setRecommendationSource(null);
    setFeedbackByMovieId({});
    setFeedbackNotice("");
    setNotice("Opening title");
    try {
      const result = await getMovie(item.id);
      setBackend(result.baseUrl);
      setTitleQuery(selectTitleLabel(result.data));
      setTitleSelectOpen(false);
      selectMovie(result.data, "title_search", options.track ?? true);
      setCatalogState("ready");
      setNotice("Title ready");
      if (options.autoRecommend) {
        void recommend(result.data);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Title unavailable");
    } finally {
      setIsSelecting(false);
    }
  }

  async function runSearch(searchMode: SearchMode = mode, queryOverride?: string) {
    const query = (queryOverride ?? titleQuery).trim();
    if (!query) return;

    if (searchMode === "title" && !queryOverride && isSelectedTitleQuery && selectedMovie) {
      await recommend(selectedMovie);
      return;
    }
    setIsSearching(true);
    setNotice(searchMode === "semantic" ? "Searching by intent" : "Searching catalog");
    setResults([]);
    setResultsKind("search");
    setLastRecommendationRequestId(null);
    setRecommendationSource(null);
    setFeedbackByMovieId({});
    setFeedbackNotice("");
    emitBehaviorEvent({
      event_type: "search",
      query_text: query,
      metadata: {
        mode: searchMode,
      },
    });
    try {
      const response = searchMode === "semantic" ? await aiSearch(query) : await searchMovies(query);
      const movies = dedupeMovies(response.data);
      setBackend(response.baseUrl);
      setResults(movies);
      if (movies[0]) {
        selectMovie(movies[0], searchMode === "semantic" ? "semantic_search" : "title_search");
      } else {
        setSelectedMovie(null);
      }
      setCatalogState("ready");
      setNotice(`${movies.length} matches`);
    } catch (error) {
      setCatalogState("error");
      setNotice(error instanceof Error ? error.message : "Search unavailable");
    } finally {
      setIsSearching(false);
    }
  }

  async function recommend(movie = selectedMovie) {
    if (!movie) return;
    setLoadingRecs(true);
    setNotice("Ranking candidates");
    try {
      const response = await getRecommendations(movie.id, 16);
      const recommendations = dedupeMovies(response.data.recommendations);
      setBackend(response.baseUrl);
      setRecommendationSource(response.data.query_movie);
      selectMovie(response.data.query_movie, "search_result", false);
      setResults(recommendations);
      setResultsKind("recommendations");
      setFeedbackByMovieId({});
      setFeedbackNotice("");
      setLastRecommendationRequestId(response.data.request_id || null);
      setCatalogState("ready");
      setNotice(`${recommendations.length} recommendations ranked`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Recommendations unavailable");
    } finally {
      setLoadingRecs(false);
    }
  }

  const navigateTo = React.useCallback((targetPage: AppPage, options?: { mode?: SearchMode; replace?: boolean }) => {
    setPage(targetPage);
    setDialogMovie(null);
    setTitleSelectOpen(false);
    if (targetPage === "search" && options?.mode) {
      setMode(options.mode);
    }
    const path = pageToPath(targetPage, options?.mode || (targetPage === "search" ? mode : undefined));
    if (typeof window !== "undefined" && window.history) {
      if (options?.replace) {
        window.history.replaceState({ page: targetPage, mode: options?.mode }, "", path);
      } else {
        window.history.pushState({ page: targetPage, mode: options?.mode }, "", path);
      }
    }
  }, [mode]);

  function openHome() {
    navigateTo("home");
  }

  function openSearch(searchMode?: "title" | "semantic") {
    navigateTo("search", { mode: searchMode });
    // Auto-expand semantic section and focus the right input after render
    if (searchMode === "semantic") {
      setTimeout(() => {
        const details = document.querySelector(".semantic-expander") as HTMLDetailsElement | null;
        if (details) details.open = true;
        const input = document.getElementById("semantic-search") as HTMLInputElement | null;
        if (input) input.focus();
      }, 100);
    } else if (searchMode === "title") {
      setTimeout(() => {
        const input = document.getElementById("title-search") as HTMLInputElement | null;
        if (input) input.focus();
      }, 100);
    }
  }

  // Browser back/forward button support
  React.useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      const state = event.state;
      if (state?.page) {
        setPage(state.page);
        if (state.mode) setMode(state.mode);
        setDialogMovie(null);
      } else if (typeof window !== "undefined") {
        const pageFromPath = getPageFromPath(window.location.pathname);
        setPage(pageFromPath);
        setDialogMovie(null);
      }
    }
    window.addEventListener("popstate", handlePopState);
    if (typeof window !== "undefined" && window.history) {
      const initialPath = pageToPath(page, mode);
      window.history.replaceState({ page, mode }, "", initialPath);
    }
    return () => window.removeEventListener("popstate", handlePopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catalogValue = platform?.movie_count || titles.length;
  const rankerValue = platform?.ranker?.available ? "Learned" : "Hybrid";
  const innerPages: AppPage[] = [
    "vector-space",
    "data-platform",
    "dashboard",
    "knowledge-graph",
    "evaluation",
    "profile",
    "admin",
  ];
  const isAppPage = ["home", "search", ...innerPages].includes(page);

  // ── Full-screen marketing pages (no app shell) ───────────────────────────
  if (page === "landing") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <LandingPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "signup") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <SignupPage
          onNavigate={(p) => navigateTo(p as AppPage)}
          onLoginSuccess={(tok, user) => { setToken(tok); setUsername(user); }}
        />
      </React.Suspense>
    );
  }
  if (page === "pricing") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <PricingPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "getting-started") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <GettingStartedPage onNavigate={(p) => navigateTo(p as AppPage)} />
      </React.Suspense>
    );
  }
  if (page === "status") {
    return (
      <React.Suspense fallback={<SuspenseFallback />}>
        <StatusPage />
      </React.Suspense>
    );
  }

  // ── App Shell Pages (Browse, Search, Dashboard, KG, Eval, Profile, Admin) ─
  const isEngineeringShowcase = ["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page);

  if (isAppPage && isMobileMode) {
    const mobileContent = (
      <div className="iphone-screen">
        <div className="mobile-screen-orb" />

        {/* Simplified Sticky Header */}
        <header className="topbar" style={{ position: "sticky", top: 0, width: "100%", zIndex: 100 }}>
          <button className="brand-logo" type="button" onClick={openHome} style={{ fontSize: "1.3rem" }}>NOVA</button>
          <div className="topbar-right" style={{ gap: "12px" }}>
            <StatusBadge state={catalogState} backend={backend} />
            {username ? (
              <div className="user-profile-menu" style={{ padding: "4px 12px" }}>
                <button className="profile-btn" type="button" onClick={() => navigateTo("profile")}>
                  <strong>{username}</strong>
                </button>
              </div>
            ) : (
              <button className="signin-nav-btn" type="button" onClick={() => setShowAuthModal(true)}>
                Sign In
              </button>
            )}
          </div>
        </header>

        {isEngineeringShowcase && (
          <nav className="showcase-subnav-strip" aria-label="Engineering Showcase Sub-navigation">
            <span className="showcase-subnav-label">Engineering Suite</span>
            <button
              className={`showcase-subnav-tab ${page === "data-platform" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("data-platform")}
            >
              <Database size={14} />
              <span>Architecture & Delta Lake</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "dashboard" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("dashboard")}
            >
              <Activity size={14} />
              <span>System Telemetry</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "evaluation" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("evaluation")}
            >
              <BarChart3 size={14} />
              <span>Model Evaluation</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "knowledge-graph" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("knowledge-graph")}
            >
              <Network size={14} />
              <span>Knowledge Graph</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "vector-space" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("vector-space")}
            >
              <Sparkles size={14} />
              <span>3D Galaxy</span>
            </button>
          </nav>
        )}

        {/* Content Area */}
        <div className="mobile-shell-content">
          {page === "home" && (
            <HomePage
              movies={homeMovies}
              heroIndex={homeHeroIndex}
              loading={homeLoading}
              error={homeError}
              onHeroIndex={setHomeHeroIndex}
              onOpenMovie={setDialogMovie}
              recentMovies={recentMovies}
              forYouMovies={forYouMovies}
              forYouLoading={forYouLoading}
              latestMovies={latestMovies}
              latestLoading={latestLoading}
              homeMode={homeMode}
              onToggleMode={setHomeMode}
              onHoverMovie={_prefetchMovieIntent}
              onTrailerResolved={handleTrailerResolvedInApp}
              onToggleWatchlist={handleWatchlistToggle}
            />
          )}

          {page === "search" && (
            <main className="search-page-layout">
              {/* Metrics strip in 2x2 grid */}
              <section className="metrics-strip" aria-label="Platform snapshot" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px", marginBottom: "16px" }}>
                <MetricTile icon={<Database size={14} />} label="Catalog" value={catalogValue ? catalogValue.toLocaleString() : "Loading"} />
                <MetricTile icon={<Server size={14} />} label="Readiness" value={readinessLabel(readinessReport)} />
                <MetricTile icon={<Gauge size={14} />} label="Quality" value={qualityLabel(qualityReport)} />
                <MetricTile icon={<Activity size={14} />} label="Artifacts" value={healthLabel(artifactReport)} />
              </section>

              <section className="workspace" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="control-panel" style={{ padding: "16px", borderRadius: "16px" }}>
                  <div className="title-select" ref={titleSelectRef}>
                    <div className="search-box title-select-box" style={{ padding: "4px 8px" }}>
                      {mode === "semantic" ? <Sparkles size={16} className="mode-icon-semantic" /> : <Search size={16} />}
                      <input
                        id="title-search"
                        value={titleQuery}
                        onChange={(event) => {
                          userStarted.current = true;
                          setMode(mode);
                          setTitleQuery(event.target.value);
                          setTitleSelectOpen(true);
                          if (selectedMovie && event.target.value !== selectedTitleLabel) {
                            setSelectedMovie(null);
                            setResults([]);
                            setResultsKind("idle");
                            setRecommendationSource(null);
                            setDialogMovie(null);
                            setLastRecommendationRequestId(null);
                          }
                        }}
                        onFocus={() => setTitleSelectOpen(true)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setTitleSelectOpen(false);
                            return;
                          }
                          if (event.key === "Enter") {
                            event.preventDefault();
                            setTitleSelectOpen(false);
                            void runSearch(mode);
                          }
                        }}
                        placeholder={mode === "title" ? "Movie title..." : "Plot, mood..."}
                        style={{ fontSize: "0.82rem" }}
                      />
                      <button
                        className={`mode-toggle-btn ${mode === "semantic" ? "semantic-active" : ""}`}
                        type="button"
                        onClick={() => setMode(mode === "title" ? "semantic" : "title")}
                        style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                      >
                        {mode === "semantic" ? <Sparkles size={12} /> : <Search size={12} />}
                      </button>
                    </div>

                    {showTitleSuggestions && mode === "title" && (
                      <div className="title-list" style={{ maxHeight: "200px" }}>
                        {filteredTitles.slice(0, 8).map((item) => (
                          <button
                            type="button"
                            key={`${item.id}-${item.title}`}
                            onClick={() => void chooseTitle(item, { autoRecommend: true })}
                            style={{ fontSize: "0.82rem", padding: "8px 12px" }}
                          >
                            {item.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="result-panel">
                  {selectedMovie && !isEditingTitle ? (
                    <MovieSpotlight
                      movie={selectedMovie}
                      loading={loadingRecs}
                      onRecommend={() => void recommend()}
                      userId={username}
                      sessionId={sessionId}
                    />
                  ) : null}

                  {isSearching || loadingRecs ? (
                    <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
                      <Loader2 className="spin" size={28} style={{ color: "var(--accent)" }} />
                    </div>
                  ) : results.length > 0 ? (
                    <section className="results-section">
                      <div className="section-title" style={{ fontSize: "0.95rem", margin: "12px 0 6px" }}>
                        <h2>{resultsKind === "recommendations" ? "Similar Movies" : "Search Results"}</h2>
                      </div>
                      <div className="poster-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px" }}>
                        {results.map((movie, index) => (
                          <RecommendationCard
                            key={`${movie.id}-${movie.title}`}
                            movie={movie}
                            rank={index + 1}
                            onSelect={selectResultMovie}
                            feedback={feedbackByMovieId[movie.id]}
                            onFeedback={recordFeedback}
                          />
                        ))}
                      </div>
                    </section>
                  ) : (
                    /* Show trending keywords and popular searches on mobile search if empty */
                    !selectedMovie && (
                      <div className="search-suggestions" style={{ marginTop: "16px" }}>
                        <div style={{ marginBottom: "20px" }}>
                          <span style={{ fontSize: "0.72rem", color: "var(--accent)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Intent filter</span>
                          <h3 style={{ fontSize: "0.95rem", color: "#fff", fontWeight: 700, margin: "2px 0 10px", fontFamily: "var(--font-headline)" }}>Trending Searches</h3>
                          <div className="search-tags" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                            {["Batman", "Godfather", "Inception", "Sci-Fi", "Action", "Thriller"].map((tag) => (
                              <button
                                key={tag}
                                className="suggestion-tag-btn"
                                type="button"
                                onClick={() => {
                                  setTitleQuery(tag);
                                  void runSearch("title", tag);
                                }}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>

                        {latestMovies.length > 0 && (
                          <div>
                            <div className="section-title" style={{ fontSize: "0.95rem", margin: "16px 0 10px" }}>
                              <h2>Popular Searches</h2>
                            </div>
                            <div className="poster-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "12px" }}>
                              {latestMovies.slice(0, 4).map((movie) => (
                                <button
                                  type="button"
                                  key={`mobile-popular-${movie.id}`}
                                  className="popular-search-card"
                                  onPointerEnter={() => prefetchMovie(movie.id)}
                                  onClick={() => {
                                    setTitleQuery(selectTitleLabel(movie));
                                    selectMovie(movie, "title_search");
                                    void recommend(movie);
                                  }}
                                  style={{
                                    background: "rgba(255,255,255,0.02)",
                                    border: "1px solid rgba(255,255,255,0.05)",
                                    borderRadius: "16px",
                                    padding: "10px",
                                    cursor: "pointer",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "8px",
                                    textAlign: "left",
                                    transition: "all 0.2s ease"
                                  }}
                                >
                                  <img
                                    src={posterUrl(movie.poster_path)}
                                    alt={movie.title}
                                    loading="lazy"
                                    onError={handlePosterError}
                                    style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover", borderRadius: "10px" }}
                                  />
                                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", overflow: "hidden" }}>
                                    <strong style={{ fontSize: "0.8rem", color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{movie.title}</strong>
                                    <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{movieYear(movie)}</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              </section>
            </main>
          )}

          <React.Suspense fallback={<SuspenseFallback />}>
            {page === "vector-space" && <main className="app-shell inner-shell"><ErrorBoundary><VectorSpace onSelectMovie={(movie) => setDialogMovie(movie)} titles={titles} /></ErrorBoundary></main>}
            {page === "data-platform" && <main className="app-shell inner-shell"><ErrorBoundary><DataEngineeringPage /></ErrorBoundary></main>}
            {page === "dashboard" && <main className="app-shell inner-shell"><ErrorBoundary><Dashboard /></ErrorBoundary></main>}
            {page === "knowledge-graph" && <main className="app-shell inner-shell"><ErrorBoundary><KnowledgeGraphPage titles={titles} /></ErrorBoundary></main>}
            {page === "evaluation" && <main className="app-shell inner-shell"><ErrorBoundary><EvaluationPage /></ErrorBoundary></main>}
            {page === "profile" && (
              <main className="app-shell inner-shell">
                <ErrorBoundary>
                  <UserProfilePage
                    token={token}
                    username={username}
                    onRequestLogin={() => setShowAuthModal(true)}
                    onSelectMovie={(movie) => { setDialogMovie(movie); }}
                    onNavigate={(p) => navigateTo(p as AppPage)}
                  />
                </ErrorBoundary>
              </main>
            )}
            {page === "admin" && <main className="app-shell inner-shell"><ErrorBoundary><AdminPanel token={token} /></ErrorBoundary></main>}
          </React.Suspense>
        </div>

        {/* Bottom Navigation Bar */}
        <nav className="mobile-nav-bar" aria-label="Mobile navigation">
          <button
            className={`mobile-nav-tab ${page === "home" ? "active" : ""}`}
            type="button"
            onClick={() => { openHome(); setShowMoreDrawer(false); }}
          >
            <Film size={20} />
            <span>Discover</span>
          </button>
          <button
            className={`mobile-nav-tab ${page === "search" ? "active" : ""}`}
            type="button"
            onClick={() => { openSearch(); setShowMoreDrawer(false); }}
          >
            <Search size={20} />
            <span>Search</span>
          </button>
          <button
            className={`mobile-nav-tab ${page === "profile" ? "active" : ""}`}
            type="button"
            onClick={() => { navigateTo("profile"); setShowMoreDrawer(false); }}
          >
            <Bookmark size={20} />
            <span>Watchlist</span>
          </button>
          <button
            className={`mobile-nav-tab ${["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page) ? "active" : ""}`}
            type="button"
            onClick={() => { navigateTo("data-platform"); setShowMoreDrawer(false); }}
          >
            <Database size={20} />
            <span>MLOps</span>
          </button>
          <button
            className={`mobile-nav-tab ${showMoreDrawer || page === "admin" ? "active" : ""}`}
            type="button"
            onClick={() => setShowMoreDrawer(true)}
          >
            <User size={20} />
            <span>Account</span>
          </button>
        </nav>

        {/* Slide-up bottom sheet drawer for "More" options */}
        {showMoreDrawer && (
          <div className="mobile-bottom-sheet-overlay" onClick={() => setShowMoreDrawer(false)} role="presentation">
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
            <div className="mobile-bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="More navigation options">
              <div className="sheet-handle" />
              <h3 className="sheet-title">More Options</h3>
              <div className="sheet-links">
                {username && (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { navigateTo("profile"); setShowMoreDrawer(false); }}
                  >
                    <User size={18} />
                    <span>My Profile</span>
                  </button>
                )}
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { navigateTo("dashboard"); setShowMoreDrawer(false); }}
                >
                  <Activity size={18} />
                  <span>System Dashboard</span>
                </button>
                {username === "admin" && (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { navigateTo("admin"); setShowMoreDrawer(false); }}
                  >
                    <Server size={18} />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={() => { navigateTo("status"); setShowMoreDrawer(false); }}
                >
                  <Database size={18} />
                  <span>System Status</span>
                </button>
                <button
                  className="sheet-link-btn"
                  type="button"
                  onClick={async () => {
                    if (deferredPrompt) {
                      deferredPrompt.prompt();
                      const { outcome } = await deferredPrompt.userChoice;
                      if (outcome === "accepted") {
                        setDeferredPrompt(null);
                      }
                    } else {
                      window.alert("To install this app on your phone:\n\n1. Tap the Share button in your mobile browser.\n2. Select 'Add to Home Screen'.\n3. Launch Nova directly from your home screen!");
                    }
                    setShowMoreDrawer(false);
                  }}
                  style={{ background: "rgba(16, 185, 129, 0.08)", borderColor: "rgba(16, 185, 129, 0.2)", color: "#34d399" }}
                >
                  <Sparkles size={18} />
                  <span>Download / Install App</span>
                </button>

                {username ? (
                  <button
                    className="sheet-link-btn logout"
                    type="button"
                    onClick={() => {
                      safeRemoveLocalStorage("nova_jwt_token");
                      safeRemoveLocalStorage("nova_username");
                      setToken(null);
                      setUsername(null);
                      setShowMoreDrawer(false);
                      openHome();
                    }}
                  >
                    <LogOut size={18} />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    className="sheet-link-btn"
                    type="button"
                    onClick={() => { setShowAuthModal(true); setShowMoreDrawer(false); }}
                    style={{ background: "var(--accent)", color: "var(--accent-ink)", fontWeight: 700 }}
                  >
                    <User size={18} />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {dialogMovie && (
          <MovieDialog
            movie={dialogMovie}
            feedback={feedbackByMovieId[dialogMovie.id]}
            onFeedback={recordFeedback}
            onRating={recordRating}
            onWatchlistToggle={handleWatchlistToggle}
            relatedMovies={homeMovies}
            onSelectMovie={setDialogMovie}
            onClose={() => setDialogMovie(null)}
          />
        )}
        {showAuthModal && (
          <AuthModal
            onLogin={(tok, user) => { setToken(tok); setUsername(user); setShowAuthModal(false); }}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </div>
    );

    return mobileContent;
  }

  // ── App Shell Pages (Browse, Search, Dashboard, KG, Eval, Profile, Admin) ─
  if (isAppPage) {
    const isEngineeringShowcase = ["data-platform", "dashboard", "evaluation", "knowledge-graph", "vector-space"].includes(page);
    const cinemaLinks: { id: AppPage; label: string; action: () => void }[] = [
      { id: "home", label: "Discover", action: openHome },
      { id: "search", label: "Search", action: openSearch },
      { id: "profile", label: "Watchlist", action: () => navigateTo("profile") },
    ];

    return (
      <div className="app-container" id="main-content">
        <a href="#main-content" className="skip-link">Skip to main content</a>

        {/* Unified Sticky top navigation header */}
        <header className="topbar">
          <div className="topbar-left">
            <div style={{ display: "flex", alignItems: "center" }}>
              <button className="brand-logo" type="button" onClick={openHome} aria-label="NOVA Home">NOVA</button>
            </div>
            <nav className="topbar-links" aria-label="Main navigation">
              {cinemaLinks.map((link) => (
                <button
                  key={link.id}
                  className={`topbar-link ${page === link.id ? "active" : ""}`}
                  type="button"
                  onClick={link.action}
                >
                  {link.label}
                </button>
              ))}
              <span className="topbar-nav-divider" aria-hidden="true" />
              <button
                className={`topbar-link ${isEngineeringShowcase ? "active" : ""}`}
                type="button"
                onClick={() => navigateTo("data-platform")}
              >
                Lakehouse & MLOps
              </button>
            </nav>
          </div>
          <div className="topbar-right">
            {/* Header Search Box */}
            <div className="topbar-search">
              {mode === "semantic" ? <Sparkles size={14} className="mode-icon-semantic" /> : <Search size={14} />}
              <input
                type="text"
                aria-label="Quick movie search"
                placeholder={mode === "title" ? "Search..." : "Describe mood..."}
                value={titleQuery}
                onChange={(event) => {
                  userStarted.current = true;
                  setMode(mode);
                  setTitleQuery(event.target.value);
                  if (page !== "search") {
                    navigateTo("search");
                  }
                  setTitleSelectOpen(true);
                  if (selectedMovie && event.target.value !== selectedTitleLabel) {
                    setSelectedMovie(null);
                    setResults([]);
                    setResultsKind("idle");
                    setRecommendationSource(null);
                    setDialogMovie(null);
                    setLastRecommendationRequestId(null);
                  }
                }}
                onFocus={() => {
                  if (page !== "search") {
                    navigateTo("search");
                  }
                  setTitleSelectOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setTitleSelectOpen(false);
                    return;
                  }
                  if (event.key === "Enter") {
                    event.preventDefault();
                    setTitleSelectOpen(false);
                    void runSearch(mode);
                  }
                }}
              />
              <button
                className="topbar-kbd-trigger"
                type="button"
                aria-label="Open Spotlight command palette (Ctrl+K)"
                title="Quick jump (⌘K / Ctrl+K)"
                onClick={() => setShowPalette(true)}
              >
                ⌘K
              </button>
              <button
                className={`header-mode-toggle ${mode === "semantic" ? "semantic-active" : ""}`}
                type="button"
                title={mode === "title" ? "Switch to AI/Plot search" : "Switch to Title search"}
                onClick={() => {
                  setMode(mode === "title" ? "semantic" : "title");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: mode === "semantic" ? "var(--cinema-cyan)" : "var(--quiet)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  padding: "4px",
                  borderRadius: "50%",
                  transition: "all 0.2s ease"
                }}
              >
                <Sparkles size={14} />
              </button>
              {titleQuery && (
                <button
                  className="clear-search-btn"
                  type="button"
                  aria-label="Clear search query"
                  onClick={() => {
                    userStarted.current = true;
                    setTitleQuery("");
                    setSelectedMovie(null);
                    setResults([]);
                    setResultsKind("idle");
                    setRecommendationSource(null);
                    setDialogMovie(null);
                    setLastRecommendationRequestId(null);
                    setTitleSelectOpen(true);
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--quiet)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    padding: "2px"
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {username ? (
              <div className="user-profile-menu">
                <button className="profile-btn" type="button" onClick={() => navigateTo("profile")}>
                  <User size={14} aria-hidden="true" /> <span className="profile-greet">Hi, </span><strong>{username}</strong>
                </button>
                <button
                  className="logout-btn"
                  type="button"
                  onClick={() => {
                    safeRemoveLocalStorage("nova_jwt_token");
                    safeRemoveLocalStorage("nova_username");
                    setToken(null);
                    setUsername(null);
                    openHome();
                  }}
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button className="signin-nav-btn" type="button" onClick={() => setShowAuthModal(true)}>
                Sign In
              </button>
            )}
          </div>
        </header>

        {isEngineeringShowcase && (
          <nav className="showcase-subnav-strip" aria-label="Engineering Showcase Sub-navigation">
            <span className="showcase-subnav-label">Engineering Suite</span>
            <button
              className={`showcase-subnav-tab ${page === "data-platform" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("data-platform")}
            >
              <Database size={14} />
              <span>Architecture & Delta Lake</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "dashboard" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("dashboard")}
            >
              <Activity size={14} />
              <span>System Telemetry</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "evaluation" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("evaluation")}
            >
              <BarChart3 size={14} />
              <span>Model Evaluation</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "knowledge-graph" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("knowledge-graph")}
            >
              <Network size={14} />
              <span>Knowledge Graph</span>
            </button>
            <button
              className={`showcase-subnav-tab ${page === "vector-space" ? "active" : ""}`}
              type="button"
              onClick={() => navigateTo("vector-space")}
            >
              <Sparkles size={14} />
              <span>3D Galaxy</span>
            </button>
          </nav>
        )}

        <div className="app-content-area">
          {page === "home" && (
            <HomePage
              movies={homeMovies}
              heroIndex={homeHeroIndex}
              loading={homeLoading}
              error={homeError}
              onHeroIndex={setHomeHeroIndex}
              onOpenMovie={setDialogMovie}
              recentMovies={recentMovies}
              forYouMovies={forYouMovies}
              forYouLoading={forYouLoading}
              latestMovies={latestMovies}
              latestLoading={latestLoading}
              homeMode={homeMode}
              onToggleMode={setHomeMode}
              onNavigate={(p) => navigateTo(p as AppPage)}
              onHoverMovie={_prefetchMovieIntent}
              onTrailerResolved={handleTrailerResolvedInApp}
              onToggleWatchlist={handleWatchlistToggle}
            />
          )}

          {page === "search" && (
            <main className="search-page-layout">
              <section className="metrics-strip" aria-label="Platform snapshot">
                <MetricTile icon={<Database size={18} />} label="Catalog" value={catalogValue ? catalogValue.toLocaleString() : "Loading"} />
                <MetricTile icon={<Server size={18} />} label="Readiness" value={readinessLabel(readinessReport)} />
                <MetricTile icon={<BarChart3 size={18} />} label="Ranking" value={rankerValue} />
                <MetricTile icon={<Gauge size={18} />} label="Quality" value={qualityLabel(qualityReport)} />
                <MetricTile icon={<Activity size={18} />} label="Artifacts" value={healthLabel(artifactReport)} />
              </section>

              <section className="workspace">
                <div className="control-panel">

                  <div className="control-heading">
                    <Search size={44} />
                    <h1>Search & Discover</h1>
                  </div>

                  <div className="search-mode-tabs">
                    <button
                      className={`search-mode-tab ${mode === "title" ? "active" : ""}`}
                      type="button"
                      onClick={() => {
                        setMode("title");
                        userStarted.current = true;
                      }}
                    >
                      <Search size={14} />
                      Title Search
                    </button>
                    <button
                      className={`search-mode-tab ${mode === "semantic" ? "active" : ""}`}
                      type="button"
                      onClick={() => {
                        setMode("semantic");
                        userStarted.current = true;
                      }}
                    >
                      <Sparkles size={14} />
                      AI Semantic Search
                    </button>
                  </div>

                  <div
                    className="title-select"
                    ref={titleSelectRef}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setTitleSelectOpen(false);
                      }
                    }}
                  >
                    <div className="search-box title-select-box" style={{ display: "flex", alignItems: "center", width: "100%", position: "relative" }}>
                      {mode === "semantic" ? <Sparkles size={18} className="mode-icon-semantic" style={{ color: "var(--cinema-cyan)", flexShrink: 0 }} /> : <Search size={18} style={{ color: "var(--quiet)", flexShrink: 0 }} />}
                      <input
                        id="title-search"
                        value={titleQuery}
                        onChange={(event) => {
                          userStarted.current = true;
                          setMode(mode);
                          setTitleQuery(event.target.value);
                          setTitleSelectOpen(true);
                          if (selectedMovie && event.target.value !== selectedTitleLabel) {
                            setSelectedMovie(null);
                            setResults([]);
                          }
                        }}
                        onFocus={() => setTitleSelectOpen(true)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setTitleSelectOpen(false);
                            return;
                          }
                          if (event.key === "Enter") {
                            event.preventDefault();
                            setTitleSelectOpen(false);
                            void runSearch(mode);
                          }
                        }}
                        placeholder={mode === "title" ? "Search by title, e.g. Inception..." : "Describe a plot, mood, or genre..."}
                        style={{ marginLeft: "8px", flex: 1 }}
                      />
                      {hasTitleQuery && (
                        <button
                          className="clear-title"
                          type="button"
                          aria-label="Clear selected title"
                          onClick={() => {
                            userStarted.current = true;
                            setTitleQuery("");
                            setSelectedMovie(null);
                            setResults([]);
                            setResultsKind("idle");
                            setRecommendationSource(null);
                            setDialogMovie(null);
                            setLastRecommendationRequestId(null);
                            setTitleSelectOpen(true);
                          }}
                          style={{ background: "transparent", border: "none", color: "var(--muted)", cursor: "pointer", display: "grid", placeItems: "center", padding: "4px", marginRight: "8px" }}
                        >
                          <X size={16} />
                        </button>
                      )}
                      <button
                        className="search-btn-primary"
                        type="button"
                        onClick={() => runSearch(mode)}
                        aria-label="Search"
                      >
                        {mode === "semantic" ? <Sparkles size={14} /> : <Search size={14} />}
                        <span>Search</span>
                      </button>
                    </div>

                    {showTitleSuggestions && mode === "title" && (
                      <div className="title-list streamlit-title-list">
                        {titles.length === 0 && catalogState !== "ready" && <span className="quiet-line">Loading movie catalog...</span>}
                        {filteredTitles.slice(0, 12).map((item) => (
                          <button
                            type="button"
                            key={`${item.id}-${item.title}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => void chooseTitle(item, { autoRecommend: true })}
                          >
                            {item.title}
                          </button>
                        ))}
                        {titles.length > 0 && filteredTitles.length === 0 && <span className="quiet-line">No title match. Try AI search mode.</span>}
                      </div>
                    )}
                  </div>

                  {showNotice && (
                    <div className={`notice ${catalogState}`}>
                      <span>{notice}</span>
                      <button type="button" onClick={() => void bootstrap(true)}>
                        Retry now
                      </button>
                    </div>
                  )}

                  <details className="ops-details">
                    <summary>
                      <span>Platform signals</span>
                      <small>{readinessLabel(readinessReport)} readiness</small>
                    </summary>
                    <div className="ops-stack">
                      <ReadinessPanel report={readinessReport} loading={signalsLoading} onRefresh={loadOperationalSignals} />
                      <DiagnosticsPanel health={artifactReport} />
                      <QualityPanel report={qualityReport} />
                    </div>
                  </details>
                </div>

                <div className="result-panel">
                  {selectedMovie && !isEditingTitle ? (
                    <MovieSpotlight
                      movie={selectedMovie}
                      loading={loadingRecs}
                      onRecommend={() => void recommend()}
                      userId={username}
                      sessionId={sessionId}
                    />
                  ) : null}

                  {isSearching ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>{mode === "semantic" ? "AI Semantic Search" : "Catalog Search"}</span>
                          <h2>{mode === "semantic" ? "Searching catalog by intent..." : "Searching movie database..."}</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <div key={index} className="recommendation-card skeleton-card" style={{ height: "380px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div className="skeleton" style={{ height: "180px", borderRadius: "12px" }}></div>
                            <div className="skeleton" style={{ height: "24px", width: "80%", borderRadius: "6px" }}></div>
                            <div className="skeleton" style={{ height: "16px", width: "40%", borderRadius: "4px" }}></div>
                            <div className="skeleton" style={{ height: "48px", width: "100%", borderRadius: "8px" }}></div>
                            <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : loadingRecs ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>Ensemble pipeline</span>
                          <h2>Generating recommendations...</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <div key={index} className="recommendation-card skeleton-card" style={{ height: "380px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "16px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div className="skeleton" style={{ height: "180px", borderRadius: "12px" }}></div>
                            <div className="skeleton" style={{ height: "24px", width: "80%", borderRadius: "6px" }}></div>
                            <div className="skeleton" style={{ height: "16px", width: "40%", borderRadius: "4px" }}></div>
                            <div className="skeleton" style={{ height: "48px", width: "100%", borderRadius: "8px" }}></div>
                            <div style={{ display: "flex", gap: "8px", marginTop: "auto" }}>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                              <div className="skeleton" style={{ height: "28px", width: "70px", borderRadius: "20px" }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : results.length > 0 ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>{resultsKind === "recommendations" ? "Ranked set" : "Catalog results"}</span>
                          <h2>{resultHeading}</h2>
                          {feedbackNotice && <small className="feedback-status">{feedbackNotice}</small>}
                        </div>
                        <strong>{results.length} titles</strong>
                      </div>
                      <ResultContextBar
                        kind={resultsKind}
                        backend={backend}
                        sourceMovie={recommendationSource || selectedMovie}
                        requestId={lastRecommendationRequestId}
                        query={activeQuery}
                      />
                      <div className="poster-grid">
                        {results.map((movie, index) => (
                          <RecommendationCard
                            key={`${movie.id}-${movie.title}`}
                            movie={movie}
                            rank={index + 1}
                            onSelect={selectResultMovie}
                            feedback={feedbackByMovieId[movie.id]}
                            onFeedback={recordFeedback}
                          />
                        ))}
                      </div>
                    </section>
                  ) : results.length === 0 && resultsKind === "search" && titleQuery.trim() && !isSearching && !isSelecting ? (
                    <section className="results-section no-results">
                      <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--muted)" }}>
                        <Film size={48} style={{ marginBottom: "16px", opacity: 0.5 }} />
                        <h3>No matches found for &quot;{titleQuery}&quot;</h3>
                        <p style={{ fontSize: "0.9rem" }}>Try checking your spelling or describe a plot using our AI Search mode!</p>
                      </div>
                    </section>
                  ) : resultsKind === "idle" && titleQuery.trim() && !isSearching && !isSelecting ? (
                    <section className="results-section no-results">
                      <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--muted)" }}>
                        <Sparkles size={48} className="mode-icon-semantic" style={{ marginBottom: "16px", opacity: 0.5, color: "var(--accent)" }} />
                        <h3>Press Enter to search by intent</h3>
                        <p style={{ fontSize: "0.9rem" }}>Type your query and press Enter, or wait a moment for AI Search to automatically run.</p>
                      </div>
                    </section>
                  ) : !titleQuery.trim() ? (
                    <section className="results-section">
                      <div className="section-title">
                        <div>
                          <span>Trending</span>
                          <h2>Popular Searches</h2>
                        </div>
                      </div>
                      <div className="poster-grid">
                        {latestMovies.slice(0, 6).map((movie) => (
                          <button
                            type="button"
                            key={`popular-${movie.id}`}
                            className="popular-search-card"
                            onPointerEnter={() => prefetchMovie(movie.id)}
                            onClick={() => {
                              setTitleQuery(selectTitleLabel(movie));
                              selectMovie(movie, "title_search");
                              void recommend(movie);
                            }}
                          >
                            <img
                              src={posterUrl(movie.poster_path)}
                              alt={movie.title}
                              loading="lazy"
                              onError={handlePosterError}
                              style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover", borderRadius: "10px" }}
                            />
                            <strong style={{ fontSize: "0.9rem", color: "#fff", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{movie.title}</strong>
                            <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{movieYear(movie)}</span>
                          </button>
                        ))}
                      </div>

                      {recentMovies.length > 0 && (
                        <div className="recent-picks-section" style={{ marginTop: "24px" }}>
                          <div className="section-title" style={{ marginBottom: "12px" }}>
                            <div>
                              <span>Recent</span>
                              <h2>Recent Picks</h2>
                            </div>
                          </div>
                          <div className="recent-list" style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "8px" }}>
                            {recentMovies.map((movie) => (
                              <button
                                type="button"
                                key={`recent-${movie.id}`}
                                className="recent-pick-pill"
                                onPointerEnter={() => prefetchMovie(movie.id)}
                                onClick={() => {
                                  setTitleQuery(selectTitleLabel(movie));
                                  selectMovie(movie, "recent_pick");
                                  void recommend(movie);
                                }}
                              >
                                <img
                                  src={posterUrl(movie.poster_path)}
                                  alt=""
                                  loading="lazy"
                                  onError={handlePosterError}
                                  style={{ width: "32px", aspectRatio: "2/3", objectFit: "cover", borderRadius: "4px" }}
                                />
                                <span style={{ fontSize: "0.85rem", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{movie.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  ) : null}
                </div>
              </section>
            </main>
          )}

          <React.Suspense fallback={<SuspenseFallback />}>
            {page === "vector-space" && <main className="app-shell inner-shell"><ErrorBoundary><VectorSpace onSelectMovie={(movie) => setDialogMovie(movie)} titles={titles} /></ErrorBoundary></main>}
            {page === "data-platform" && <main className="app-shell inner-shell"><ErrorBoundary><DataEngineeringPage /></ErrorBoundary></main>}
            {page === "dashboard" && <main className="app-shell inner-shell"><ErrorBoundary><Dashboard /></ErrorBoundary></main>}
            {page === "knowledge-graph" && <main className="app-shell inner-shell"><ErrorBoundary><KnowledgeGraphPage titles={titles} /></ErrorBoundary></main>}
            {page === "evaluation" && <main className="app-shell inner-shell"><ErrorBoundary><EvaluationPage /></ErrorBoundary></main>}
            {page === "profile" && (
              <main className="app-shell inner-shell">
                <ErrorBoundary>
                  <UserProfilePage
                    token={token}
                    username={username}
                    onRequestLogin={() => setShowAuthModal(true)}
                    onSelectMovie={(movie) => { setDialogMovie(movie); }}
                    onNavigate={(p) => navigateTo(p as AppPage)}
                  />
                </ErrorBoundary>
              </main>
            )}
            {page === "admin" && <main className="app-shell inner-shell"><ErrorBoundary><AdminPanel token={token} /></ErrorBoundary></main>}
          </React.Suspense>
        </div>

        {dialogMovie && (
          <MovieDialog
            movie={dialogMovie}
            feedback={feedbackByMovieId[dialogMovie.id]}
            onFeedback={recordFeedback}
            onRating={recordRating}
            onWatchlistToggle={handleWatchlistToggle}
            relatedMovies={homeMovies}
            onSelectMovie={setDialogMovie}
            onClose={() => setDialogMovie(null)}
          />
        )}
        <SpotlightPalette
          open={showPalette}
          onClose={() => setShowPalette(false)}
          movies={homeMovies}
          titles={titles}
          onOpenMovie={(movie) => setDialogMovie(movie)}
          onNavigate={(target) => navigateTo(target as AppPage)}
          onSemanticSearch={(q) => {
            userStarted.current = true;
            setMode("semantic");
            setTitleQuery(q);
            navigateTo("search");
            void runSearch("semantic", q);
          }}
          onPickTitle={(item) => {
            userStarted.current = true;
            navigateTo("search");
            void chooseTitle(item, { autoRecommend: true });
          }}
        />
        {showAuthModal && (
          <AuthModal
            onLogin={(tok, user) => { setToken(tok); setUsername(user); setShowAuthModal(false); }}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </div>
    );
  }

  return null;
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    try {
      if (window.self === window.top) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.update().catch(() => {});
          }
        });
        const swUrl = `${import.meta.env.BASE_URL}sw.js`;
        navigator.serviceWorker
          .register(swUrl)
          .catch((err) => console.warn("Service Worker registration skipped:", err));
      }
    } catch {
      // Ignore iframe sandboxed service worker restriction
    }
  });
}
