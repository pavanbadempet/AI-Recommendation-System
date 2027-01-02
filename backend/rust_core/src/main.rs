//! Pure Rust APEX Serving Engine (`apex_server`) built with Axum 0.8, Tokio, and Rayon.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

mod catalog;
mod routes;
mod simd;
mod state;
mod vector_store;

use axum::{
    http::{header, HeaderMap, HeaderValue, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::json;
use std::net::SocketAddr;
use std::path::{Component, Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};
use tower_http::services::ServeDir;
use tower_http::set_header::SetResponseHeaderLayer;
use tower_http::timeout::TimeoutLayer;
use tower_http::trace::TraceLayer;

use crate::state::AppState;

const MAX_REQUEST_BODY_BYTES: usize = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_SECS: u64 = 30;

fn resolve_static_dir() -> Option<PathBuf> {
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

    static_candidates
        .into_iter()
        .filter(|candidate| !candidate.is_empty())
        .map(PathBuf::from)
        .find(|path| path.is_dir())
}

fn is_safe_relative_path(rel: &str) -> bool {
    !rel.is_empty()
        && !Path::new(rel)
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::Prefix(_) | Component::RootDir))
}

fn init_tracing() {
    let filter = tracing_subscriber::EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info,tower_http=info"));
    let use_json = std::env::var("LOG_FORMAT")
        .map(|v| v.eq_ignore_ascii_case("json"))
        .unwrap_or(false)
        || std::env::var("ENVIRONMENT")
            .map(|v| v.eq_ignore_ascii_case("production"))
            .unwrap_or(false);

    if use_json {
        let _ = tracing_subscriber::fmt()
            .json()
            .with_env_filter(filter)
            .try_init();
    } else {
        let _ = tracing_subscriber::fmt()
            .compact()
            .with_env_filter(filter)
            .try_init();
    }
}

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
        .is_some_and(|a| a.contains("text/html"));

    let accepts_json = headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|a| a.contains("application/json"));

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

    // 3. Check static directory for on-disk file or SPA index.html (async IO + traversal guard)
    if let Some(dist_dir) = resolve_static_dir() {
        let rel = path.trim_start_matches('/');
        if is_safe_relative_path(rel) {
            let file_path = dist_dir.join(rel);
            if let Ok(meta) = tokio::fs::metadata(&file_path).await {
                if meta.is_file() {
                    if let Ok(bytes) = tokio::fs::read(&file_path).await {
                        let content_type = mime_for_path(&file_path);
                        let cache_control = if rel.starts_with("assets/") {
                            "public, max-age=31536000, immutable"
                        } else {
                            "public, max-age=3600"
                        };
                        return (
                            StatusCode::OK,
                            [
                                (header::CONTENT_TYPE, content_type),
                                (header::CACHE_CONTROL, cache_control),
                            ],
                            bytes,
                        )
                            .into_response();
                    }
                }
            }
        }

        // If browser requests an HTML page (SPA client-side routing), serve index.html
        if accepts_html {
            let index_file = dist_dir.join("index.html");
            if let Ok(content) = tokio::fs::read_to_string(&index_file).await {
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

fn build_app(state: Arc<AppState>) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let mut app = Router::new()
        // Metadata & Health
        .route("/", get(routes::root_handler))
        .route("/health", get(routes::health_handler))
        // Recommendations & Personalization
        .route(
            "/v1/recommendations/id/{id}",
            get(routes::get_recommendations_by_id_handler),
        )
        .route(
            "/recommend/id/{id}",
            get(routes::get_recommendations_by_id_handler),
        )
        .route(
            "/v1/recommendations",
            post(routes::post_recommendations_handler),
        )
        .route(
            "/v1/recommendations/user/{user_id}",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/recommendations/user/{user_id}",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/api/v1/recommendations/user/{user_id}",
            get(routes::get_user_recommendations_handler),
        )
        .route(
            "/v1/recommendations/visually-similar/{id}",
            get(routes::get_visually_similar_recommendations_handler),
        )
        .route(
            "/v1/recommendations/knowledge-graph/{id}",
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
        .route("/movie/{id}", get(routes::get_movie_by_id_handler))
        .route("/movie/{id}/trailer", get(routes::get_movie_trailer_handler))
        .route("/movie/{id}/enriched", get(routes::get_movie_enriched_handler))
        .route(
            "/v1/recommendations/id/{id}/enriched",
            get(routes::get_recommendations_by_id_handler),
        )
        // Telemetry Events & Behavior
        .route("/v1/events", post(routes::post_events_handler))
        .route("/v1/events/features", get(routes::get_events_features_handler))
        .route("/v1/events/features/{user_id}", get(routes::get_events_features_handler))
        // Video Cache Status & Streaming
        .route("/v1/videos/cache-status/{youtube_id}", get(routes::get_video_cache_status_handler))
        .route("/videos/cache-status/{youtube_id}", get(routes::get_video_cache_status_handler))
        .route("/v1/videos/stream/{youtube_id}", get(routes::get_video_stream_handler))
        .route("/videos/stream/{youtube_id}", get(routes::get_video_stream_handler))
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
        .with_state(Arc::clone(&state));

    if let Some(dist_dir) = resolve_static_dir() {
        let assets_dir = dist_dir.join("assets");
        if assets_dir.is_dir() {
            tracing::info!(static_dir = ?dist_dir, "serving static assets");
            let immutable_assets = Router::new()
                .fallback_service(ServeDir::new(&assets_dir))
                .layer(SetResponseHeaderLayer::if_not_present(
                    header::CACHE_CONTROL,
                    HeaderValue::from_static("public, max-age=31536000, immutable"),
                ));
            app = app.nest("/assets", immutable_assets);
        }
    }

    app.fallback(spa_or_404_handler)
        .layer(RequestBodyLimitLayer::new(MAX_REQUEST_BODY_BYTES))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            Duration::from_secs(REQUEST_TIMEOUT_SECS),
        ))
        .layer(CompressionLayer::new())
        .layer(SetResponseHeaderLayer::if_not_present(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::REFERRER_POLICY,
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    init_tracing();
    tracing::info!("starting pure Rust APEX serving backend (Axum 0.8 + Tokio + Rayon + mimalloc)");

    // Initialize shared state and load datasets
    let state = AppState::init().map_err(|e| {
        tracing::error!(error = %e, "fatal error initializing AppState");
        e
    })?;

    let app = build_app(state);

    // Dynamic Port Binding (PORT env var with fallback to 8080)
    let port_str = std::env::var("PORT").unwrap_or_else(|_| "8080".to_string());
    let port: u16 = port_str.parse().unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));

    tracing::info!(%addr, "Pure Rust APEX Server listening (zero Python dependencies)");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn spawn_test_server() -> (SocketAddr, tokio::task::JoinHandle<()>) {
        let state = AppState::init().expect("AppState init");
        let app = build_app(state);
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
            .await
            .expect("bind loopback");
        let addr = listener.local_addr().expect("local addr");
        let handle = tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });
        (addr, handle)
    }

    #[tokio::test]
    async fn middleware_sets_request_id_security_headers_and_compression() {
        let (addr, handle) = spawn_test_server().await;
        let client = reqwest::Client::new();

        let res = client
            .get(format!("http://{}/v1/recommendations/id/550?n=5", addr))
            .header(header::ACCEPT_ENCODING, "br, gzip")
            .send()
            .await
            .expect("send request");

        assert_eq!(res.status(), reqwest::StatusCode::OK);
        assert!(res.headers().contains_key("x-request-id"));
        assert_eq!(
            res.headers().get(header::X_CONTENT_TYPE_OPTIONS).and_then(|v| v.to_str().ok()),
            Some("nosniff")
        );
        assert_eq!(
            res.headers().get(header::REFERRER_POLICY).and_then(|v| v.to_str().ok()),
            Some("strict-origin-when-cross-origin")
        );
        let encoding = res
            .headers()
            .get(header::CONTENT_ENCODING)
            .and_then(|v| v.to_str().ok());
        assert!(
            matches!(encoding, Some("br") | Some("gzip")),
            "expected br or gzip encoding, got {:?}",
            encoding
        );

        handle.abort();
    }

    #[tokio::test]
    async fn middleware_propagates_incoming_request_id_and_returns_404_json() {
        let (addr, handle) = spawn_test_server().await;
        let client = reqwest::Client::new();

        let res = client
            .get(format!("http://{}/v1/nonexistent-route", addr))
            .header("x-request-id", "lo-trace-123")
            .send()
            .await
            .expect("send 404 request");

        assert_eq!(res.status(), reqwest::StatusCode::NOT_FOUND);
        assert_eq!(
            res.headers().get("x-request-id").and_then(|v| v.to_str().ok()),
            Some("lo-trace-123")
        );
        let body: serde_json::Value = res.json().await.expect("json error body");
        assert_eq!(body["status"], "not_found");

        handle.abort();
    }

    #[test]
    fn path_traversal_guard_rejects_parent_segments() {
        assert!(is_safe_relative_path("assets/index.js"));
        assert!(!is_safe_relative_path(""));
        assert!(!is_safe_relative_path("../secret.txt"));
        assert!(!is_safe_relative_path("assets/../../etc/passwd"));
    }

    #[tokio::test]
    async fn middleware_rejects_oversized_body_with_413() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let (addr, handle) = spawn_test_server().await;
        let mut stream = tokio::net::TcpStream::connect(addr)
            .await
            .expect("connect test server");
        let req = format!(
            "POST /v1/events HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            MAX_REQUEST_BODY_BYTES + 1024
        );
        stream.write_all(req.as_bytes()).await.expect("write headers");

        let mut resp = Vec::new();
        stream.read_to_end(&mut resp).await.expect("read 413 response");
        let text = String::from_utf8_lossy(&resp);
        assert!(
            text.starts_with("HTTP/1.1 413"),
            "expected HTTP/1.1 413, got: {}",
            text.lines().next().unwrap_or("")
        );
        handle.abort();
    }
}
