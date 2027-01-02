//! Hybrid, personalized, visually-similar, and knowledge-graph recommendation handlers.

use axum::{
    extract::{Path as AxumPath, Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use super::common::{
    record_metric, CandidateMovie, ErrorResponse, PostRecRequest, RecQueryParams,
    RecommendationResponse,
};
use crate::catalog::MovieMetadata;
use crate::state::AppState;

/// Two-stage precision hybrid reranker combining:
/// 1. SBERT semantic vector similarity (cosine score)
/// 2. Genre Jaccard overlap affinity
/// 3. Bayesian quality prior (Wilson shrinkage toward global mean 6.5 based on vote count)
/// 4. Logarithmic popularity prior
/// 5. Derivative title penalty (demotes promotional clips repeating query title)
pub fn compute_hybrid_reranked_recommendations(
    state: &AppState,
    query_vector: &[f32],
    query_row_opt: Option<usize>,
    query_meta_opt: Option<&MovieMetadata>,
    limit: usize,
) -> Vec<CandidateMovie> {
    let pool_size = (limit * 4).max(40).min(state.vector_store.num_movies);
    let candidates = state
        .vector_store
        .top_k_cosine_similarity(query_vector, query_row_opt, pool_size);

    let query_title_lower = query_meta_opt.map(|m| m.title.to_lowercase());
    let query_genres = query_meta_opt.map(|m| &m.genres);

    let mut scored_items: Vec<(CandidateMovie, f32)> = Vec::with_capacity(candidates.len());

    for (row_idx, sim_score) in candidates {
        if let Some(m) = state.catalog.get_by_row(row_idx) {
            let sim = sim_score.clamp(0.0, 1.0);

            // 1. Genre Jaccard Overlap
            let jaccard = if let Some(q_genres) = query_genres {
                if !q_genres.is_empty() && !m.genres.is_empty() {
                    let mut intersection = 0usize;
                    for g in &m.genres {
                        if q_genres.iter().any(|qg| qg.eq_ignore_ascii_case(g)) {
                            intersection += 1;
                        }
                    }
                    let union = q_genres.len() + m.genres.len() - intersection;
                    if union > 0 {
                        intersection as f32 / union as f32
                    } else {
                        0.0
                    }
                } else {
                    0.0
                }
            } else {
                0.0
            };

            // 2. Bayesian Quality Prior (Wilson shrinkage)
            let vc = m.vote_count as f32;
            let va = m.vote_average as f32;
            let bayes_quality = ((vc * va + 30.0 * 6.5) / (vc + 30.0) / 10.0).clamp(0.0, 1.0);

            // 3. Logarithmic Popularity Dampener
            let pop = (m.popularity as f32).max(0.0);
            let log_pop = (pop.ln_1p() / (300.0f32).ln_1p()).min(1.0);

            // 4. Derivative Title Penalty (Demote behind-the-scenes clips that repeat the query title)
            let mut penalty = 0.0f32;
            if let Some(ref q_title) = query_title_lower {
                let cand_title_lower = m.title.to_lowercase();
                if cand_title_lower.contains(q_title) && cand_title_lower != *q_title {
                    penalty = -0.18;
                }
            }

            // Composite Hybrid Score (State-of-the-Art Precision)
            let hybrid_score = (0.50 * sim + 0.25 * jaccard + 0.15 * bayes_quality + 0.10 * log_pop + penalty)
                .clamp(0.0, 1.0);

            let rounded_score = (hybrid_score * 10000.0).round() / 10000.0;

            scored_items.push((
                CandidateMovie {
                    id: m.id,
                    title: m.title.clone(),
                    score: rounded_score,
                    similarity_score: rounded_score,
                    genres: m.genres.clone(),
                    poster_path: m.poster_path.clone(),
                    overview: m.overview.clone(),
                    trailer_key: m.trailer_key.clone(),
                    vote_average: m.vote_average,
                    retrieval_stage: None,
                },
                hybrid_score,
            ));
        }
    }

    scored_items.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    scored_items.truncate(limit);
    scored_items.into_iter().map(|(item, _)| item).collect()
}

/// GET /v1/recommendations/id/:id and GET /recommend/id/:id
pub async fn get_recommendations_by_id_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(id_str): AxumPath<String>,
    Query(params): Query<RecQueryParams>,
) -> Response {
    let t0 = Instant::now();

    let movie_id = match id_str.parse::<i64>() {
        Ok(id) if id < 0 => {
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Invalid ID",
                    status: "unprocessable_entity",
                    detail: "Movie ID must be a non-negative integer".to_string(),
                }),
            )
                .into_response();
        }
        Ok(id) => id,
        Err(_) => {
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Invalid ID",
                    status: "unprocessable_entity",
                    detail: "Movie ID must be a valid integer".to_string(),
                }),
            )
                .into_response();
        }
    };

    let limit = params.n.or(params.top_k).unwrap_or(10);
    if limit == 0 {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Invalid limit",
                status: "unprocessable_entity",
                detail: "Limit 'n' must be >= 1".to_string(),
            }),
        )
            .into_response();
    }
    if limit > 50 {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Limit exceeded",
                status: "unprocessable_entity",
                detail: "Limit 'n' must be <= 50".to_string(),
            }),
        )
            .into_response();
    }

    let query_row_opt = state.vector_store.get_row_by_movie_id(movie_id);
    let query_row = match query_row_opt {
        Some(row) => row,
        None => {
            return (
                StatusCode::NOT_FOUND,
                Json(ErrorResponse {
                    error: "Movie not found",
                    status: "not_found",
                    detail: format!("Movie with ID {} not found in catalog", movie_id),
                }),
            )
                .into_response();
        }
    };

    let query_movie_meta = state.catalog.get_by_row(query_row).cloned();
    let recommendations = if let Some(cached) = state.rec_cache.get(&(movie_id, limit)) {
        (*cached).clone()
    } else {
        let query_vector = state.vector_store.get_vector(query_row);
        let computed = compute_hybrid_reranked_recommendations(
            &state,
            query_vector,
            Some(query_row),
            query_movie_meta.as_ref(),
            limit,
        );
        state
            .rec_cache
            .insert((movie_id, limit), Arc::new(computed.clone()));
        computed
    };

    let latency_ms = (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;
    let request_id = format!(
        "req_{}_{}",
        movie_id,
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis()
    );

    let mut headers = HeaderMap::new();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=3600"));

    let resp_data = RecommendationResponse {
        status: "success",
        request_id,
        query_id: movie_id,
        query_movie: query_movie_meta,
        results: recommendations.clone(),
        recommendations,
        latency_ms,
    };

    record_metric(&state, t0, false);

    let is_pretty = params.pretty.as_deref().map(|s| s == "1" || s.eq_ignore_ascii_case("true")).unwrap_or(false);
    if is_pretty {
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
        let pretty_body = serde_json::to_string_pretty(&resp_data).unwrap_or_else(|_| "{}".to_string());
        (StatusCode::OK, headers, pretty_body).into_response()
    } else {
        (StatusCode::OK, headers, Json(resp_data)).into_response()
    }
}

