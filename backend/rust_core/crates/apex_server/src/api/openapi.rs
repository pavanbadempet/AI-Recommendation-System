//! Compile-time OpenAPI 3.1 specification emitted directly from Rust DTOs.

use axum::{
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use std::sync::LazyLock;
use utoipa::{
    openapi::{
        path::{OperationBuilder, PathItemBuilder},
        request_body::RequestBodyBuilder,
        response::ResponseBuilder,
        ContentBuilder, Ref, RefOr,
    },
    OpenApi,
};

use super::catalog::TrailerResponse;
use super::common::{
    ArtifactHealthResponse, AuthRequest, AuthResponse, BehaviorFeaturesResponse, CandidateMovie,
    CatalogQueryParams, CatalogResponse, ErrorResponse, EventPayload, EventResponse,
    GenericStatusResponse, HealthResponse, MetadataResponse, PlatformReadinessResponse,
    PlatformStatusResponse, PostRecRequest, PostSearchRequest, RecQueryParams,
    RecommendationResponse, SearchEnvelopeResponse, SearchQueryParams, SemanticBenchmarkResponse,
    SloResponse, VideoCacheStatusResponse,
};
use crate::catalog::{MovieMetadata, MovieSearchResult, MovieTitleEntry};

#[derive(OpenApi)]
#[openapi(
    info(
        title = "APEX Pure-Rust Recommendation API",
        version = env!("CARGO_PKG_VERSION"),
        description = "OpenAPI 3.1 specification derived directly from apex_server Rust DTOs."
    ),
    components(schemas(
        MetadataResponse,
        HealthResponse,
        RecQueryParams,
        PostRecRequest,
        CandidateMovie,
        RecommendationResponse,
        SearchQueryParams,
        PostSearchRequest,
        SearchEnvelopeResponse,
        CatalogQueryParams,
        CatalogResponse,
        EventPayload,
        EventResponse,
        BehaviorFeaturesResponse,
        PlatformStatusResponse,
        PlatformReadinessResponse,
        ArtifactHealthResponse,
        SemanticBenchmarkResponse,
        SloResponse,
        VideoCacheStatusResponse,
        AuthRequest,
        AuthResponse,
        GenericStatusResponse,
        ErrorResponse,
        TrailerResponse,
        MovieMetadata,
        MovieTitleEntry,
        MovieSearchResult,
    ))
)]
struct ApexApiDoc;

fn schema_ref(name: &str) -> RefOr<utoipa::openapi::schema::Schema> {
    RefOr::Ref(Ref::from_schema_name(name))
}

fn json_response(description: &str, schema_name: &str) -> utoipa::openapi::response::Response {
    ResponseBuilder::new()
        .description(description)
        .content(
            "application/json",
            ContentBuilder::new().schema(Some(schema_ref(schema_name))).build(),
        )
        .build()
}

fn get_op(tag: &str, summary: &str, ok_schema: &str) -> utoipa::openapi::path::Operation {
    OperationBuilder::new()
        .tag(tag)
        .summary(Some(summary))
        .response("200", json_response("Success", ok_schema))
        .build()
}

fn post_op(
    tag: &str,
    summary: &str,
    req_schema: &str,
    ok_schema: &str,
) -> utoipa::openapi::path::Operation {
    OperationBuilder::new()
        .tag(tag)
        .summary(Some(summary))
        .request_body(Some(
            RequestBodyBuilder::new()
                .required(Some(utoipa::openapi::Required::True))
                .content(
                    "application/json",
                    ContentBuilder::new().schema(Some(schema_ref(req_schema))).build(),
                )
                .build(),
        ))
        .response("200", json_response("Success", ok_schema))
        .build()
}

