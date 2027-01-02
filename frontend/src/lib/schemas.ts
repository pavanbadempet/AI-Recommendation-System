import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.string(),
  movie_count: z.number().int().nonnegative().optional(),
  version: z.string().optional(),
  app_version: z.string().optional(),
  mode: z.string().optional(),
  timestamp: z.string().optional(),
  serving_tier: z.string().nullable().optional(),
  tier_selection_reason: z.string().nullable().optional(),
  uptime_seconds: z.number().nonnegative().optional(),
  hardware_profile: z
    .object({
      gpu_available: z.boolean(),
      ram_gb: z.number(),
      cpu_cores: z.number(),
    })
    .nullable()
    .optional(),
});

export const sloResponseSchema = z
  .object({
    generated_at: z.string().optional(),
    window_seconds: z.number().optional(),
    total_requests: z.number().optional(),
    error_rate: z.number().nullable().optional(),
    p95_latency_ms: z.number().nullable().optional(),
    p99_latency_ms: z.number().nullable().optional(),
    uptime_seconds: z.number().nullable().optional(),
    status: z.string().nullable().optional(),
    routes: z.record(z.string(), z.unknown()).optional(),
  })
  .loose();

export const platformStatusSchema = z
  .object({
    status: z.string(),
    tenant_id: z.string().optional(),
    catalog_id: z.string().optional(),
    movie_count: z.number().int().nonnegative().optional(),
    event_store: z.record(z.string(), z.unknown()).optional(),
    ranker: z.record(z.string(), z.unknown()).optional(),
    capabilities: z.array(z.string()).optional(),
  })
  .loose();

export const movieTitleSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  genres: z.union([z.string(), z.array(z.string())]).nullable().optional(),
  release_date: z.string().nullable().optional(),
  popularity: z.number().nullable().optional(),
});

export type ValidatedHealthResponse = z.infer<typeof healthResponseSchema>;
export type ValidatedSloResponse = z.infer<typeof sloResponseSchema>;
export type ValidatedPlatformStatus = z.infer<typeof platformStatusSchema>;

export function safeValidate<T>(
  schema: z.ZodType<T>,
  payload: unknown,
  label: string,
): { ok: true; data: T } | { ok: false; issues: string[] } {
  const result = schema.safeParse(payload);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  const issues = result.error.issues.map(
    (issue) => `${label}${issue.path.length ? `.${issue.path.join(".")}` : ""}: ${issue.message}`,
  );
  return { ok: false, issues };
}
