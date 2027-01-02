//! Modular Axum 0.8 REST API routes and handlers.

pub mod auth;
pub mod catalog;
pub mod common;
pub mod events;
pub mod health;
pub mod openapi;
pub mod platform;
pub mod recommendations;
pub mod search;
pub mod videos;

pub use auth::*;
pub use catalog::*;
pub use common::*;
pub use events::*;
pub use health::*;
pub use openapi::*;
pub use platform::*;
pub use recommendations::*;
pub use search::*;
pub use videos::*;

#[cfg(test)]
mod tests;
