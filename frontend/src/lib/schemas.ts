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

export const movieTitleListSchema = z.array(movieTitleSchema);

export const platformReadinessSchema = z
  .object({
    status: z.string(),
    strict: z.boolean().optional(),
    tenant_id: z.string().optional(),
    catalog_id: z.string().optional(),
    generated_at: z.string().optional(),
    k: z.number().int().nonnegative().optional(),
    app: z
      .object({
        version: z.string().nullable().optional(),
        commit: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    summary: z
      .object({
        component_count: z.number().int().nonnegative().optional(),
        ok_count: z.number().int().nonnegative().optional(),
        required_count: z.number().int().nonnegative().optional(),
        failed_required_count: z.number().int().nonnegative().optional(),
      })
      .nullable()
      .optional(),
    components: z
      .array(
        z
          .object({
            name: z.string(),
            status: z.string(),
            required: z.boolean(),
            summary: z.string(),
            details: z.record(z.string(), z.unknown()).optional(),
          })
          .loose(),
      )
      .optional(),
  })
  .loose();

export const artifactHealthSchema = z
  .object({
    status: z.string(),
    generated_at: z.string().optional(),
    run_id: z.string().nullable().optional(),
    run_date: z.string().nullable().optional(),
    model_name: z.string().nullable().optional(),
    row_counts: z
      .object({
        movies: z.number().int().nonnegative().nullable().optional(),
        movie_ids: z.number().int().nonnegative().nullable().optional(),
        semantic_twins: z.number().int().nonnegative().nullable().optional(),
      })
      .nullable()
      .optional(),
    checks: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()]).nullable()).optional(),
    semantic_summary: z
      .object({
        row_count: z.number().int().nonnegative().nullable().optional(),
        avg_confidence: z.number().nullable().optional(),
        coverage: z.record(z.string(), z.number()).nullable().optional(),
      })
      .nullable()
      .optional(),
    recommendations: z.array(z.string()).optional(),
    errors: z.array(z.string()).optional(),
  })
  .loose();

export const semanticBenchmarkSchema = z
  .object({
    status: z.string(),
    generated_at: z.string().optional(),
    case_count: z.number().int().nonnegative().optional(),
    evaluated_case_count: z.number().int().nonnegative().optional(),
    k: z.number().int().nonnegative().optional(),
    reason: z.string().optional(),
    metrics: z
      .object({
        good_recall_at_k: z.number().optional(),
        precision_at_k: z.number().optional(),
        hit_rate_at_k: z.number().optional(),
        mrr_at_k: z.number().optional(),
        ndcg_at_k: z.number().optional(),
        bad_match_rate_at_k: z.number().optional(),
        bad_case_rate_at_k: z.number().optional(),
        explanation_coverage: z.number().optional(),
        good_hit_count: z.number().int().nonnegative().optional(),
        bad_hit_count: z.number().int().nonnegative().optional(),
        stage_distribution: z.record(z.string(), z.number()).optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export type ValidatedHealthResponse = z.infer<typeof healthResponseSchema>;
export type ValidatedSloResponse = z.infer<typeof sloResponseSchema>;
export type ValidatedPlatformStatus = z.infer<typeof platformStatusSchema>;
export type ValidatedPlatformReadiness = z.infer<typeof platformReadinessSchema>;
export type ValidatedArtifactHealth = z.infer<typeof artifactHealthSchema>;
export type ValidatedSemanticBenchmark = z.infer<typeof semanticBenchmarkSchema>;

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

export function assertValid<T>(
  schema: z.ZodType<T>,
  payload: unknown,
  label: string,
  errorPrefix: string,
): T {
  const check = safeValidate(schema, payload, label);
  if (!check.ok) {
    throw new Error(`${errorPrefix}: ${check.issues.join("; ")}`);
  }
  return check.data;
}
