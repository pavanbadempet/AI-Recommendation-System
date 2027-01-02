//! Root metadata and health probe handlers.

use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use std::sync::Arc;
use std::time::Instant;

use super::common::{current_rfc3339, record_metric, HealthResponse, MetadataResponse};
use crate::state::AppState;

/// GET /
pub async fn root_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    let wants_json = headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|a| {
            (a.contains("application/json") || a.contains("text/json"))
                && !a.contains("text/html")
                && !a.contains("*/*")
        });

    if !wants_json {
        let static_candidates = [
            std::env::var("STATIC_DIR").ok().unwrap_or_default(),
            "/app/dist".to_string(),
            "frontend/dist".to_string(),
            "../frontend/dist".to_string(),
            "../../frontend/dist".to_string(),
            "/app/frontend/dist".to_string(),
            "./dist".to_string(),
            "backend/static".to_string(),
            "../static".to_string(),
        ];
        for candidate in &static_candidates {
            if !candidate.is_empty() {
                let p = std::path::PathBuf::from(candidate).join("index.html");
                if p.is_file() {
                    if let Ok(content) = std::fs::read_to_string(&p) {
                        return (
                            StatusCode::OK,
                            [
                                (header::CONTENT_TYPE, "text/html; charset=utf-8"),
                                (header::CACHE_CONTROL, "public, max-age=0, must-revalidate"),
                            ],
                            content,
                        )
                            .into_response();
                    }
                }
            }
        }
    }

    Json(MetadataResponse {
        status: "online",
        message: "Welcome to the Pure Rust APEX Recommendation Engine Gateway.",
        version: "2.0.0-rust",
        engine: "Axum + Tokio Native Rust Core",
        movie_count: state.vector_store.num_movies,
    })
    .into_response()
}

/// GET /health
pub async fn health_handler(State(state): State<Arc<AppState>>) -> Json<HealthResponse> {
    let t0 = Instant::now();
    let now_iso = current_rfc3339();
    let uptime = state.start_time.elapsed().as_secs();
    record_metric(&state, t0, false);
    Json(HealthResponse {
        status: "healthy",
        movie_count: state.vector_store.num_movies,
        version: "2.0.0-rust",
        app_version: "2.0.0-rust",
        mode: "pure-rust-native",
        timestamp: now_iso,
        serving_tier: "pure-rust-native",
        tier_selection_reason: "Axum + Tokio SIMD Native Serving",
        uptime_seconds: uptime,
    })
}
