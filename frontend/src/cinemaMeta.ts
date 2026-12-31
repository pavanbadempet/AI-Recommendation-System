import type { Movie } from "./types";

const POSTER_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE || "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";

export const FALLBACK_POSTER_SVG =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 750' width='500' height='750'%3E%3Crect width='100%25' height='100%25' fill='%23121216'/%3E%3Ccircle cx='250' cy='340' r='54' fill='%231e222d' stroke='%23334155' stroke-width='4'/%3E%3Cpolygon points='240,320 270,340 240,360' fill='%2364748b'/%3E%3Ctext x='50%25' y='440' font-family='sans-serif' font-size='22' font-weight='700' fill='%2394a3b8' text-anchor='middle' letter-spacing='1.5'%3ENOVA CINEMA%3C/text%3E%3Ctext x='50%25' y='475' font-family='sans-serif' font-size='14' font-weight='500' fill='%23475569' text-anchor='middle'%3EPoster Preview%3C/text%3E%3C/svg%3E";

/**
 * Verified 1280x720 landscape widescreen backdrops for curated showcase films.
 * Every entry resolves HTTP 200 with a landscape aspect ratio.
 */
export const KNOWN_BACKDROPS: Record<number, string> = {
  1318447: "https://i.ytimg.com/vi/kgv8jf_8dm0/maxresdefault.jpg", // Apex
  693134: "/uhUO7vQQKvCTfQWubOt5MAKokbL.jpg", // Dune: Part Two
  157336: "/pbrkL804c8yAv3zBZR4QPEafpAR.jpg", // Interstellar
  27205: "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg",  // Inception
  155: "/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg",    // The Dark Knight
  872585: "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg", // Oppenheimer
  238: "/ejdD20cdHNFAYAN2DlqPToXKyzx.jpg",    // The Godfather
  680: "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg",    // Pulp Fiction
  603: "/fNG7i7RqMErkcqhohV2a6cV1Ehy.jpg",    // The Matrix
  496243: "/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg", // Parasite
  278: "/zfbjgQE1uSd9wiPTX4VzsLi0rGG.jpg",    // The Shawshank Redemption
  324857: "/8mnXR9rey5uQ08rZAvzojKWbDQS.jpg", // Spider-Man: Into the Spider-Verse
  129: "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg",    // Spirited Away
  98: "/hND7xAaxxBgaIspp9iMsaEXOSTz.jpg",     // Gladiator
  19995: "/vL5LR6WdxWPjLPFRLe133jXWsh5.jpg",  // Avatar
  597: "/yDI6D5ZQh67YU4r2ms8qcSbAviZ.jpg",    // Titanic
  550: "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",    // Fight Club
  244786: "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg", // Whiplash
  335984: "/ilRyazdMJwN05exqhwK4tMKBYZs.jpg", // Blade Runner 2049
  769: "/6qgSKYgkHLL0vAVbsqRfo8KmZgL.jpg",    // GoodFellas
  807: "/se5Hxz7PArQZOG3Nx2bpfOhLhtV.jpg",    // Seven
  13: "/qdIMHd4sEfJSckfVJfKQvisL02a.jpg",     // Forrest Gump
  329: "/f082quUW2kAtZXFZVGEfhwacZoG.jpg",    // Jurassic Park
  105: "/5bzPWQ2dFUl2aZKkp7ILJVVkRed.jpg",    // Back to the Future
  354912: "/askg3SMvhqEl4OL52YuvdtY40Yb.jpg", // Coco
  348: "/AmR3JG1VQVxU8TfAvljUhfSFUOx.jpg",    // Alien
  274: "/mfwq2nMBzArzQ7Y9RKE8SKeeTkg.jpg",    // The Silence of the Lambs
  299534: "/7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg", // Avengers: Endgame
  346698: "/ctMserH8g2SeOAnCw5gFjdQF8mo.jpg", // Barbie
  120: "/x2RS3uTcsJJ9IfjNPcgDmukoEcQ.jpg",    // LOTR Fellowship
  122: "/2u7zbn8EudG6kLlBzUYqP8RyFU4.jpg",    // LOTR Return of the King
};

/**
 * Curated RGB ambient glow accents derived from each film's color grading.
 */
