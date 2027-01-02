import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../api";
import { queryKeys } from "../lib/queryClient";
import { safeValidate, sloResponseSchema } from "../lib/schemas";

export type SloMetrics = {
  p95_latency_ms?: number | null;
  p99_latency_ms?: number | null;
  error_rate?: number | null;
  request_rate?: number | null;
  uptime_seconds?: number | null;
  status?: string | null;
  [key: string]: unknown;
};

export type UseSloResult = {
  data: SloMetrics | null;
  loading: boolean;
  error: string | null;
  degraded: boolean;
};

/**
 * Fetches live SLO metrics from /v1/platform/slo via React Query with Zod validation.
 * Enters degraded=true on network error, 5xx, or schema drift without throwing.
 */
export function useSlo(): UseSloResult {
  const query = useQuery<SloMetrics, Error>({
    queryKey: queryKeys.slo(),
    retry: false,
    queryFn: async () => {
      try {
        const result = await apiGet<SloMetrics>("/v1/platform/slo", {}, 10000);
        const parsed = safeValidate(sloResponseSchema, result.data, "slo");
        if (!parsed.ok) {
          throw new Error(`Invalid SLO payload: ${parsed.issues.join("; ")}`);
        }
        return result.data;
      } catch (err) {
        if (err instanceof Error) throw err;
        throw new Error("SLO endpoint unavailable", { cause: err });
      }
    },
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.isError ? query.error.message : null,
    degraded: query.isError,
  };
}
