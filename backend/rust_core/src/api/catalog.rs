//! Catalog browsing, movie detail, showcase, and trailer resolution handlers.

use axum::{
    extract::{Path as AxumPath, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::time::Instant;

use super::common::{record_metric, CatalogQueryParams, CatalogResponse, ErrorResponse};
use crate::catalog::{MovieMetadata, MovieTitleEntry};
use crate::state::AppState;

/// GET /v1/catalog and GET /v1/catalog/browse
pub async fn get_catalog_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<CatalogQueryParams>,
) -> Json<CatalogResponse> {
    let t0 = Instant::now();
    let total = state.catalog.movies.len();
    let offset = params.offset.unwrap_or(0).min(total);
    let limit = params.limit.or(params.n).or(params.top_k).unwrap_or(50);
    let end = (offset + limit).min(total);

    let slice = if offset < total {
        state.catalog.movies[offset..end].to_vec()
    } else {
        Vec::new()
    };

    record_metric(&state, t0, false);

    Json(CatalogResponse {
        movies: slice.clone(),
        results: slice,
        total,
        offset,
        limit,
        query: "catalog_all",
    })
}

/// GET /movies/titles
pub async fn get_movie_titles_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<CatalogQueryParams>,
) -> Response {
    if let Some(limit) = params.limit {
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
        if limit > 100_000 {
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Limit exceeded",
                    status: "unprocessable_entity",
                    detail: "Limit must be <= 100000".to_string(),
                }),
            )
                .into_response();
        }
    }

    let total = state.catalog.title_entries.len();
    let offset = params.offset.unwrap_or(0).min(total);
    let limit = params.limit.unwrap_or(20);
    let end = (offset + limit).min(total);

    let slice: Vec<MovieTitleEntry> = if offset < total {
        state.catalog.title_entries[offset..end].to_vec()
    } else {
        Vec::new()
    };

    (StatusCode::OK, Json(slice)).into_response()
}

/// GET /movies/showcase
pub async fn get_movie_showcase_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<CatalogQueryParams>,
) -> Response {
    let limit = params.limit.unwrap_or(30);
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

    let showcase_len = state.catalog.showcase_movies.len();
    let end = limit.min(showcase_len);
    let mut slice = state.catalog.showcase_movies[..end].to_vec();
    for m in &mut slice {
        if m.trailer_key.is_none() {
            if let Some(Some(key)) = state.tmdb_trailer_cache.get(&m.id) {
                m.trailer_key = Some(key);
            } else if let Some(known) = crate::catalog::get_known_trailer(m.id) {
                m.trailer_key = Some(known.to_string());
            }
        }
    }

    (StatusCode::OK, Json(slice)).into_response()
}

/// GET /movie/:id
pub async fn get_movie_by_id_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(movie_id): AxumPath<i64>,
) -> Response {
    match state.catalog.get_by_id(movie_id) {
        Some(m) => (StatusCode::OK, Json(m.clone())).into_response(),
        None => (
            StatusCode::NOT_FOUND,
            Json(ErrorResponse {
                error: "Movie not found",
                status: "not_found",
                detail: format!("Movie ID {} not found", movie_id),
            }),
        )
            .into_response(),
    }
}

#[derive(Serialize, utoipa::ToSchema)]
pub struct TrailerResponse {
    pub trailer_key: Option<String>,
}

