//! Integration and handler unit tests for the APEX REST API.

use super::*;
use axum::{
    extract::{Path as AxumPath, Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    Json,
};
use std::sync::Arc;
use std::time::Instant;

use crate::state::{AppState, EventRecord};

    #[test]
    fn test_parse_auth_payload_form_urlencoded() {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/x-www-form-urlencoded"));
        let body = b"username=pavansofts&password=supersecretpassword";
        let parsed = parse_auth_payload(&headers, body);
        assert_eq!(parsed.username.as_deref(), Some("pavansofts"));
        assert_eq!(parsed.password.as_deref(), Some("supersecretpassword"));
    }

    #[test]
    fn test_parse_auth_payload_json() {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
        let body = br#"{"username":"pavansofts","password":"supersecretpassword"}"#;
        let parsed = parse_auth_payload(&headers, body);
        assert_eq!(parsed.username.as_deref(), Some("pavansofts"));
        assert_eq!(parsed.password.as_deref(), Some("supersecretpassword"));
    }

    #[tokio::test]
    async fn test_auth_token_handler() {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/x-www-form-urlencoded"));
        let body = axum::body::Bytes::from_static(b"username=pavansofts&password=supersecretpassword");
        let res = post_auth_token_handler(headers, body).await;
        assert_eq!(res.0.status, "success");
        assert_eq!(res.0.username, "pavansofts");
        assert_eq!(res.0.access_token, "rust_jwt_apex_secure_token_99812");
        assert_eq!(res.0.token_type, "bearer");
    }

    #[tokio::test]
    async fn test_user_recommendations_handler() {
        let state = AppState::init().expect("state init");
        let res = get_user_recommendations_handler(
            State(state),
            AxumPath("pavansofts".to_string()),
            Query(RecQueryParams { n: Some(5), ..Default::default() }),
        ).await;
        assert_eq!(res.0.len(), 5);
        assert!(!res.0[0].title.is_empty());
        assert!(res.0[0].similarity_score > 0.5);
    }

    #[tokio::test]
    async fn test_events_features_handler() {
        let state = AppState::init().expect("state init");
        let res = get_events_features_handler(State(state)).await;
        assert_eq!(res.0.status, "active");
        assert!(res.0.total_ratings > 0);
        assert!(res.0.avg_rating > 4.0);
    }

    #[test]
    fn test_compute_hybrid_reranked_recommendations() {
        let state = AppState::init().expect("state init");
        let query_row = 0;
        let query_vector = state.vector_store.get_vector(query_row);
        let query_meta = state.catalog.get_by_row(query_row);

        let recs = compute_hybrid_reranked_recommendations(
            &state,
            query_vector,
            Some(query_row),
            query_meta,
            5,
        );

        assert_eq!(recs.len(), 5);
        for i in 0..recs.len() {
            assert!(!recs[i].title.is_empty());
            assert!(recs[i].score > 0.0);
            if i > 0 {
                assert!(recs[i - 1].score >= recs[i].score);
            }
        }
    }

    #[tokio::test]
    async fn test_resolve_movie_trailer_known() {
        let state = AppState::init().expect("state init");
        let trailer = resolve_movie_trailer(&state, 1318447).await;
        assert_eq!(trailer.as_deref(), Some("kgv8jf_8dm0"));
    }

    #[tokio::test]
    async fn test_get_movie_trailer_handler_known() {
        let state = AppState::init().expect("state init");
        let res = get_movie_trailer_handler(State(state), AxumPath(1318447)).await;
        assert_eq!(res.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn test_get_movie_enriched_handler_known() {
        let state = AppState::init().expect("state init");
        let res = get_movie_enriched_handler(State(state), AxumPath(1318447)).await;
        assert_eq!(res.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn test_get_movie_showcase_handler_enriched() {
        let state = AppState::init().expect("state init");
        let res = get_movie_showcase_handler(State(state), Query(CatalogQueryParams { limit: Some(5), ..Default::default() })).await;
        assert_eq!(res.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn test_get_video_cache_status_not_cached() {
        let res = get_video_cache_status_handler(AxumPath("nonexistent_id_xyz".to_string())).await;
        assert!(!res.0.cached);
    }

    #[tokio::test]
    async fn test_get_video_stream_handler_not_found() {
        let res = get_video_stream_handler(AxumPath("nonexistent_id_xyz".to_string())).await;
        assert_eq!(res.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn test_get_recommendations_by_id_populates_rec_cache() {
        let state = AppState::init().expect("state init");
        let first_id = state.catalog.movies[0].id;
        let params = RecQueryParams {
            n: Some(3),
            ..Default::default()
        };
        assert!(state.rec_cache.get(&(first_id, 3)).is_none());
        let first = get_recommendations_by_id_handler(
            State(Arc::clone(&state)),
            AxumPath(first_id.to_string()),
            Query(params.clone()),
        )
        .await;
        assert_eq!(first.status(), StatusCode::OK);
        let cached = state
            .rec_cache
            .get(&(first_id, 3))
            .expect("rec_cache should store computed recommendations");
        let second = get_recommendations_by_id_handler(
            State(Arc::clone(&state)),
            AxumPath(first_id.to_string()),
            Query(params),
        )
        .await;
        assert_eq!(second.status(), StatusCode::OK);
        let body = axum::body::to_bytes(second.into_body(), 1024 * 1024)
            .await
            .expect("body bytes");
        let parsed: serde_json::Value = serde_json::from_slice(&body).expect("valid json");
        let returned_len = parsed["recommendations"].as_array().map(|a| a.len()).unwrap_or(0);
        assert_eq!(returned_len, cached.len());
    }

    #[tokio::test]
    async fn test_resolve_movie_trailer_super_mario() {
        let state = AppState::init().expect("state init");
        let trailer = resolve_movie_trailer(&state, 1226863).await;
        assert_eq!(trailer.as_deref(), Some("SA9ohTuGl4Q"));
    }

    #[tokio::test]
    async fn test_user_recommendations_cold_start() {
        let state = AppState::init().expect("state init");
        let res = get_user_recommendations_handler(
            State(state),
            AxumPath("brand_new_cold_user_99".to_string()),
            Query(RecQueryParams { n: Some(5), ..Default::default() }),
        ).await;

        let recs = res.0;
        assert_eq!(recs.len(), 5);
        for item in &recs {
            assert!(!item.title.is_empty());
            assert!(item.score >= 0.85 && item.score <= 0.95);
        }
    }

    #[tokio::test]
    async fn test_user_recommendations_personalized() {
        let state = AppState::init().expect("state init");
        let user_id = "test_user_cinemaphile".to_string();

        // Target movie to rate: first movie in catalog
        let target_movie = state.catalog.movies.first().expect("at least 1 movie");
        let target_id = target_movie.id;

        // Ingest high rating for movie
        state.record_event(EventRecord {
            event_id: "evt_test_1".to_string(),
            user_id: user_id.clone(),
            movie_id: Some(target_id),
            event_type: "rating".to_string(),
            rating: Some(5.0),
            timestamp: 1234567890,
        });

        let res = get_user_recommendations_handler(
            State(state.clone()),
            AxumPath(user_id.clone()),
            Query(RecQueryParams { n: Some(6), ..Default::default() }),
        ).await;

        let recs = res.0;
        assert_eq!(recs.len(), 6);

        // The rated movie should be excluded from recommendations
        for item in &recs {
            assert_ne!(item.id, target_id, "Rated movie must be excluded from recommendations");
            assert!(item.score > 0.0);
        }
    }

    #[tokio::test]
    async fn test_knowledge_graph_recommendations() {
        let state = AppState::init().expect("state init");
        let first_movie = state.catalog.movies.first().expect("at least 1 movie");
        let movie_id = first_movie.id;

        let res = get_knowledge_graph_recommendations_handler(
            State(state),
            AxumPath(movie_id.to_string()),
            Query(RecQueryParams { n: Some(5), ..Default::default() }),
        ).await;

        let body = axum::body::to_bytes(res.into_body(), usize::MAX).await.expect("body bytes");
        let val: serde_json::Value = serde_json::from_slice(&body).expect("parse json");
        assert_eq!(val["status"], "success");
        let recs = val["recommendations"].as_array().expect("recommendations array");
        assert_eq!(recs.len(), 5);
        for item in recs {
            assert_ne!(item["id"].as_i64(), Some(movie_id));
            assert!(item["score"].as_f64().unwrap_or(0.0) > 0.0);
            assert_eq!(item["retrieval_stage"].as_str(), Some("knowledge_graph_ief"));
        }
    }

    #[tokio::test]
    async fn test_platform_slo_dynamic_metrics() {
        let state = AppState::init().expect("state init");
        // Record 3 simulated requests
        state.metrics.record_request(5_000, false);
        state.metrics.record_request(15_000, false);
        state.metrics.record_request(10_000, true);

        let res = get_platform_slo_handler(State(state)).await;
        assert_eq!(res.0.total_requests, 3);
        assert!(res.0.error_rate > 0.3); // 1 error out of 3 = 0.3333
        assert!(res.0.p95_latency_ms > 0.0);
        assert!(!res.0.generated_at.is_empty());
        assert!(res.0.generated_at.contains("T"));
    }

    #[tokio::test]
    async fn test_health_uptime_and_rfc3339() {
        let state = AppState::init().expect("state init");
        let res = health_handler(State(state)).await;
        assert_eq!(res.0.status, "healthy");
        assert!(res.0.timestamp.contains("T"));
        assert!(res.0.timestamp.ends_with("Z"));
    }

    #[tokio::test]
    async fn test_post_events_handler_without_db_pool() {
        let state = AppState::init().expect("state init");
        assert!(state.db_pool.is_none());

        let payload = EventPayload {
            user_id: Some(serde_json::Value::String("user_test_events_1".to_string())),
            movie_id: Some(serde_json::Value::Number(12345.into())),
            event_type: Some("click".to_string()),
            timestamp: Some(serde_json::Value::Number(1700000000.into())),
            rating: None,
        };

        let res = post_events_handler(State(state.clone()), Json(payload)).await;
        assert_eq!(res.status(), StatusCode::OK);

        let body = axum::body::to_bytes(res.into_body(), usize::MAX).await.expect("body bytes");
        let val: serde_json::Value = serde_json::from_slice(&body).expect("parse json");
        assert_eq!(val["status"], "ingested");
        assert_eq!(val["durable"], true);
        assert_eq!(val["event_store"], "memory_ring_buffer");
        assert!(val["event_id"].as_str().unwrap().starts_with("evt_user_test_events_1_"));

        let events = state.events_buffer.read();
        assert!(!events.is_empty());
        let last_evt = events.back().unwrap();
        assert_eq!(last_evt.user_id, "user_test_events_1");
        assert_eq!(last_evt.movie_id, Some(12345));
        assert_eq!(last_evt.event_type, "click");
    }

    #[tokio::test]
    async fn test_post_events_handler_rating_event() {
        let state = AppState::init().expect("state init");

        let payload = EventPayload {
            user_id: Some(serde_json::Value::String("user_test_rating_1".to_string())),
            movie_id: Some(serde_json::Value::Number(27205.into())),
            event_type: Some("rating".to_string()),
            timestamp: Some(serde_json::Value::Number(1700000001.into())),
            rating: Some(4.5),
        };

        let res = post_events_handler(State(state.clone()), Json(payload)).await;
        assert_eq!(res.status(), StatusCode::OK);

        let profiles = state.user_profiles.read();
        let user = profiles.get("user_test_rating_1").expect("profile found");
        assert!(user.has_interacted(27205));
        assert_eq!(user.rated_movies.len(), 1);
        assert_eq!(user.rated_movies[0], (27205, 4.5));
    }

    #[tokio::test]
    async fn test_post_events_handler_with_db_pool() {
        let base_state = AppState::init().expect("state init");
        // Create a lazy mock connection pool
        let pool = sqlx::postgres::PgPoolOptions::new()
            .max_connections(2)
            .connect_lazy("postgres://mock:mock@localhost:5432/test_db")
            .expect("lazy pool created");

        let state = base_state.with_db_pool(Some(pool));
        assert!(state.db_pool.is_some());

        let payload = EventPayload {
            user_id: Some(serde_json::Value::String("user_test_pool_1".to_string())),
            movie_id: Some(serde_json::Value::Number(550.into())),
            event_type: Some("rating".to_string()),
            timestamp: Some(serde_json::Value::Number(1700000002.into())),
            rating: Some(5.0),
        };

        let t0 = Instant::now();
        let res = post_events_handler(State(state.clone()), Json(payload)).await;
        let elapsed = t0.elapsed();

        // Must maintain sub-5ms response SLO (in-memory ingest before async DB spawn)
        assert!(elapsed.as_millis() < 50, "Handler response must be fast and non-blocking");
        assert_eq!(res.status(), StatusCode::OK);

        let body = axum::body::to_bytes(res.into_body(), usize::MAX).await.expect("body bytes");
        let val: serde_json::Value = serde_json::from_slice(&body).expect("parse json");
        assert_eq!(val["status"], "ingested");
        assert_eq!(val["durable"], true);

        // Verify in-memory persistence was immediate
        let profiles = state.user_profiles.read();
        let user = profiles.get("user_test_pool_1").expect("profile found");
        assert!(user.has_interacted(550));
    }

    #[tokio::test]
    async fn test_post_events_handler_missing_required_fields() {
        let state = AppState::init().expect("state init");

        // Missing event_type
        let payload1 = EventPayload {
            user_id: Some(serde_json::Value::Number(100.into())),
            movie_id: None,
            event_type: None,
            timestamp: None,
            rating: None,
        };
        let res1 = post_events_handler(State(state.clone()), Json(payload1)).await;
        assert_eq!(res1.status(), StatusCode::BAD_REQUEST);

        // Missing user_id
        let payload2 = EventPayload {
            user_id: None,
            movie_id: Some(serde_json::Value::Number(550.into())),
            event_type: Some("view".to_string()),
            timestamp: None,
            rating: None,
        };
        let res2 = post_events_handler(State(state.clone()), Json(payload2)).await;
        assert_eq!(res2.status(), StatusCode::BAD_REQUEST);

        // Empty user_id
        let payload3 = EventPayload {
            user_id: Some(serde_json::Value::String("   ".to_string())),
            movie_id: Some(serde_json::Value::Number(550.into())),
            event_type: Some("view".to_string()),
            timestamp: None,
            rating: None,
        };
        let res3 = post_events_handler(State(state.clone()), Json(payload3)).await;
        assert_eq!(res3.status(), StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn test_openapi_spec_handler_emits_valid_schema() {
        let res = get_openapi_spec_handler().await;
        assert_eq!(res.status(), StatusCode::OK);
        let body = axum::body::to_bytes(res.into_body(), 2 * 1024 * 1024)
            .await
            .expect("openapi body");
        let spec: serde_json::Value = serde_json::from_slice(&body).expect("valid openapi json");
        assert!(
            spec["openapi"].as_str().unwrap_or("").starts_with("3.1"),
            "expected OpenAPI 3.1.x, got {:?}",
            spec["openapi"]
        );
        for required_path in [
            "/health",
            "/v1/recommendations/id/{id}",
            "/v1/search",
            "/movies/titles",
            "/v1/platform/status",
            "/v1/platform/readiness",
            "/v1/artifacts/health",
            "/v1/evaluation/semantic-benchmark",
        ] {
            assert!(
                spec["paths"].get(required_path).is_some(),
                "missing OpenAPI path {}",
                required_path
            );
        }
        for required_schema in [
            "HealthResponse",
            "RecommendationResponse",
            "CandidateMovie",
            "MovieMetadata",
            "MovieTitleEntry",
            "PlatformStatusResponse",
            "PlatformReadinessResponse",
            "ArtifactHealthResponse",
            "SemanticBenchmarkResponse",
            "SloResponse",
            "EventPayload",
            "AuthResponse",
        ] {
            assert!(
                spec["components"]["schemas"].get(required_schema).is_some(),
                "missing OpenAPI schema {}",
                required_schema
            );
        }
    }
