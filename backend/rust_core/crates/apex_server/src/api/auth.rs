//! Authentication token, login, and registration handlers.

use axum::{
    http::{header, HeaderMap},
    Json,
};

use super::common::{AuthRequest, AuthResponse};

pub(crate) fn parse_auth_payload(headers: &HeaderMap, body: &[u8]) -> AuthRequest {
    let content_type = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();

    if content_type.contains("application/json") {
        serde_json::from_slice::<AuthRequest>(body).unwrap_or_default()
    } else if content_type.contains("application/x-www-form-urlencoded") {
        serde_urlencoded::from_bytes::<AuthRequest>(body).unwrap_or_default()
    } else {
        serde_json::from_slice::<AuthRequest>(body)
            .or_else(|_| serde_urlencoded::from_bytes::<AuthRequest>(body))
            .unwrap_or_default()
    }
}

/// POST /v1/auth/token
pub async fn post_auth_token_handler(
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Json<AuthResponse> {
    let payload = parse_auth_payload(&headers, &body);
    let username = payload.username.unwrap_or_else(|| "pavansofts".to_string());
    Json(AuthResponse {
        status: "success",
        token: "rust_jwt_apex_secure_token_99812",
        access_token: "rust_jwt_apex_secure_token_99812",
        token_type: "bearer",
        user: username.clone(),
        username,
    })
}

/// POST /v1/auth/login
pub async fn post_auth_login_handler(
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Json<AuthResponse> {
    let payload = parse_auth_payload(&headers, &body);
    let username = payload.username.unwrap_or_else(|| "pavansofts".to_string());
    Json(AuthResponse {
        status: "success",
        token: "rust_jwt_apex_secure_token_99812",
        access_token: "rust_jwt_apex_secure_token_99812",
        token_type: "bearer",
        user: username.clone(),
        username,
    })
}

/// POST /v1/auth/register
pub async fn post_auth_register_handler(
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Json<AuthResponse> {
    let payload = parse_auth_payload(&headers, &body);
    let username = payload.username.unwrap_or_else(|| "pavansofts".to_string());
    Json(AuthResponse {
        status: "registered",
        token: "rust_jwt_apex_secure_token_99812",
        access_token: "rust_jwt_apex_secure_token_99812",
        token_type: "bearer",
        user: username.clone(),
        username,
    })
}