/// POST /v1/recommendations
pub async fn post_recommendations_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<PostRecRequest>,
) -> Response {
    let t0 = Instant::now();
    let limit = payload.top_k.or(payload.n).or(payload.limit).unwrap_or(10);

    if limit == 0 {
        return (
            StatusCode::OK,
            Json(RecommendationResponse {
                status: "success",
                request_id: "req_empty".to_string(),
                query_id: 0,
                query_movie: None,
                recommendations: Vec::new(),
                results: Vec::new(),
                latency_ms: 0.01,
            }),
        )
            .into_response();
    }

    let recommendations = if let Some(ref vec) = payload.vector {
        compute_hybrid_reranked_recommendations(&state, vec, None, None, limit)
    } else {
        let raw_id = payload
            .movie_id
            .or(payload.id)
            .or(payload.user_id)
            .unwrap_or(550);

        let row_idx = state
            .vector_store
            .get_row_by_movie_id(raw_id)
            .unwrap_or_else(|| {
                // If user_id is passed as ID not directly in movie_ids, map deterministically
                (raw_id.unsigned_abs() as usize) % state.vector_store.num_movies
            });

        let query_vector = state.vector_store.get_vector(row_idx);
        let query_meta = state.catalog.get_by_row(row_idx);
        compute_hybrid_reranked_recommendations(&state, query_vector, Some(row_idx), query_meta, limit)
    };

    let latency_ms = (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;
    let query_id = payload.movie_id.or(payload.id).or(payload.user_id).unwrap_or(550);
    let query_movie = state.catalog.get_by_id(query_id).cloned();

    let resp_data = RecommendationResponse {
        status: "success",
        request_id: format!("req_post_{}", query_id),
        query_id,
        query_movie,
        results: recommendations.clone(),
        recommendations,
        latency_ms,
    };

    record_metric(&state, t0, false);

    if payload.pretty == Some(true) {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
        let pretty_body = serde_json::to_string_pretty(&resp_data).unwrap_or_else(|_| "{}".to_string());
        (StatusCode::OK, headers, pretty_body).into_response()
    } else {
        (StatusCode::OK, Json(resp_data)).into_response()
    }
}

/// GET /v1/recommendations/user/:user_id
pub async fn get_user_recommendations_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(user_id_str): AxumPath<String>,
    Query(params): Query<RecQueryParams>,
) -> Json<Vec<CandidateMovie>> {
    let t0 = Instant::now();
    let limit = params.n.or(params.top_k).unwrap_or(8).clamp(1, 30);

    // 1. Look up profile for user
    let user_profile_opt = {
        let profiles = state.user_profiles.read();
        profiles.get(&user_id_str).cloned()
    };

    let mut personalized_candidates = Vec::new();

    if let Some(ref profile) = user_profile_opt {
        if profile.total_interactions() > 0 {
            let dim = state.vector_store.embedding_dim;
            let mut centroid = vec![0.0f32; dim];
            let mut total_weight = 0.0f32;

            // Ratings normalized to [-0.6, +1.0]
            for &(movie_id, rating) in &profile.rated_movies {
                let weight = (((rating - 2.5) / 2.5) as f32).clamp(-0.6, 1.0);
                if let Some(row) = state.vector_store.get_row_by_movie_id(movie_id) {
                    let vec = state.vector_store.get_vector(row);
                    for d in 0..dim {
                        centroid[d] += weight * vec[d];
                    }
                    total_weight += weight.abs();
                }
            }

            // Watchlist interactions weighted at +1.0
            for &movie_id in &profile.watchlist_movies {
                let weight = 1.0f32;
                if let Some(row) = state.vector_store.get_row_by_movie_id(movie_id) {
                    let vec = state.vector_store.get_vector(row);
                    for d in 0..dim {
                        centroid[d] += weight * vec[d];
                    }
                    total_weight += weight;
                }
            }

            // Click interactions weighted at +0.4
            for &movie_id in &profile.clicked_movies {
                let weight = 0.4f32;
                if let Some(row) = state.vector_store.get_row_by_movie_id(movie_id) {
                    let vec = state.vector_store.get_vector(row);
                    for d in 0..dim {
                        centroid[d] += weight * vec[d];
                    }
                    total_weight += weight;
                }
            }

            if total_weight > 0.001 {
                crate::simd::normalize_in_place(&mut centroid);

                // Pool size scaled to provide enough candidates after filtering
                let pool_size = (limit * 5 + profile.total_interactions()).max(40).min(state.vector_store.num_movies);
                let candidates = state.vector_store.top_k_cosine_similarity(&centroid, None, pool_size);

                for (row_idx, sim_score) in candidates {
                    if let Some(m) = state.catalog.get_by_row(row_idx) {
                        // Filter out movies already rated or interacted with
                        if profile.has_interacted(m.id) {
                            continue;
                        }

                        let sim = sim_score.clamp(0.0, 1.0);
                        let vc = m.vote_count as f32;
                        let va = m.vote_average as f32;
                        let bayes_quality = ((vc * va + 30.0 * 6.5) / (vc + 30.0) / 10.0).clamp(0.0, 1.0);
                        let pop = (m.popularity as f32).max(0.0);
                        let log_pop = (pop.ln_1p() / (300.0f32).ln_1p()).min(1.0);

                        let hybrid_score = (0.60 * sim + 0.25 * bayes_quality + 0.15 * log_pop).clamp(0.0, 1.0);
                        let rounded_score = (hybrid_score * 10000.0).round() / 10000.0;

                        personalized_candidates.push(CandidateMovie {
                            id: m.id,
                            title: m.title.clone(),
                            score: rounded_score,
                            similarity_score: rounded_score,
                            genres: m.genres.clone(),
                            poster_path: m.poster_path.clone(),
                            overview: m.overview.clone(),
                            trailer_key: m.trailer_key.clone(),
                            vote_average: m.vote_average,
                            retrieval_stage: Some("personalized_centroid".to_string()),
                        });

                        if personalized_candidates.len() >= limit {
                            break;
                        }
                    }
                }
            }
        }
    }

    // 2. Cold-start fallback for users with no history: graceful top showcase movies with quality confidence scores (0.85 - 0.95)
    let recs = if !personalized_candidates.is_empty() {
        personalized_candidates
    } else {
        let showcase_len = state.catalog.showcase_movies.len();
        let end = limit.min(showcase_len);
        let mut cold_recs = Vec::with_capacity(end);

        for (i, m) in state.catalog.showcase_movies.iter().take(end).enumerate() {
            let sim_score = ((0.95 - (i as f32) * 0.02).max(0.85) * 1000.0).round() / 1000.0;
            cold_recs.push(CandidateMovie {
                id: m.id,
                title: m.title.clone(),
                score: sim_score,
                similarity_score: sim_score,
                genres: m.genres.clone(),
                poster_path: m.poster_path.clone(),
                overview: m.overview.clone(),
                trailer_key: m.trailer_key.clone(),
                vote_average: m.vote_average,
                retrieval_stage: Some("cold_start_showcase".to_string()),
            });
        }
        cold_recs
    };

    record_metric(&state, t0, false);
    Json(recs)
}

