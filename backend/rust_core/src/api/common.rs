//! Shared DTOs, timestamp formatting, and request-metric helpers.

use serde::{Deserialize, Serialize};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use crate::catalog::{MovieMetadata, MovieSearchResult};
use crate::state::AppState;
/// Format current UTC time as an RFC3339 string without external dependencies.
pub fn current_rfc3339() -> String {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let sec = now % 60;
    let min = (now / 60) % 60;
    let hour = (now / 3600) % 24;
    let days = now / 86400;

    let mut d = days as i64;
    let mut year = 1970;
    loop {
        let leap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
        let days_in_year = if leap { 366 } else { 365 };
        if d < days_in_year {
            break;
        }
        d -= days_in_year;
        year += 1;
    }
    let leap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
    let days_in_months = [
        31,
        if leap { 29 } else { 28 },
        31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ];
    let mut month = 1;
    for &dim in &days_in_months {
        if d < dim {
            break;
        }
        d -= dim;
        month += 1;
    }
    let day = d + 1;
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        year, month, day, hour, min, sec
    )
}

/// Helper to record request latency into AppState metrics.
pub fn record_metric(state: &AppState, start: Instant, is_error: bool) {
    let elapsed_us = start.elapsed().as_micros() as u64;
    state.metrics.record_request(elapsed_us, is_error);
}

// =====================================================================
// DATA TRANSFER OBJECTS (DTOs)
// =====================================================================

