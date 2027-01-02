//! Cached trailer video stream and status handlers.

use axum::{
    extract::Path as AxumPath,
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};

use super::common::{ErrorResponse, VideoCacheStatusResponse};

/// GET /v1/videos/cache-status/:youtube_id
pub async fn get_video_cache_status_handler(
    AxumPath(youtube_id): AxumPath<String>,
) -> Json<VideoCacheStatusResponse> {
    let video_path = format!("data/video_cache/{}.mp4", youtube_id);
    let cached = std::path::Path::new(&video_path)
        .metadata()
        .map(|m| m.is_file() && m.len() > 0)
        .unwrap_or(false);

    Json(VideoCacheStatusResponse {
        youtube_id,
        cached,
    })
}

/// GET /v1/videos/stream/:youtube_id
pub async fn get_video_stream_handler(
    AxumPath(youtube_id): AxumPath<String>,
) -> Response {
    let video_path = format!("data/video_cache/{}.mp4", youtube_id);
    let path = std::path::Path::new(&video_path);
    if path.is_file() {
        match tokio::fs::read(path).await {
            Ok(bytes) => (
                StatusCode::OK,
                [(axum::http::header::CONTENT_TYPE, "video/mp4")],
                bytes,
            )
                .into_response(),
            Err(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "Failed to read video file",
                    status: "error",
                    detail: "Could not read cached video file".to_string(),
                }),
            )
                .into_response(),
        }
    } else {
        (
            StatusCode::NOT_FOUND,
            Json(ErrorResponse {
                error: "Video not found",
                status: "not_found",
                detail: format!("Video {} not found in cache", youtube_id),
            }),
        )
            .into_response()
    }
}