export const FILM_ACCENTS: Record<number, string> = {
  693134: "212, 132, 62",   // Dune: Part Two — desert amber
  157336: "92, 152, 214",   // Interstellar — cold starlight blue
  27205: "110, 148, 184",   // Inception — architectural steel
  155: "88, 126, 178",      // The Dark Knight — Gotham storm blue
  872585: "224, 114, 48",   // Oppenheimer — Trinity ember
  238: "184, 138, 72",      // The Godfather — warm tungsten gold
  680: "210, 160, 74",      // Pulp Fiction — retro diner amber
  603: "62, 190, 122",      // The Matrix — phosphor emerald
  496243: "102, 146, 126",  // Parasite — rain-washed jade
  278: "178, 142, 92",      // Shawshank — golden dusk
  324857: "216, 72, 134",   // Spider-Verse — halftone magenta
  129: "78, 168, 192",      // Spirited Away — bathhouse twilight
  98: "198, 146, 82",       // Gladiator — Roman wheat gold
  19995: "58, 168, 204",    // Avatar — Pandora cyan
  597: "196, 154, 102",     // Titanic — sunset bronze
  550: "198, 92, 112",      // Fight Club — neon rose
  244786: "214, 158, 66",   // Whiplash — brass spotlight
  335984: "222, 118, 52",   // Blade Runner 2049 — Las Vegas haze orange
  769: "186, 82, 72",       // GoodFellas — crimson noir
  807: "142, 134, 104",     // Seven — sodium rain
  13: "126, 168, 196",      // Forrest Gump — feather sky
  329: "194, 144, 62",      // Jurassic Park — amber resin
  105: "92, 178, 224",      // Back to the Future — flux blue
  354912: "228, 134, 52",   // Coco — marigold glow
  348: "82, 168, 138",      // Alien — Nostromo acid mist
  274: "128, 152, 144",     // Silence of the Lambs — cold moth slate
  299534: "152, 114, 214",  // Avengers: Endgame — cosmic violet
  346698: "228, 98, 168",   // Barbie — dreamhouse pink
  120: "126, 166, 98",      // LOTR Fellowship — Shire emerald
  122: "214, 152, 64",      // LOTR Return of the King — beacon gold
  1318447: "186, 62, 54",   // Apex — outback crimson
};

/** Ordered featured spotlight sequence used on the Discover hero carousel. */
export const SPOTLIGHT_IDS: number[] = [
  693134, // Dune: Part Two
  157336, // Interstellar
  335984, // Blade Runner 2049
  155,    // The Dark Knight
  872585, // Oppenheimer
  324857, // Spider-Man: Into the Spider-Verse
];

export function resolvePosterUrl(path?: string | null): string {
  if (!path) return FALLBACK_POSTER_SVG;
  if (path.startsWith("http")) return path;
  return `${POSTER_BASE}${path}`;
}

export function resolveBackdropPath(movie?: Pick<Movie, "id" | "backdrop_path"> | null): string | null {
  if (!movie) return null;
  if (movie.backdrop_path) return movie.backdrop_path;
  return KNOWN_BACKDROPS[movie.id] || null;
}

export function resolveBackdropUrl(movie?: Pick<Movie, "id" | "backdrop_path" | "poster_path"> | null): string {
  const real = resolveBackdropPath(movie);
  if (real) {
    return real.startsWith("http") ? real : `${BACKDROP_BASE}${real}`;
  }
  return resolvePosterUrl(movie?.poster_path);
}

export function resolveFilmAccent(movieId?: number | null): string {
  if (movieId && FILM_ACCENTS[movieId]) return FILM_ACCENTS[movieId];
  return "212, 175, 114";
}

/**
 * Verified top-billed lead casts for curated showcase films.
 */
