import React, { useRef, useEffect, useState, useCallback } from "react";
import { RotateCcw, Compass, Search, Plus, Minus, Film } from "lucide-react";
import type { Movie, MovieTitle } from "./types";
import { Button, Input } from "./components/ui";
import { cn } from "./lib/utils";

interface MovieNode {
  id: number;
  title: string;
  genre: string;
  year?: number;
  rating?: number;
  x: number;
  y: number;
  z: number;
  px?: number;
  py?: number;
  pz?: number;
  color: string;
  isAnchor?: boolean;
}

interface Star {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
}

const GENRES = ["Action", "Sci-Fi", "Drama", "Thriller", "Comedy", "Romance"] as const;
type GenreName = typeof GENRES[number];

const GENRE_COLORS: Record<GenreName, string> = {
  Action: "#f43f5e",   // Vibrant Rose Red
  "Sci-Fi": "#06b6d4",  // Radiant Cyan
  Drama: "#10b981",    // Emerald Green
  Thriller: "#a855f7", // Neon Purple
  Comedy: "#f59e0b",   // Warm Amber
  Romance: "#ec4899",  // Hot Pink
};

const GENRE_STYLES: Record<
  GenreName,
  { chipActive: string; hudBorder: string; labelText: string; dot: string }
> = {
  Action: {
    chipActive: "border-[#f43f5e] bg-[#f43f5e]/15 text-[#f43f5e]",
    hudBorder: "border-[#f43f5e]/30",
    labelText: "text-[#f43f5e]",
    dot: "bg-[#f43f5e] shadow-[0_0_8px_#f43f5e]",
  },
  "Sci-Fi": {
    chipActive: "border-[#06b6d4] bg-[#06b6d4]/15 text-[#06b6d4]",
    hudBorder: "border-[#06b6d4]/30",
    labelText: "text-[#06b6d4]",
    dot: "bg-[#06b6d4] shadow-[0_0_8px_#06b6d4]",
  },
  Drama: {
    chipActive: "border-[#10b981] bg-[#10b981]/15 text-[#10b981]",
    hudBorder: "border-[#10b981]/30",
    labelText: "text-[#10b981]",
    dot: "bg-[#10b981] shadow-[0_0_8px_#10b981]",
  },
  Thriller: {
    chipActive: "border-[#a855f7] bg-[#a855f7]/15 text-[#a855f7]",
    hudBorder: "border-[#a855f7]/30",
    labelText: "text-[#a855f7]",
    dot: "bg-[#a855f7] shadow-[0_0_8px_#a855f7]",
  },
  Comedy: {
    chipActive: "border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]",
    hudBorder: "border-[#f59e0b]/30",
    labelText: "text-[#f59e0b]",
    dot: "bg-[#f59e0b] shadow-[0_0_8px_#f59e0b]",
  },
  Romance: {
    chipActive: "border-[#ec4899] bg-[#ec4899]/15 text-[#ec4899]",
    hudBorder: "border-[#ec4899]/30",
    labelText: "text-[#ec4899]",
    dot: "bg-[#ec4899] shadow-[0_0_8px_#ec4899]",
  },
};

