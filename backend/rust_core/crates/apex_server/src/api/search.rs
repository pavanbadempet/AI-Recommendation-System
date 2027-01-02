//! Lexical and semantic movie search handlers.

use axum::{
    extract::{Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use std::sync::Arc;
use std::time::Instant;

use super::common::{record_metric, ErrorResponse, PostSearchRequest, SearchEnvelopeResponse, SearchQueryParams};
use crate::state::AppState;

/// GET /v1/search
pub async fn get_search_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<SearchQueryParams>,
) -> Response {
    let t0 = Instant::now();
    let query_text = params.q.or(params.query).unwrap_or_default();
    let limit = params.limit.or(params.top_k).or(params.n).unwrap_or(20);

    let results = state.catalog.search(&query_text, limit);
    record_metric(&state, t0, false);
    (
        StatusCode::OK,
        Json(SearchEnvelopeResponse {
            query: query_text,
            results,
            total: state.vector_store.num_movies,
        }),
    )
        .into_response()
}

/// GET /v1/search/ai
pub async fn get_ai_search_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<SearchQueryParams>,
) -> Response {
    let query_text = match params.q.or(params.query) {
        Some(q) => {
            if q.is_empty() {
                return (
                    StatusCode::UNPROCESSABLE_ENTITY,
                    Json(ErrorResponse {
                        error: "Query cannot be empty",
                        status: "unprocessable_entity",
                        detail: "Search query 'q' must be at least 1 character".to_string(),
                    }),
                )
                    .into_response();
            }
            q
        }
        None => {
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Missing required query parameter",
                    status: "unprocessable_entity",
                    detail: "Field 'q' is required".to_string(),
                }),
            )
                .into_response();
        }
    };

    let limit = params.limit.or(params.top_k).or(params.n).unwrap_or(10);
    if limit == 0 {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Invalid limit",
                status: "unprocessable_entity",
                detail: "Limit must be >= 1".to_string(),
            }),
        )
            .into_response();
    }
    if limit > 100 {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Limit exceeded",
                status: "unprocessable_entity",
                detail: "Limit must be <= 100".to_string(),
            }),
        )
            .into_response();
    }

    let results = state.catalog.search(&query_text, limit);
    (StatusCode::OK, Json(results)).into_response()
}

/// POST /v1/search
pub async fn post_search_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<PostSearchRequest>,
) -> Response {
    let query_text = payload.query.or(payload.q).unwrap_or_default();
    let limit = payload.limit.or(payload.top_k).or(payload.n).unwrap_or(20);

    let results = state.catalog.search(&query_text, limit);
    (
        StatusCode::OK,
        Json(SearchEnvelopeResponse {
            query: query_text,
            results,
            total: state.vector_store.num_movies,
        }),
    )
        .into_response()
}
