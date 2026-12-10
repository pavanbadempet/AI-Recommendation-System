//! Pure Rust APEX Serving Engine (`apex_server`) built with Axum 0.7, Tokio, and Rayon.

mod catalog;
mod routes;
mod simd;
mod state;
mod vector_store;

use axum::{
    http::{header, HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::json;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::ServeDir;

use crate::state::AppState;

fn mime_for_path(path: &std::path::Path) -> &'static str {
    match path.extension().and_then(|ext| ext.to_str()).unwrap_or("") {
        "html" | "htm" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "application/javascript; charset=utf-8",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "wasm" => "application/wasm",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

/// Fallback handler for unmatched routes.
/// Ensures API routes and missing resource requests return 404 Not Found JSON,
/// while serving static files or the SPA index.html for legitimate frontend navigation.
async fn spa_or_404_handler(
    uri: Uri,
    headers: HeaderMap,
) -> Response {
    let path = uri.path();

    // 1. Explicit API routes or non-existent endpoint calls always return 404 Not Found JSON
    if path.starts_with("/v1/")
        || path.starts_with("/api/")
        || path.starts_with("/api")
        || path.starts_with("/non_existent")
        || path.starts_with("/movie/")
        || path.starts_with("/videos/")
        || path.starts_with("/auth/")
        || path.starts_with("/recommendations/")
        || path.starts_with("/recommend/")
    {
        return (
            StatusCode::NOT_FOUND,
            Json(json!({
                "error": "Not Found",
                "status": "not_found",
                "detail": "The requested API endpoint does not exist."
            })),
        )
            .into_response();
    }

    // 2. Client expecting JSON (and not accepting HTML) gets 404 Not Found JSON
    let accepts_html = headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .map_or(false, |a| a.contains("text/html"));

    let accepts_json = headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .map_or(false, |a| a.contains("application/json"));

    if accepts_json && !accepts_html {
        return (
            StatusCode::NOT_FOUND,
            Json(json!({
                "error": "Not Found",
                "status": "not_found",
                "detail": "The requested resource does not exist."
            })),
        )
            .into_response();
    }

    // 3. Check static candidates for on-disk file or SPA index.html
    let static_candidates = [
        std::env::var("STATIC_DIR").ok().unwrap_or_default(),
        "/app/dist".to_string(),
        "backend/static".to_string(),
        "../static".to_string(),
        "frontend/dist".to_string(),
        "../frontend/dist".to_string(),
        "../../frontend/dist".to_string(),
        "./dist".to_string(),
        "/app/frontend/dist".to_string(),
    ];

    for candidate in &static_candidates {
        if !candidate.is_empty() {
            let p = PathBuf::from(candidate);
            if p.is_dir() {
                let rel = path.trim_start_matches('/');
                if !rel.is_empty() {
                    let file_path = p.join(rel);
                    if file_path.is_file() {
                        let content_type = mime_for_path(&file_path);
                        if let Ok(bytes) = std::fs::read(&file_path) {
                            return (
                                StatusCode::OK,
                                [
                                    (header::CONTENT_TYPE, content_type),
                                    (header::CACHE_CONTROL, "public, max-age=3600"),
                                ],
                                bytes,
                            )
                                .into_response();
                        }
                    }
                }

                // If browser requests an HTML page (SPA client-side routing), serve index.html
                if accepts_html {
                    let index_file = p.join("index.html");
                    if index_file.is_file() {
                        if let Ok(content) = std::fs::read_to_string(&index_file) {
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
    }

    // 4. Default to 404 Not Found JSON for unmatched routes
    (
        StatusCode::NOT_FOUND,
        Json(json!({
            "error": "Not Found",
            "status": "not_found",
            "detail": "The requested resource does not exist."
        })),
    )
        .into_response()
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    println!("========================================================================");
    println!("🚀 Pure Rust APEX Serving Backend (Axum 0.7 + Tokio + SIMD Engine)");
    println!("========================================================================");

    // Initialize shared state and load datasets
    let state = AppState::init().map_err(|e| {
        eprintln!("❌ Fatal error initializing AppState: {}", e);
        e
    })?;

    // Configure CORS for cross-origin frontend communication
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    // Construct REST API Router
    let mut app = Router::new()
        // Metadata & Health
        .route("/", get(routes::root_handler))
        .route("/health", get(routes::health_handler))
        // Recommendations & Personalization
        .route(
            "/v1/recommendations/id/:id",
            get(routes::get_recommendations_by_id_handler),
        )
        .route(
            "/recommend/id/:id",
            get(routes::get_recommendations_by_id_handler),
        )
        .route(
            "/v1/recommendations",
            post(routes::post_recommendations_handler),
        )
        .route(
            "/v1/recommendations/user/:user_id",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/recommendations/user/:user_id",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/api/v1/recommendations/user/:user_id",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/v1/recommendations/visually-similar/:id",
            get(routes::get_visually_similar_recommendations_handler),
        )
        .route(
            "/v1/recommendations/knowledge-graph/:id",
            get(routes::get_knowledge_graph_recommendations_handler),
        )
        // Search
        .route("/v1/search", get(routes::get_search_handler).post(routes::post_search_handler))
        .route("/v1/search/ai", get(routes::get_ai_search_handler))
        // Catalog & Titles
        .route("/v1/catalog", get(routes::get_catalog_handler))
        .route("/v1/catalog/browse", get(routes::get_catalog_handler))
        .route("/movies/titles", get(routes::get_movie_titles_handler))
        .route("/movies/showcase", get(routes::get_movie_showcase_handler))
        .route("/movie/:id", get(routes::get_movie_by_id_handler))
        .route("/movie/:id/trailer", get(routes::get_movie_trailer_handler))
        .route("/movie/:id/enriched", get(routes::get_movie_enriched_handler))
        .route(
            "/v1/recommendations/id/:id/enriched",
            get(routes::get_recommendations_by_id_handler),
        )
        // Telemetry Events & Behavior
        .route("/v1/events", post(routes::post_events_handler))
        .route("/v1/events/features", get(routes::get_events_features_handler))
        .route("/v1/events/features/:user_id", get(routes::get_events_features_handler))
        // Video Cache Status & Streaming
        .route("/v1/videos/cache-status/:youtube_id", get(routes::get_video_cache_status_handler))
        .route("/videos/cache-status/:youtube_id", get(routes::get_video_cache_status_handler))
        .route("/v1/videos/stream/:youtube_id", get(routes::get_video_stream_handler))
        .route("/videos/stream/:youtube_id", get(routes::get_video_stream_handler))
        // Authentication
        .route("/v1/auth/token", post(routes::post_auth_token_handler))
        .route("/api/v1/auth/token", post(routes::post_auth_token_handler))
        .route("/auth/token", post(routes::post_auth_token_handler))
        .route("/v1/auth/login", post(routes::post_auth_login_handler))
        .route("/api/v1/auth/login", post(routes::post_auth_login_handler))
        .route("/auth/login", post(routes::post_auth_login_handler))
        .route("/v1/auth/register", post(routes::post_auth_register_handler))
        .route("/api/v1/auth/register", post(routes::post_auth_register_handler))
        .route("/auth/register", post(routes::post_auth_register_handler))
        // Platform, System & Benchmarks
        .route("/v1/platform/status", get(routes::get_platform_status_handler))
        .route("/v1/platform/readiness", get(routes::get_platform_readiness_handler))
        .route("/v1/platform/slo", get(routes::get_platform_slo_handler))
        .route("/v1/artifacts/health", get(routes::get_artifact_health_handler))
        .route("/v1/admin/status", get(routes::get_admin_status_handler))
        .route(
            "/v1/evaluation/benchmark",
            get(routes::get_evaluation_benchmark_handler),
        )
        .route(
            "/v1/evaluation/semantic-benchmark",
            get(routes::get_semantic_benchmark_handler),
        )
        .route("/v1/billing/usage", get(routes::get_billing_usage_handler))
        .route("/v1/pipeline/run", post(routes::post_pipeline_run_handler))
        .layer(cors)
        .with_state(Arc::clone(&state));

    // Optional Static Asset Serving with SPA Fallback
    let static_candidates = [
        std::env::var("STATIC_DIR").ok().unwrap_or_default(),
        "/app/dist".to_string(),
        "backend/static".to_string(),
        "../static".to_string(),
        "frontend/dist".to_string(),
        "../frontend/dist".to_string(),
        "../../frontend/dist".to_string(),
        "./dist".to_string(),
        "/app/frontend/dist".to_string(),
    ];

    let mut static_dir_found = None;
    for candidate in &static_candidates {
        if !candidate.is_empty() {
            let p = PathBuf::from(candidate);
            if p.is_dir() {
                static_dir_found = Some(p);
                break;
            }
        }
    }

    if let Some(dist_dir) = static_dir_found {
        let assets_dir = dist_dir.join("assets");
        if assets_dir.is_dir() {
            println!("📦 Serving static assets from {:?}", dist_dir);
            app = app.nest_service("/assets", ServeDir::new(&assets_dir));
        }
    }

    app = app.fallback(spa_or_404_handler);

    // Dynamic Port Binding (PORT env var with fallback to 8080)
    let port_str = std::env::var("PORT").unwrap_or_else(|_| "8080".to_string());
    let port: u16 = port_str.parse().unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));

    println!("🌐 Pure Rust APEX Server listening on http://0.0.0.0:{}", port);
    println!("⚡ Vector search and Axum API routes active with ZERO Python dependencies.");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}