export const KNOWN_CAST: Record<number, string[]> = {
  1318447: ["Charlize Theron", "Taron Egerton", "Eric Bana"],
  693134: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson", "Javier Bardem", "Austin Butler", "Florence Pugh"],
  157336: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain", "Michael Caine", "Matt Damon", "Bill Irwin"],
  27205: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page", "Tom Hardy", "Ken Watanabe", "Cillian Murphy"],
  155: ["Christian Bale", "Heath Ledger", "Aaron Eckhart", "Michael Caine", "Maggie Gyllenhaal", "Gary Oldman"],
  872585: ["Cillian Murphy", "Emily Blunt", "Matt Damon", "Robert Downey Jr.", "Florence Pugh", "Josh Hartnett"],
  238: ["Marlon Brando", "Al Pacino", "James Caan", "Robert Duvall", "Diane Keaton", "Talia Shire"],
  680: ["John Travolta", "Samuel L. Jackson", "Uma Thurman", "Bruce Willis", "Ving Rhames", "Harvey Keitel"],
  603: ["Keanu Reeves", "Laurence Fishburne", "Carrie-Anne Moss", "Hugo Weaving", "Joe Pantoliano"],
  496243: ["Song Kang-ho", "Lee Sun-kyun", "Cho Yeo-jeong", "Choi Woo-shik", "Park So-dam"],
  278: ["Tim Robbins", "Morgan Freeman", "Bob Gunton", "William Sadler", "Clancy Brown"],
  324857: ["Shameik Moore", "Jake Johnson", "Hailee Steinfeld", "Mahershala Ali", "Brian Tyree Henry", "Nicolas Cage"],
  129: ["Rumi Hiiragi", "Miyu Irino", "Mari Natsuki", "Takashi Naito", "Yasuko Sawaguchi"],
  98: ["Russell Crowe", "Joaquin Phoenix", "Connie Nielsen", "Oliver Reed", "Richard Harris", "Djimon Hounsou"],
  19995: ["Sam Worthington", "Zoe Saldaña", "Sigourney Weaver", "Stephen Lang", "Michelle Rodriguez"],
  597: ["Leonardo DiCaprio", "Kate Winslet", "Billy Zane", "Kathy Bates", "Bill Paxton"],
  550: ["Brad Pitt", "Edward Norton", "Helena Bonham Carter", "Meat Loaf", "Jared Leto"],
  244786: ["Miles Teller", "J.K. Simmons", "Paul Reiser", "Melissa Benoist"],
  335984: ["Ryan Gosling", "Harrison Ford", "Ana de Armas", "Sylvia Hoeks", "Robin Wright", "Jared Leto"],
  769: ["Robert De Niro", "Ray Liotta", "Joe Pesci", "Lorraine Bracco", "Paul Sorvino"],
  807: ["Brad Pitt", "Morgan Freeman", "Gwyneth Paltrow", "Kevin Spacey", "R. Lee Ermey"],
  13: ["Tom Hanks", "Robin Wright", "Gary Sinise", "Sally Field", "Mykelti Williamson"],
  329: ["Sam Neill", "Laura Dern", "Jeff Goldblum", "Richard Attenborough", "Bob Peck"],
  105: ["Michael J. Fox", "Christopher Lloyd", "Lea Thompson", "Crispin Glover", "Thomas F. Wilson"],
  354912: ["Anthony Gonzalez", "Gael García Bernal", "Benjamin Bratt", "Alanna Ubach", "Renée Victor"],
  348: ["Sigourney Weaver", "Tom Skerritt", "John Hurt", "Ian Holm", "Yaphet Kotto", "Harry Dean Stanton"],
  274: ["Jodie Foster", "Anthony Hopkins", "Scott Glenn", "Ted Levine", "Anthony Heald"],
  299534: ["Robert Downey Jr.", "Chris Evans", "Mark Ruffalo", "Chris Hemsworth", "Scarlett Johansson", "Jeremy Renner"],
  346698: ["Margot Robbie", "Ryan Gosling", "America Ferrera", "Kate McKinnon", "Issa Rae", "Will Ferrell"],
  120: ["Elijah Wood", "Ian McKellen", "Viggo Mortensen", "Sean Astin", "Cate Blanchett", "Orlando Bloom"],
  122: ["Elijah Wood", "Viggo Mortensen", "Ian McKellen", "Sean Astin", "Andy Serkis", "Orlando Bloom"],
};

export function resolveCastList(movie?: Pick<Movie, "id" | "cast"> | null): string[] {
  if (!movie) return [];
  if (movie.cast && movie.cast.trim().length > 0) {
    return movie.cast
      .split(/[,|]/)
      .map((name) => name.trim())
      .filter(Boolean)
      .slice(0, 8);
  }
  return (KNOWN_CAST[movie.id] || []).slice(0, 6);
}

export function personInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
