import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../api";
import { queryKeys } from "../lib/queryClient";
import { healthResponseSchema, safeValidate } from "../lib/schemas";

export type HardwareProfile = {
  gpu_available: boolean;
  ram_gb: number;
  cpu_cores: number;
};

export type HealthData = {
  status: string;
  serving_tier: string | null;
  hardware_profile: HardwareProfile | null;
  tier_selection_reason: string | null;
};

export type UseHealthResult = {
  data: HealthData | null;
  loading: boolean;
  error: string | null;
};

/**
 * Fetches /health via React Query and validates the payload with Zod.
 */
export function useHealth(): UseHealthResult {
  const query = useQuery<HealthData, Error>({
    queryKey: queryKeys.health(),
    retry: false,
    queryFn: async () => {
      try {
        const result = await apiGet<HealthData>("/health", {}, 10000);
        const parsed = safeValidate(healthResponseSchema, result.data, "health");
        if (!parsed.ok) {
          throw new Error(`Invalid health payload: ${parsed.issues.join("; ")}`);
        }
        return result.data;
      } catch (err) {
        if (err instanceof Error) throw err;
        throw new Error("Failed to fetch health data", { cause: err });
      }
    },
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.isError ? query.error.message : null,
  };
}