pub fn build_openapi_spec() -> utoipa::openapi::OpenApi {
    let mut doc = ApexApiDoc::openapi();

    let get_routes: &[(&str, &str, &str, &str)] = &[
        ("/", "Health", "Root server metadata", "MetadataResponse"),
        ("/health", "Health", "Liveness and serving tier probe", "HealthResponse"),
        ("/v1/recommendations/id/{id}", "Recommendations", "Hybrid reranked recommendations by movie ID", "RecommendationResponse"),
        ("/recommend/id/{id}", "Recommendations", "Legacy alias for movie ID recommendations", "RecommendationResponse"),
        ("/v1/recommendations/user/{user_id}", "Recommendations", "Personalized recommendations for a user", "CandidateMovie"),
        ("/v1/recommendations/visually-similar/{id}", "Recommendations", "Visually similar recommendations", "RecommendationResponse"),
        ("/v1/recommendations/knowledge-graph/{id}", "Recommendations", "Knowledge-graph neighborhood recommendations", "RecommendationResponse"),
        ("/v1/search", "Search", "Lexical movie catalog search", "SearchEnvelopeResponse"),
        ("/v1/search/ai", "Search", "Semantic vector search", "SearchEnvelopeResponse"),
        ("/v1/catalog", "Catalog", "Paginated movie catalog", "CatalogResponse"),
        ("/v1/catalog/browse", "Catalog", "Browse paginated movie catalog", "CatalogResponse"),
        ("/movies/titles", "Catalog", "Autocomplete movie titles", "MovieTitleEntry"),
        ("/movies/showcase", "Catalog", "Featured showcase movies", "MovieMetadata"),
        ("/movie/{id}", "Catalog", "Movie metadata by ID", "MovieMetadata"),
        ("/movie/{id}/trailer", "Catalog", "Resolve YouTube trailer key for a movie", "TrailerResponse"),
        ("/movie/{id}/enriched", "Catalog", "Enriched movie metadata and trailer", "MovieMetadata"),
        ("/v1/events/features", "Events", "Aggregated live behavioral features", "BehaviorFeaturesResponse"),
        ("/v1/events/features/{user_id}", "Events", "User-scoped live behavioral features", "BehaviorFeaturesResponse"),
        ("/v1/videos/cache-status/{youtube_id}", "Videos", "Cached trailer status", "VideoCacheStatusResponse"),
        ("/v1/platform/status", "Platform", "Platform status summary", "PlatformStatusResponse"),
        ("/v1/platform/readiness", "Platform", "Strict readiness report", "PlatformReadinessResponse"),
        ("/v1/platform/slo", "Platform", "Live latency and error SLO telemetry", "SloResponse"),
        ("/v1/artifacts/health", "Platform", "Model artifact health report", "ArtifactHealthResponse"),
        ("/v1/admin/status", "Platform", "Admin cluster status", "GenericStatusResponse"),
        ("/v1/evaluation/benchmark", "Evaluation", "Offline evaluation benchmark status", "GenericStatusResponse"),
        ("/v1/evaluation/semantic-benchmark", "Evaluation", "Semantic twin benchmark report", "SemanticBenchmarkResponse"),
        ("/v1/billing/usage", "Platform", "API usage summary", "GenericStatusResponse"),
    ];

    for &(path, tag, summary, schema) in get_routes {
        let mut item = PathItemBuilder::new().build();
        item.get = Some(get_op(tag, summary, schema));
        doc.paths.paths.insert(path.to_string(), item);
    }

    let post_routes: &[(&str, &str, &str, &str, &str)] = &[
        ("/v1/recommendations", "Recommendations", "Hybrid recommendations from ID or vector", "PostRecRequest", "RecommendationResponse"),
        ("/v1/search", "Search", "Lexical movie catalog search (POST)", "PostSearchRequest", "SearchEnvelopeResponse"),
        ("/v1/events", "Events", "Ingest behavioral telemetry event", "EventPayload", "EventResponse"),
        ("/v1/auth/token", "Auth", "Issue session access token", "AuthRequest", "AuthResponse"),
        ("/v1/auth/login", "Auth", "Authenticate user session", "AuthRequest", "AuthResponse"),
        ("/v1/auth/register", "Auth", "Register user account", "AuthRequest", "AuthResponse"),
        ("/v1/pipeline/run", "Platform", "Trigger inference pipeline", "GenericStatusResponse", "GenericStatusResponse"),
    ];

    for &(path, tag, summary, req_schema, ok_schema) in post_routes {
        let entry = doc
            .paths
            .paths
            .entry(path.to_string())
            .or_insert_with(|| PathItemBuilder::new().build());
        entry.post = Some(post_op(tag, summary, req_schema, ok_schema));
    }

    doc
}

static CACHED_SPEC: LazyLock<serde_json::Value> = LazyLock::new(|| {
    serde_json::to_value(build_openapi_spec()).unwrap_or_else(|_| serde_json::json!({}))
});

/// GET /openapi.json and GET /v1/openapi.json
pub async fn get_openapi_spec_handler() -> Response {
    (
        StatusCode::OK,
        [(header::CACHE_CONTROL, "public, max-age=3600")],
        Json(CACHED_SPEC.clone()),
    )
        .into_response()
}