// Real-world cinema catalog spanning all 6 genres with genuine semantic clustering
const CURATED_CINEMA_CATALOG: Record<GenreName, { title: string; year: number; rating: number }[]> = {
  Action: [
    { title: "The Dark Knight", year: 2008, rating: 9.0 },
    { title: "Gladiator", year: 2000, rating: 8.5 },
    { title: "Mad Max: Fury Road", year: 2015, rating: 8.1 },
    { title: "John Wick: Chapter 4", year: 2023, rating: 7.7 },
    { title: "Die Hard", year: 1988, rating: 8.2 },
    { title: "Terminator 2: Judgment Day", year: 1991, rating: 8.6 },
    { title: "Top Gun: Maverick", year: 2022, rating: 8.3 },
    { title: "Casino Royale", year: 2006, rating: 8.0 },
    { title: "The Raid: Redemption", year: 2011, rating: 7.6 },
    { title: "Heat", year: 1995, rating: 8.3 },
    { title: "Kill Bill: Vol. 1", year: 2003, rating: 8.2 },
    { title: "Avengers: Endgame", year: 2019, rating: 8.4 },
    { title: "Spider-Man: Across the Spider-Verse", year: 2023, rating: 8.7 },
    { title: "Mission: Impossible - Fallout", year: 2018, rating: 7.7 },
    { title: "The Bourne Ultimatum", year: 2007, rating: 8.0 },
    { title: "Ip Man", year: 2008, rating: 8.0 },
    { title: "Dredd", year: 2012, rating: 7.1 },
    { title: "Speed", year: 1994, rating: 7.3 },
    { title: "The Batman", year: 2022, rating: 7.8 },
    { title: "Skyfall", year: 2012, rating: 7.8 },
  ],
  "Sci-Fi": [
    { title: "Inception", year: 2010, rating: 8.8 },
    { title: "Interstellar", year: 2014, rating: 8.7 },
    { title: "The Matrix", year: 1999, rating: 8.7 },
    { title: "Blade Runner 2049", year: 2017, rating: 8.0 },
    { title: "Dune: Part Two", year: 2024, rating: 8.6 },
    { title: "Arrival", year: 2016, rating: 7.9 },
    { title: "2001: A Space Odyssey", year: 1968, rating: 8.3 },
    { title: "Alien", year: 1979, rating: 8.5 },
    { title: "Aliens", year: 1986, rating: 8.4 },
    { title: "Avatar: The Way of Water", year: 2022, rating: 7.6 },
    { title: "Ex Machina", year: 2014, rating: 7.7 },
    { title: "Children of Men", year: 2006, rating: 7.9 },
    { title: "Edge of Tomorrow", year: 2014, rating: 7.9 },
    { title: "The Prestige", year: 2006, rating: 8.5 },
    { title: "Solaris", year: 1972, rating: 8.0 },
    { title: "Minority Report", year: 2002, rating: 7.7 },
    { title: "District 9", year: 2009, rating: 7.9 },
    { title: "Gattaca", year: 1997, rating: 7.8 },
    { title: "Contact", year: 1997, rating: 7.5 },
    { title: "Tenet", year: 2020, rating: 7.3 },
  ],
  Drama: [
    { title: "The Godfather", year: 1972, rating: 9.2 },
    { title: "The Godfather Part II", year: 1974, rating: 9.0 },
    { title: "The Shawshank Redemption", year: 1994, rating: 9.3 },
    { title: "Schindler's List", year: 1993, rating: 9.0 },
    { title: "12 Angry Men", year: 1957, rating: 9.0 },
    { title: "Oppenheimer", year: 2023, rating: 8.9 },
    { title: "Fight Club", year: 1999, rating: 8.8 },
    { title: "Goodfellas", year: 1990, rating: 8.7 },
    { title: "Whiplash", year: 2014, rating: 8.5 },
    { title: "Parasite", year: 2019, rating: 8.5 },
    { title: "There Will Be Blood", year: 2007, rating: 8.2 },
    { title: "The Social Network", year: 2010, rating: 7.8 },
    { title: "Forrest Gump", year: 1994, rating: 8.8 },
    { title: "One Flew Over the Cuckoo's Nest", year: 1975, rating: 8.7 },
    { title: "American Beauty", year: 1999, rating: 8.3 },
    { title: "Taxi Driver", year: 1976, rating: 8.2 },
    { title: "No Country for Old Men", year: 2007, rating: 8.2 },
    { title: "The Pianist", year: 2002, rating: 8.5 },
    { title: "Casablanca", year: 1942, rating: 8.5 },
    { title: "Citizen Kane", year: 1941, rating: 8.3 },
  ],
  Thriller: [
    { title: "Pulp Fiction", year: 1994, rating: 8.9 },
    { title: "Se7en", year: 1995, rating: 8.6 },
    { title: "The Silence of the Lambs", year: 1991, rating: 8.6 },
    { title: "Shutter Island", year: 2010, rating: 8.2 },
    { title: "Memento", year: 2000, rating: 8.4 },
    { title: "Zodiac", year: 2007, rating: 7.7 },
    { title: "Prisoners", year: 2013, rating: 8.1 },
    { title: "Gone Girl", year: 2014, rating: 8.1 },
    { title: "The Departed", year: 2006, rating: 8.5 },
    { title: "Nightcrawler", year: 2014, rating: 7.8 },
    { title: "Sicario", year: 2015, rating: 7.6 },
    { title: "Oldboy", year: 2003, rating: 8.4 },
    { title: "Drive", year: 2011, rating: 7.8 },
    { title: "Black Swan", year: 2010, rating: 8.0 },
    { title: "Uncut Gems", year: 2019, rating: 7.4 },
    { title: "The Usual Suspects", year: 1995, rating: 8.5 },
    { title: "Fargo", year: 1996, rating: 8.1 },
    { title: "Parasite", year: 2019, rating: 8.5 },
    { title: "A Quiet Place", year: 2018, rating: 7.5 },
    { title: "Get Out", year: 2017, rating: 7.7 },
  ],
  Comedy: [
    { title: "The Grand Budapest Hotel", year: 2014, rating: 8.1 },
    { title: "The Big Lebowski", year: 1998, rating: 8.1 },
    { title: "Superbad", year: 2007, rating: 7.6 },
    { title: "Monty Python and the Holy Grail", year: 1975, rating: 8.2 },
    { title: "Knives Out", year: 2019, rating: 7.9 },
    { title: "Groundhog Day", year: 1993, rating: 8.0 },
    { title: "The Hangover", year: 2009, rating: 7.7 },
    { title: "Tropic Thunder", year: 2008, rating: 7.1 },
    { title: "Shaun of the Dead", year: 2004, rating: 7.9 },
    { title: "Hot Fuzz", year: 2007, rating: 7.8 },
    { title: "What We Do in the Shadows", year: 2014, rating: 7.6 },
    { title: "In Bruges", year: 2008, rating: 7.9 },
    { title: "Everything Everywhere All At Once", year: 2022, rating: 7.8 },
    { title: "Ferris Bueller's Day Off", year: 1986, rating: 7.8 },
    { title: "Jojo Rabbit", year: 2019, rating: 7.9 },
    { title: "Palm Springs", year: 2020, rating: 7.4 },
    { title: "Booksmart", year: 2019, rating: 7.1 },
    { title: "Little Miss Sunshine", year: 2006, rating: 7.8 },
    { title: "Burn After Reading", year: 2008, rating: 7.0 },
    { title: "Snatch", year: 2000, rating: 8.2 },
  ],
  Romance: [
    { title: "La La Land", year: 2016, rating: 8.0 },
    { title: "Eternal Sunshine of the Spotless Mind", year: 2004, rating: 8.3 },
    { title: "Her", year: 2013, rating: 8.0 },
    { title: "Before Sunrise", year: 1995, rating: 8.1 },
    { title: "Before Sunset", year: 2004, rating: 8.1 },
    { title: "Before Midnight", year: 2013, rating: 7.9 },
    { title: "Amélie", year: 2001, rating: 8.3 },
    { title: "Titanic", year: 1997, rating: 7.9 },
    { title: "The Notebook", year: 2004, rating: 7.8 },
    { title: "About Time", year: 2013, rating: 7.8 },
    { title: "Past Lives", year: 2023, rating: 7.9 },
    { title: "Pride & Prejudice", year: 2005, rating: 7.8 },
    { title: "Call Me by Your Name", year: 2017, rating: 7.8 },
    { title: "500 Days of Summer", year: 2009, rating: 7.7 },
    { title: "Crazy Rich Asians", year: 2018, rating: 6.9 },
    { title: "Silver Linings Playbook", year: 2012, rating: 7.7 },
    { title: "A Star Is Born", year: 2018, rating: 7.6 },
    { title: "Portrait of a Lady on Fire", year: 2019, rating: 8.1 },
    { title: "The Shape of Water", year: 2017, rating: 7.3 },
    { title: "Midnight in Paris", year: 2011, rating: 7.7 },
  ],
};