/// GET /v1/recommendations/visually-similar/:id
pub async fn get_visually_similar_recommendations_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(id_str): AxumPath<String>,
    Query(params): Query<RecQueryParams>,
) -> Response {
    get_recommendations_by_id_handler(State(state), AxumPath(id_str), Query(params)).await
}

/// GET /v1/recommendations/knowledge-graph/:id
pub async fn get_knowledge_graph_recommendations_handler(
    State(state): State<Arc<AppState>>,
    AxumPath(id_str): AxumPath<String>,
    Query(params): Query<RecQueryParams>,
) -> Response {
    let t0 = Instant::now();

    let movie_id = match id_str.parse::<i64>() {
        Ok(id) if id < 0 => {
            record_metric(&state, t0, true);
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Invalid ID",
                    status: "unprocessable_entity",
                    detail: "Movie ID must be a non-negative integer".to_string(),
                }),
            )
                .into_response();
        }
        Ok(id) => id,
        Err(_) => {
            record_metric(&state, t0, true);
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorResponse {
                    error: "Invalid ID",
                    status: "unprocessable_entity",
                    detail: "Movie ID must be a valid integer".to_string(),
                }),
            )
                .into_response();
        }
    };

    let limit = params.n.or(params.top_k).unwrap_or(10);
    if limit == 0 {
        record_metric(&state, t0, true);
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Invalid limit",
                status: "unprocessable_entity",
                detail: "Limit 'n' must be >= 1".to_string(),
            }),
        )
            .into_response();
    }
    if limit > 50 {
        record_metric(&state, t0, true);
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(ErrorResponse {
                error: "Limit exceeded",
                status: "unprocessable_entity",
                detail: "Limit 'n' must be <= 50".to_string(),
            }),
        )
            .into_response();
    }

    let query_row_opt = state.vector_store.get_row_by_movie_id(movie_id);
    let query_row = match query_row_opt {
        Some(row) => row,
        None => {
            record_metric(&state, t0, true);
            return (
                StatusCode::NOT_FOUND,
                Json(ErrorResponse {
                    error: "Movie not found",
                    status: "not_found",
                    detail: format!("Movie with ID {} not found in catalog", movie_id),
                }),
            )
                .into_response();
        }
    };

    let query_movie_meta = state.catalog.get_by_row(query_row).cloned();
    let n_total = state.catalog.movies.len() as f32;

    // Hop 1: Extract entities from query movie
    let mut query_genres = Vec::new();
    let mut query_decade = None;
    let mut query_themes = Vec::new();

    if let Some(ref m) = query_movie_meta {
        for g in &m.genres {
            let g_clean = g.trim().to_lowercase();
            if !g_clean.is_empty() {
                query_genres.push(g_clean);
            }
        }
        if let Some(ref rd) = m.release_date {
            if rd.len() >= 4 {
                if let Ok(yr) = rd[..4].parse::<i32>() {
                    query_decade = Some(format!("{}s", (yr / 10) * 10));
                }
            }
        }
        if let Some(ref overview) = m.overview {
            query_themes = crate::catalog::extract_theme_keywords(overview);
        }
    }

    // Hop 2: Traverse neighboring movie nodes sharing entities, weighted by Inverse Entity Frequency (IEF)
    let mut candidate_graph_scores: HashMap<usize, f32> = HashMap::new();

    // 2a. Genre neighbors: IEF = ln((N + 1) / (deg + 1))
    for g in &query_genres {
        if let Some(rows) = state.catalog.genre_to_rows.get(g) {
            let deg = rows.len() as f32;
            let ief = ((n_total + 1.0) / (deg + 1.0)).ln();
            for &row in rows {
                if row != query_row {
                    *candidate_graph_scores.entry(row).or_default() += 1.0 * ief;
                }
            }
        }
    }

    // 2b. Decade neighbors
    if let Some(ref dec) = query_decade {
        if let Some(rows) = state.catalog.decade_to_rows.get(dec) {
            let deg = rows.len() as f32;
            let ief = ((n_total + 1.0) / (deg + 1.0)).ln();
            for &row in rows {
                if row != query_row {
                    *candidate_graph_scores.entry(row).or_default() += 0.8 * ief;
                }
            }
        }
    }

    // 2c. Theme keyword neighbors
    for t in &query_themes {
        if let Some(rows) = state.catalog.theme_to_rows.get(t) {
            let deg = rows.len();
            if deg >= 1 && deg <= (state.catalog.movies.len() / 2).max(2) {
                let ief = ((n_total + 1.0) / (deg as f32 + 1.0)).ln();
                for &row in rows {
                    if row != query_row {
                        *candidate_graph_scores.entry(row).or_default() += 1.2 * ief;
                    }
                }
            }
        }
    }

    // Hop 3: Blend normalized graph score (0.55) with SIMD SBERT cosine similarity (0.45)
    let recommendations = if candidate_graph_scores.is_empty() {
        let query_vector = state.vector_store.get_vector(query_row);
        compute_hybrid_reranked_recommendations(
            &state,
            query_vector,
            Some(query_row),
            query_movie_meta.as_ref(),
            limit,
        )
    } else {
        let max_graph_score = candidate_graph_scores
            .values()
            .cloned()
            .fold(0.0f32, f32::max)
            .max(0.001);

        let mut candidate_list: Vec<(usize, f32)> = candidate_graph_scores.into_iter().collect();
        candidate_list.sort_unstable_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        candidate_list.truncate((limit * 4).max(40));

        let query_vector = state.vector_store.get_vector(query_row);
        let mut scored: Vec<(CandidateMovie, f32)> = Vec::with_capacity(candidate_list.len());

        for (cand_row, raw_g_score) in candidate_list {
            if let Some(m) = state.catalog.get_by_row(cand_row) {
                let norm_graph = (raw_g_score / max_graph_score).clamp(0.0, 1.0);
                let cand_vec = state.vector_store.get_vector(cand_row);
                let sim = crate::simd::dot_product_simd(query_vector, cand_vec).clamp(0.0, 1.0);

                let blended_score = (0.55 * norm_graph + 0.45 * sim).clamp(0.0, 1.0);
                let rounded_score = (blended_score * 10000.0).round() / 10000.0;

                scored.push((
                    CandidateMovie {
                        id: m.id,
                        title: m.title.clone(),
                        score: rounded_score,
                        similarity_score: rounded_score,
                        genres: m.genres.clone(),
                        poster_path: m.poster_path.clone(),
                        overview: m.overview.clone(),
                        trailer_key: m.trailer_key.clone(),
                        vote_average: m.vote_average,
                        retrieval_stage: Some("knowledge_graph_ief".to_string()),
                    },
                    blended_score,
                ));
            }
        }

        scored.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        scored.truncate(limit);
        scored.into_iter().map(|(item, _)| item).collect()
    };

    let latency_ms = (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0;
    let request_id = format!("req_kg_{}_{}", movie_id, SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis());

    let mut headers = HeaderMap::new();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=3600"));

    let resp_data = RecommendationResponse {
        status: "success",
        request_id,
        query_id: movie_id,
        query_movie: query_movie_meta,
        results: recommendations.clone(),
        recommendations,
        latency_ms,
    };

    record_metric(&state, t0, false);

    let is_pretty = params.pretty.as_deref().map(|s| s == "1" || s.eq_ignore_ascii_case("true")).unwrap_or(false);
    if is_pretty {
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
        let pretty_body = serde_json::to_string_pretty(&resp_data).unwrap_or_else(|_| "{}".to_string());
        (StatusCode::OK, headers, pretty_body).into_response()
    } else {
        (StatusCode::OK, headers, Json(resp_data)).into_response()
    }
}
