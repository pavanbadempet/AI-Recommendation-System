import { useQuery } from "@tanstack/react-query";
import { getKGRecommendations, getRecommendations } from "../api";
import { queryKeys } from "../lib/queryClient";
import type { Movie } from "../types";

export type GraphNode = {
  id: string;
  label: string;
  type: "seed" | "recommendation";
  movie: Movie;
};

export type GraphEdge = {
  source: string;
  target: string;
  label: string;
};

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type UseKnowledgeGraphResult = {
  graphData: GraphData | null;
  loading: boolean;
  error: string | null;
};

function toGraphData(queryMovie: Movie, recommendations: Movie[], defaultEdgeLabel: string): GraphData {
  const seedId = `movie-${queryMovie.id}`;
  return {
    nodes: [
      { id: seedId, label: queryMovie.title, type: "seed", movie: queryMovie },
      ...recommendations.map((rec) => ({
        id: `movie-${rec.id}`,
        label: rec.title,
        type: "recommendation" as const,
        movie: rec,
      })),
    ],
    edges: recommendations.map((rec) => ({
      source: seedId,
      target: `movie-${rec.id}`,
      label: rec.retrieval_stage ?? defaultEdgeLabel,
    })),
  };
}

/**
 * Fetches knowledge-graph recommendations for a movie ID via React Query and
 * transforms them into { nodes, edges } for D3 rendering.
 */
export function useKnowledgeGraph(movieId: number | null): UseKnowledgeGraphResult {
  const query = useQuery<GraphData, Error>({
    queryKey: queryKeys.knowledgeGraph(movieId),
    enabled: movieId !== null,
    retry: false,
    queryFn: async () => {
      if (movieId === null) {
        return { nodes: [], edges: [] };
      }
      try {
        const result = await getKGRecommendations(movieId, 12);
        return toGraphData(result.data.query_movie, result.data.recommendations, "related");
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Failed to load knowledge graph";
        if (
          errMsg.includes("503") ||
          errMsg.includes("disabled") ||
          errMsg.includes("missing artifacts") ||
          errMsg.includes("Unavailable")
        ) {
          console.warn(
            "[APEX] Knowledge Graph service disabled in this environment. Falling back to vector recommendations to populate movie connection graph.",
          );
          try {
            const result = await getRecommendations(movieId, 12);
            return toGraphData(result.data.query_movie, result.data.recommendations, "similar");
          } catch (fallbackErr) {
            throw new Error(
              fallbackErr instanceof Error ? fallbackErr.message : "Failed to load movie network",
              { cause: fallbackErr },
            );
          }
        }
        throw new Error(errMsg, { cause: err });
      }
    },
  });

  if (movieId === null) {
    return { graphData: null, loading: false, error: null };
  }

  return {
    graphData: query.data ?? null,
    loading: query.isLoading,
    error: query.isError ? query.error.message : null,
  };
}
