import { QueryClient } from "@tanstack/react-query";

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

export const queryClient = createAppQueryClient();

export const queryKeys = {
  health: () => ["health"] as const,
  slo: () => ["platform", "slo"] as const,
  platformStatus: () => ["platform", "status"] as const,
  readiness: (strict = true, k = 10) => ["platform", "readiness", strict, k] as const,
  artifactHealth: () => ["artifacts", "health"] as const,
  semanticBenchmark: (k = 10) => ["evaluation", "semantic-benchmark", k] as const,
  titles: (limit: number) => ["movies", "titles", limit] as const,
  showcase: (limit: number) => ["movies", "showcase", limit] as const,
  movie: (movieId: number) => ["movie", movieId] as const,
  recommendations: (movieId: number, n: number) => ["recommendations", movieId, n] as const,
  knowledgeGraph: (movieId: number | null) => ["knowledge-graph", movieId] as const,
  search: (mode: "title" | "semantic", query: string) => ["search", mode, query] as const,
} as const;