#[derive(Serialize, utoipa::ToSchema)]
pub struct MetadataResponse {
    pub status: &'static str,
    pub message: &'static str,
    pub version: &'static str,
    pub engine: &'static str,
    pub movie_count: usize,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct HealthResponse {
    pub status: &'static str,
    pub movie_count: usize,
    pub version: &'static str,
    pub app_version: &'static str,
    pub mode: &'static str,
    pub timestamp: String,
    pub serving_tier: &'static str,
    pub tier_selection_reason: &'static str,
    pub uptime_seconds: u64,
}

#[derive(Deserialize, Debug, Default, Clone, utoipa::ToSchema)]
pub struct RecQueryParams {
    pub n: Option<usize>,
    pub top_k: Option<usize>,
    pub k: Option<usize>,
    #[allow(dead_code)]
    pub limit: Option<usize>,
    #[allow(dead_code)]
    pub explain: Option<String>,
    pub pretty: Option<String>,
}

#[derive(Deserialize, Debug, Default, utoipa::ToSchema)]
pub struct PostRecRequest {
    pub movie_id: Option<i64>,
    pub id: Option<i64>,
    pub user_id: Option<i64>,
    pub vector: Option<Vec<f32>>,
    pub n: Option<usize>,
    pub top_k: Option<usize>,
    pub limit: Option<usize>,
    pub pretty: Option<bool>,
}

#[derive(Serialize, Clone, utoipa::ToSchema)]
pub struct CandidateMovie {
    pub id: i64,
    pub title: String,
    pub score: f32,
    pub similarity_score: f32,
    pub genres: Vec<String>,
    pub poster_path: Option<String>,
    pub overview: Option<String>,
    pub vote_average: f64,
    #[serde(default)]
    pub trailer_key: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub retrieval_stage: Option<String>,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct RecommendationResponse {
    pub status: &'static str,
    pub request_id: String,
    pub query_id: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub query_movie: Option<MovieMetadata>,
    pub recommendations: Vec<CandidateMovie>,
    pub results: Vec<CandidateMovie>,
    pub latency_ms: f64,
}

#[derive(Deserialize, Debug, Default, utoipa::ToSchema)]
pub struct SearchQueryParams {
    pub q: Option<String>,
    pub query: Option<String>,
    pub limit: Option<usize>,
    pub top_k: Option<usize>,
    pub n: Option<usize>,
}

#[derive(Deserialize, Debug, Default, utoipa::ToSchema)]
pub struct PostSearchRequest {
    pub query: Option<String>,
    pub q: Option<String>,
    pub limit: Option<usize>,
    pub top_k: Option<usize>,
    pub n: Option<usize>,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct SearchEnvelopeResponse {
    pub query: String,
    pub results: Vec<MovieSearchResult>,
    pub total: usize,
}

#[derive(Deserialize, Debug, Default, utoipa::ToSchema)]
pub struct CatalogQueryParams {
    pub offset: Option<usize>,
    pub limit: Option<usize>,
    pub n: Option<usize>,
    pub top_k: Option<usize>,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct CatalogResponse {
    pub movies: Vec<MovieMetadata>,
    pub results: Vec<MovieMetadata>,
    pub total: usize,
    pub offset: usize,
    pub limit: usize,
    pub query: &'static str,
}

#[derive(Deserialize, Debug, utoipa::ToSchema)]
pub struct EventPayload {
    #[schema(value_type = Option<Object>)]
    pub user_id: Option<serde_json::Value>,
    #[schema(value_type = Option<Object>)]
    pub movie_id: Option<serde_json::Value>,
    pub event_type: Option<String>,
    #[schema(value_type = Option<Object>)]
    pub timestamp: Option<serde_json::Value>,
    #[allow(dead_code)]
    pub rating: Option<f64>,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct EventResponse {
    pub status: &'static str,
    pub message: &'static str,
    pub event_id: String,
    pub event_path: &'static str,
    pub event_store: &'static str,
    pub durable: bool,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct BehaviorFeaturesResponse {
    pub total_ratings: usize,
    pub avg_rating: f64,
    pub click_count: usize,
    pub view_count: usize,
    pub favorite_genre: &'static str,
    pub user_id: String,
    pub status: &'static str,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct PlatformStatusResponse {
    pub status: &'static str,
    pub tenant_id: &'static str,
    pub catalog_id: &'static str,
    pub movie_count: usize,
    #[schema(value_type = Object)]
    pub event_store: serde_json::Value,
    #[schema(value_type = Object)]
    pub ranker: serde_json::Value,
    pub capabilities: Vec<&'static str>,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct PlatformReadinessResponse {
    pub status: &'static str,
    pub strict: bool,
    pub tenant_id: &'static str,
    pub catalog_id: &'static str,
    pub generated_at: String,
    pub k: usize,
    #[schema(value_type = Object)]
    pub app: serde_json::Value,
    #[schema(value_type = Object)]
    pub summary: serde_json::Value,
    #[schema(value_type = Vec<Object>)]
    pub components: Vec<serde_json::Value>,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct ArtifactHealthResponse {
    pub generated_at: String,
    pub status: &'static str,
    pub run_id: &'static str,
    pub run_date: &'static str,
    pub model_name: &'static str,
    #[schema(value_type = Object)]
    pub row_counts: serde_json::Value,
    #[schema(value_type = Object)]
    pub checks: serde_json::Value,
    #[schema(value_type = Object)]
    pub semantic_summary: serde_json::Value,
    pub recommendations: Vec<&'static str>,
    pub errors: Vec<&'static str>,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct SemanticBenchmarkResponse {
    pub generated_at: String,
    pub status: &'static str,
    pub case_count: usize,
    pub evaluated_case_count: usize,
    pub k: usize,
    pub reason: &'static str,
    #[schema(value_type = Object)]
    pub metrics: serde_json::Value,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct SloResponse {
    pub generated_at: String,
    pub window_seconds: usize,
    pub total_requests: usize,
    pub error_rate: f64,
    pub p95_latency_ms: f64,
    pub p99_latency_ms: f64,
    pub uptime_seconds: u64,
    pub status: &'static str,
    #[schema(value_type = Object)]
    pub routes: serde_json::Value,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct VideoCacheStatusResponse {
    pub youtube_id: String,
    pub cached: bool,
}

#[derive(Deserialize, Serialize, Debug, Clone, Default, utoipa::ToSchema)]
pub struct AuthRequest {
    #[serde(default)]
    pub username: Option<String>,
    #[serde(default)]
    pub password: Option<String>,
}

#[derive(Serialize, Debug, Clone, utoipa::ToSchema)]
pub struct AuthResponse {
    pub status: &'static str,
    pub token: &'static str,
    pub access_token: &'static str,
    pub token_type: &'static str,
    pub user: String,
    pub username: String,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct GenericStatusResponse {
    pub status: &'static str,
    pub message: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub movie_count: Option<usize>,
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct ErrorResponse {
    pub error: &'static str,
    pub status: &'static str,
    pub detail: String,
}