/// Helper to resolve movie trailer key: catalog -> known list -> cache -> TMDB API
pub async fn resolve_movie_trailer(
    state: &AppState,
    movie_id: i64,
) -> Option<String> {
    // 1. Check in-memory catalog
    if let Some(m) = state.catalog.get_by_id(movie_id) {
        if let Some(ref k) = m.trailer_key {
            if !k.trim().is_empty() {
                return Some(k.clone());
            }
        }
    }

    // 2. Check known static dictionary
    if let Some(known) = crate::catalog::get_known_trailer(movie_id) {
        state.tmdb_trailer_cache.insert(movie_id, Some(known.to_string()));
        return Some(known.to_string());
    }

    // 3. Check bounded TTL trailer cache
    if let Some(entry) = state.tmdb_trailer_cache.get(&movie_id) {
        return entry;
    }

    // 4. Fetch from TMDB API
    let key_opt = if let Some(ref api_key) = state.tmdb_api_key {
        let url = format!("https://api.themoviedb.org/3/movie/{}/videos?language=en-US", movie_id);
        let mut req = state.http_client
            .get(&url)
            .header("Accept", "application/json")
            .header("User-Agent", "MovieRecApp/1.0");

        let token = api_key.strip_prefix("Bearer ").unwrap_or(api_key.as_str()).trim();
        if token.starts_with("ey") {
            req = req.header("Authorization", format!("Bearer {}", token));
        } else {
            req = req.query(&[("api_key", token)]);
        }

        match req.send().await {
            Ok(resp) if resp.status().is_success() => {
                #[derive(Deserialize)]
                struct VideoItem {
                    key: Option<String>,
                    site: Option<String>,
                    #[serde(rename = "type")]
                    vtype: Option<String>,
                }
                #[derive(Deserialize)]
                struct VideosResponse {
                    results: Option<Vec<VideoItem>>,
                }

                if let Ok(data) = resp.json::<VideosResponse>().await {
                    let mut found = None;
                    if let Some(results) = data.results {
                        // Priority 1: YouTube Trailer
                        for v in &results {
                            if v.site.as_deref() == Some("YouTube") && v.vtype.as_deref() == Some("Trailer") {
                                if let Some(ref k) = v.key {
                                    if !k.trim().is_empty() {
                                        found = Some(k.trim().to_string());
                                        break;
                                    }
                                }
                            }
                        }
                        // Priority 2: Any YouTube video
                        if found.is_none() {
                            for v in &results {
                                if v.site.as_deref() == Some("YouTube") {
                                    if let Some(ref k) = v.key {
                                        if !k.trim().is_empty() {
                                            found = Some(k.trim().to_string());
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    found
                } else {
                    None
                }
            }
            _ => None,
        }
    } else {
        None
    };

    state.tmdb_trailer_cache.insert(movie_id, key_opt.clone());
    key_opt
}

/// GET /movie/:id/trailer
pub async fn get_movie_trailer_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(movie_id): AxumPath<i64>,
) -> Response {
    let trailer_key = resolve_movie_trailer(&state, movie_id).await;
    if trailer_key.is_some() || state.catalog.get_by_id(movie_id).is_some() {
        (StatusCode::OK, Json(TrailerResponse { trailer_key })).into_response()
    } else {
        (
            StatusCode::NOT_FOUND,
            Json(ErrorResponse {
                error: "Movie not found",
                status: "not_found",
                detail: format!("Movie ID {} not found", movie_id),
            }),
        )
            .into_response()
    }
}

/// GET /movie/:id/enriched
pub async fn get_movie_enriched_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(movie_id): AxumPath<i64>,
) -> Response {
    match state.catalog.get_by_id(movie_id) {
        Some(m) => {
            let mut movie = m.clone();
            if movie.trailer_key.is_none() {
                movie.trailer_key = resolve_movie_trailer(&state, movie_id).await;
            }
            (StatusCode::OK, Json(movie)).into_response()
        }
        None => {
            if let Some(trailer_key) = resolve_movie_trailer(&state, movie_id).await {
                let synthetic = MovieMetadata {
                    id: movie_id,
                    title: format!("Movie {}", movie_id),
                    overview: None,
                    genres: vec![],
                    vote_average: 0.0,
                    vote_count: 0.0,
                    popularity: 0.0,
                    release_date: None,
                    poster_path: None,
                    trailer_key: Some(trailer_key),
                };
                (StatusCode::OK, Json(synthetic)).into_response()
            } else {
                (
                    StatusCode::NOT_FOUND,
                    Json(ErrorResponse {
                        error: "Movie not found",
                        status: "not_found",
                        detail: format!("Movie ID {} not found", movie_id),
                    }),
                )
                    .into_response()
            }
        }
    }
}