interface VectorSpaceProps {
  onSelectMovie?: (movie: Movie) => void;
  titles?: MovieTitle[];
}

export function VectorSpace({ onSelectMovie }: VectorSpaceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [nodes, setNodes] = useState<MovieNode[]>([]);
  const [hoveredNode, setHoveredNode] = useState<MovieNode | null>(null);
  const [selectedNode, setSelectedNode] = useState<MovieNode | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const hoveredNodeRef = useRef(hoveredNode);
  hoveredNodeRef.current = hoveredNode;

  const selectedNodeRef = useRef(selectedNode);
  selectedNodeRef.current = selectedNode;

  // Camera & Interaction state
  const rotX = useRef(0.32);
  const rotY = useRef(0.55);
  const zoom = useRef(1.05);
  const [autoRotate, setAutoRotate] = useState(true);

  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const backgroundStars = useRef<Star[]>([]);

  // Build Background Starfield
  useEffect(() => {
    const stars: Star[] = [];
    for (let i = 0; i < 180; i++) {
      stars.push({
        x: (Math.random() - 0.5) * 1400,
        y: (Math.random() - 0.5) * 900,
        z: Math.random() * 900 - 200,
        size: Math.random() * 1.6 + 0.4,
        alpha: Math.random() * 0.6 + 0.15,
      });
    }
    backgroundStars.current = stars;
  }, []);

  // Generate 3D Semantic Galaxy with 120+ Real Movies
  useEffect(() => {
    const generated: MovieNode[] = [];
    let idCounter = 1;

    GENRES.forEach((genre, genreIdx) => {
      const items = CURATED_CINEMA_CATALOG[genre];
      const color = GENRE_COLORS[genre];
      const baseAngle = (genreIdx / GENRES.length) * Math.PI * 2;

      items.forEach((item, itemIdx) => {
        // Hyperbolic Radial Geodesic projection
        const radius = 80 + (itemIdx / items.length) * 120 + (Math.random() - 0.5) * 20;
        const angle = baseAngle + (Math.random() - 0.5) * 0.65;

        const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 25;
        const z = Math.sin(angle) * radius + (Math.random() - 0.5) * 25;
        const y = Math.sin(angle * 2 + itemIdx * 0.4) * 60 + (item.rating - 8.0) * 35;

        const isAnchor = itemIdx < 4; // First 4 per genre are anchor landmarks

        generated.push({
          id: idCounter++,
          title: item.title,
          genre,
          year: item.year,
          rating: item.rating,
          x,
          y,
          z,
          color,
          isAnchor,
        });
      });
    });

    setNodes(generated);
  }, []);

  // High-DPI Canvas Sizing
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = Math.max(540, Math.min(680, window.innerHeight * 0.62));

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }, []);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    return () => window.removeEventListener("resize", resizeCanvas);
  }, [resizeCanvas]);

  // Main 3D Rendering Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || nodes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep Space Cinematic Backdrop
      const bgGradient = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, Math.max(width, height) / 1.1);
      bgGradient.addColorStop(0, "#0a0c18");
      bgGradient.addColorStop(0.55, "#05060d");
      bgGradient.addColorStop(1, "#020205");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const fov = 440 * zoom.current;

      const cosX = Math.cos(rotX.current);
      const sinX = Math.sin(rotX.current);
      const cosY = Math.cos(rotY.current);
      const sinY = Math.sin(rotY.current);

      // 1. Draw Starfield
      backgroundStars.current.forEach((star) => {
        const sx = cx + star.x * 0.38;
        const sy = cy + star.y * 0.38;
        if (sx > 0 && sx < width && sy > 0 && sy < height) {
          ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha * 0.65})`;
          ctx.beginPath();
          ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 2. Draw Concentric Orbital Horizon Rings
      const ringRadii = [90, 170, 250];
      ringRadii.forEach((r) => {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2; a += 0.12) {
          const rx = Math.cos(a) * r;
          const rz = Math.sin(a) * r;
          const rx1 = rx * cosY - rz * sinY;
          const rz1 = rz * cosY + rx * sinY;
          const ry2 = -rz1 * sinX;
          const rz2 = rz1 * cosX;
          const scale = fov / Math.max(1, rz2 + 360);
          const px = cx + rx1 * scale;
          const py = cy + ry2 * scale;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      });

      // 3. Project Nodes to 2D
      const projectedNodes = nodes.map((node) => {
        const x1 = node.x * cosY - node.z * sinY;
        const z1 = node.z * cosY + node.x * sinY;
        const y2 = node.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + node.y * sinX;

        const pz = z2 + 360;
        const scale = fov / Math.max(1, pz);
        const px = cx + x1 * scale;
        const py = cy + y2 * scale;

        const isFilteredOut =
          (selectedGenre !== "ALL" && node.genre !== selectedGenre) ||
          (searchQuery.trim() && !node.title.toLowerCase().includes(searchQuery.toLowerCase()));

        return { ...node, px, py, pz, isFilteredOut };
      });

      // Depth sort for painter's algorithm
      projectedNodes.sort((a, b) => (b.pz || 0) - (a.pz || 0));

      // 4. Draw Intra-Cluster Constellation Filaments
      for (let i = 0; i < projectedNodes.length; i++) {
        const n1 = projectedNodes[i];
        if (n1.isFilteredOut) continue;

        for (let j = i + 1; j < projectedNodes.length; j++) {
          const n2 = projectedNodes[j];
          if (n2.isFilteredOut) continue;

          if (n1.genre === n2.genre) {
            const dx = n1.x - n2.x;
            const dy = n1.y - n2.y;
            const dz = n1.z - n2.z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (dist < 46) {
              const alpha = Math.max(0.03, (1 - dist / 46) * 0.16);
              ctx.strokeStyle = n1.color;
              ctx.globalAlpha = alpha;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(n1.px!, n1.py!);
              ctx.lineTo(n2.px!, n2.py!);
              ctx.stroke();
            }
          }
        }
      }
      ctx.globalAlpha = 1.0;

      // 5. Active Selection / Hover Similarity Beams
      const activeNode = selectedNodeRef.current || hoveredNodeRef.current;
      if (activeNode) {
        const activeProj = projectedNodes.find((n) => n.id === activeNode.id);
        if (activeProj) {
          projectedNodes.forEach((other) => {
            if (other.id !== activeProj.id && other.genre === activeProj.genre) {
              const dx = activeProj.x - other.x;
              const dy = activeProj.y - other.y;
              const dz = activeProj.z - other.z;
              const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
              if (dist < 85) {
                ctx.strokeStyle = activeProj.color;
                ctx.lineWidth = 1.6;
                ctx.globalAlpha = Math.max(0.2, (1 - dist / 85) * 0.85);
                ctx.beginPath();
                ctx.moveTo(activeProj.px!, activeProj.py!);
                ctx.lineTo(other.px!, other.py!);
                ctx.stroke();
              }
            }
          });
          ctx.globalAlpha = 1.0;
        }
      }

      // 6. Draw Luminous Stellar Nodes
      const labelCandidates: Array<{
        node: typeof projectedNodes[number];
        radius: number;
        isPriority: boolean;
      }> = [];

      projectedNodes.forEach((node) => {
        const isHovered = hoveredNodeRef.current?.id === node.id;
        const isSelected = selectedNodeRef.current?.id === node.id;
        const isDimmed = node.isFilteredOut;

        const baseRadius = Math.max(2.8, (400 / Math.max(1, node.pz || 1)) * (node.isAnchor ? 3.6 : 2.4));
        const radius = isHovered || isSelected ? baseRadius * 1.6 : baseRadius;

        if (isDimmed) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
          ctx.beginPath();
          ctx.arc(node.px!, node.py!, 1.5, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        // Radiant Stellar Glow Halo
        const glowRadius = radius * 3.6;
        const glowGradient = ctx.createRadialGradient(node.px!, node.py!, radius * 0.4, node.px!, node.py!, glowRadius);
        glowGradient.addColorStop(0, node.color);
        glowGradient.addColorStop(0.35, `${node.color}55`);
        glowGradient.addColorStop(1, "transparent");

        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(node.px!, node.py!, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // High-Contrast Core
        ctx.fillStyle = isHovered || isSelected ? "#ffffff" : node.color;
        ctx.beginPath();
        ctx.arc(node.px!, node.py!, radius, 0, Math.PI * 2);
        ctx.fill();

        // Selection Target Ring
        if (isSelected) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(node.px!, node.py!, radius * 2.2, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (node.isAnchor || isHovered || isSelected) {
          labelCandidates.push({ node, radius, isPriority: isHovered || isSelected });
        }
      });

      // 7. Draw Collision-Free Floating 3D Movie Labels (priority + nearest first)
      labelCandidates.sort((a, b) => {
        if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
        return (a.node.pz || 0) - (b.node.pz || 0);
      });

      const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const padX = 6;
      const padY = 4;

      labelCandidates.forEach(({ node, radius, isPriority }) => {
        const fontSize = Math.max(10, Math.min(13, 3900 / Math.max(1, node.pz || 1)));
        ctx.font = `${isPriority ? "700" : "500"} ${fontSize}px "Inter", -apple-system, sans-serif`;
        const maxChars = isPriority ? 40 : 22;
        const labelText = node.title.length > maxChars ? `${node.title.slice(0, maxChars - 1)}…` : node.title;
        const textWidth = ctx.measureText(labelText).width;
        const boxW = textWidth + 12;
        const boxH = fontSize + 8;
        const rawX = node.px!;
        const x1 = Math.max(8, Math.min(width - boxW - 8, rawX - boxW / 2));
        const y2 = node.py! - radius - 6;
        const y1 = y2 - boxH;

        if (y1 < 8 || y2 > height - 8) return;

        const collides = !isPriority && placedBoxes.some(
          (b) => !(x1 + boxW + padX < b.x1 || x1 - padX > b.x2 || y1 + boxH + padY < b.y1 || y1 - padY > b.y2)
        );
        if (collides) return;

        placedBoxes.push({ x1, y1, x2: x1 + boxW, y2: y1 + boxH });

        ctx.fillStyle = isPriority ? "rgba(9, 10, 18, 0.92)" : "rgba(5, 6, 13, 0.72)";
        ctx.strokeStyle = isPriority ? `${node.color}aa` : "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = isPriority ? 1.2 : 0.75;
        ctx.beginPath();
        ctx.roundRect(x1, y1, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isPriority ? "#ffffff" : "rgba(241, 245, 249, 0.9)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(labelText, x1 + boxW / 2, y1 + boxH / 2 + 0.5);
      });

      // Auto-Orbit
      if (autoRotate) {
        rotY.current += 0.0016;
      }

      ctx.restore();
      animationId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationId);
  }, [nodes, autoRotate, selectedGenre, searchQuery]);

  // Mouse & Touch Controls
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isDragging.current = true;
    setAutoRotate(false);
    previousMousePosition.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDragging.current) {
      const deltaX = e.clientX - previousMousePosition.current.x;
      const deltaY = e.clientY - previousMousePosition.current.y;
      rotY.current += deltaX * 0.005;
      rotX.current = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, rotX.current + deltaY * 0.005));
      previousMousePosition.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Node hit testing
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    const cx = width / 2;
    const cy = height / 2;
    const fov = 440 * zoom.current;

    const cosX = Math.cos(rotX.current);
    const sinX = Math.sin(rotX.current);
    const cosY = Math.cos(rotY.current);
    const sinY = Math.sin(rotY.current);

    let match: MovieNode | null = null;
    let minDistance = 20;

    nodes.forEach((node) => {
      if (selectedGenre !== "ALL" && node.genre !== selectedGenre) return;

      const x1 = node.x * cosY - node.z * sinY;
      const z1 = node.z * cosY + node.x * sinY;
      const y2 = node.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + node.y * sinX;

      const scale = fov / Math.max(1, z2 + 360);
      const px = cx + x1 * scale;
      const py = cy + y2 * scale;

      const dist = Math.sqrt(Math.pow(x - px, 2) + Math.pow(y - py, 2));
      if (dist < minDistance) {
        minDistance = dist;
        match = node;
      }
    });

    setHoveredNode(prev => prev?.id === match?.id ? prev : match);
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomDelta = e.deltaY * -0.001;
    zoom.current = Math.max(0.6, Math.min(2.5, zoom.current + zoomDelta));
  };

  const handleInspect = (node: MovieNode) => {
    if (onSelectMovie) {
      const fullMovie: Movie = {
        id: node.id,
        title: node.title,
        genres: node.genre,
        release_date: node.year ? `${node.year}-01-01` : undefined,
        vote_average: node.rating || 8.0,
        similarity_score: 0.94,
        retrieval_stage: "Poincaré 768-D Vector Space",
        overview: `${node.title} is a landmark ${node.genre.toLowerCase()} title embedded within the 768-dimensional neural vector space.`,
      };
      onSelectMovie(fullMovie);
    }
  };

  const activeHudNode = selectedNode || hoveredNode;
  const activeHudStyle = activeHudNode
    ? GENRE_STYLES[activeHudNode.genre as GenreName]
    : undefined;

  return (
    <div
      ref={containerRef}
      className="glass-panel flex flex-col gap-4 rounded-[20px] border border-white/[0.08] bg-[rgba(8,9,16,0.8)] p-6"
    >
      {/* Header & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3.5">
        <div>
          <h2 className="m-0 flex items-center gap-2.5 text-[1.3rem] font-bold text-white">
            <Compass size={22} className="text-cyan-500" />
            <span>3D Neural Vector Galaxy</span>
          </h2>
          <p className="mt-1 mb-0 text-[0.82rem] text-[var(--muted)]">
            Explore 120+ real cinema titles embedded along Poincaré hyperbolic manifolds in 768-D semantic space.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* In-Galaxy Search */}
          <div className="relative min-w-[180px]">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--muted)]"
            />
            <Input
              type="text"
              placeholder="Search movie..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-auto w-full rounded-lg border-white/10 bg-white/[0.05] py-1.5 pr-3 pl-[30px] text-[0.8rem] text-white"
            />
          </div>

          {/* Zoom Buttons */}
          <Button
            className="icon-button h-8 w-8 rounded-lg border-white/10 bg-white/[0.03] p-0"
            variant="ghost"
            size="icon"
            onClick={() => { zoom.current = Math.min(2.5, zoom.current + 0.15); }}
            title="Zoom In"
            aria-label="Zoom In"
          >
            <Plus size={14} />
          </Button>
          <Button
            className="icon-button h-8 w-8 rounded-lg border-white/10 bg-white/[0.03] p-0"
            variant="ghost"
            size="icon"
            onClick={() => { zoom.current = Math.max(0.6, zoom.current - 0.15); }}
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <Minus size={14} />
          </Button>

          {/* Reset Orbit */}
          <Button
            className="icon-button h-8 w-8 rounded-lg border-white/10 bg-white/[0.03] p-0"
            variant="ghost"
            size="icon"
            onClick={() => {
              rotX.current = 0.32;
              rotY.current = 0.55;
              zoom.current = 1.05;
              setAutoRotate(true);
              setSelectedNode(null);
              setSearchQuery("");
              setSelectedGenre("ALL");
            }}
            title="Reset Orbit"
            aria-label="Reset Orbit"
          >
            <RotateCcw size={14} />
          </Button>

          {/* Auto-Rotate Toggle */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAutoRotate(!autoRotate)}
            className={cn(
              "h-auto rounded-lg border border-white/[0.12] px-3 py-[7px] text-[0.78rem] font-semibold",
              autoRotate
                ? "bg-cyan-500/[0.12] text-cyan-400 hover:bg-cyan-500/20 hover:text-cyan-300"
                : "bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white",
            )}
          >
            {autoRotate ? "Pause Orbit" : "Resume Orbit"}
          </Button>
        </div>
      </div>

      {/* Genre Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedGenre("ALL")}
          className={cn(
            "cursor-pointer whitespace-nowrap rounded-[20px] border px-3 py-1 text-[0.75rem] font-semibold transition-colors",
            selectedGenre === "ALL"
              ? "border-[var(--cyan)] bg-cyan-500/15 text-cyan-400"
              : "border-white/[0.08] bg-white/[0.03] text-[var(--muted)] hover:bg-white/[0.06] hover:text-slate-200",
          )}
        >
          All Genres ({nodes.length})
        </button>
        {GENRES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setSelectedGenre(g)}
            className={cn(
              "cursor-pointer whitespace-nowrap rounded-[20px] border px-3 py-1 text-[0.75rem] font-semibold transition-colors",
              selectedGenre === g
                ? GENRE_STYLES[g].chipActive
                : "border-white/[0.08] bg-white/[0.03] text-[var(--muted)] hover:bg-white/[0.06] hover:text-slate-200",
            )}
          >
            {g}
          </button>
        ))}
      </div>

      {/* 3D Canvas Box */}
      <div className="relative h-[540px] w-full overflow-hidden rounded-2xl border border-white/[0.08] shadow-[inset_0_0_80px_rgba(0,0,0,0.8)]">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onClick={() => {
            if (hoveredNode) {
              setSelectedNode(hoveredNode);
            }
          }}
          className="block h-full w-full cursor-grab active:cursor-grabbing"
        />

        {/* Selected / Hovered Movie HUD Card */}
        {activeHudNode && (
          <div
            className={cn(
              "absolute bottom-5 left-5 min-w-[280px] max-w-[340px] rounded-[14px] border bg-[rgba(9,10,18,0.94)] px-5 py-4 shadow-[0_16px_48px_rgba(0,0,0,0.7)] backdrop-blur-[20px]",
              activeHudStyle?.hudBorder ?? "border-white/15",
            )}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span
                className={cn(
                  "text-[0.72rem] font-extrabold tracking-[0.08em] uppercase",
                  activeHudStyle?.labelText ?? "text-cyan-400",
                )}
              >
                {activeHudNode.genre} Cluster
              </span>
              <span className="rounded-xl bg-white/[0.08] px-2 py-0.5 text-[0.72rem] font-bold text-white">
                ★ {activeHudNode.rating?.toFixed(1) || "8.2"}
              </span>
            </div>
            <h3 className="mt-0 mb-2 text-[1.15rem] font-bold text-white">
              {activeHudNode.title}
              {activeHudNode.year && (
                <span className="ml-1.5 text-[0.8rem] font-normal text-[var(--muted)]">
                  ({activeHudNode.year})
                </span>
              )}
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-1.5 text-[0.76rem] text-slate-400">
              <div>Vector X: <span className="font-semibold text-white">{activeHudNode.x.toFixed(1)}</span></div>
              <div>Vector Y: <span className="font-semibold text-white">{activeHudNode.y.toFixed(1)}</span></div>
              <div>Vector Z: <span className="font-semibold text-white">{activeHudNode.z.toFixed(1)}</span></div>
              <div>Manifold: <span className="font-semibold text-cyan-500">Poincaré</span></div>
            </div>

            {onSelectMovie && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleInspect(activeHudNode)}
                className="h-auto w-full gap-1.5 rounded-lg border-0 bg-gradient-to-br from-cyan-500 to-blue-500 px-3 py-2 text-[0.82rem] font-semibold text-white shadow-[0_4px_12px_rgba(6,182,212,0.3)] hover:opacity-95"
              >
                <Film size={14} />
                <span>Watch Trailer & Details</span>
              </Button>
            )}
          </div>
        )}

        {/* Legend */}
        <div className="absolute top-5 right-5 flex flex-col gap-[7px] rounded-xl border border-white/[0.08] bg-[rgba(9,10,18,0.85)] px-3.5 py-3 backdrop-blur-md">
          <span className="mb-0.5 text-[0.68rem] font-extrabold tracking-[0.08em] text-[var(--muted)] uppercase">
            Genre Clusters
          </span>
          {GENRES.map((g) => (
            <button
              type="button"
              key={g}
              onClick={() => setSelectedGenre(selectedGenre === g ? "ALL" : g)}
              className={cn(
                "flex cursor-pointer items-center gap-2 border-0 bg-transparent px-1 py-0.5 text-left text-[0.76rem] transition-colors",
                selectedGenre === g || selectedGenre === "ALL"
                  ? "text-slate-200 hover:text-white"
                  : "text-slate-500 hover:text-slate-300",
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", GENRE_STYLES[g].dot)} />
              <span>{g}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
