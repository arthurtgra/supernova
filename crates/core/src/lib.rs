//! Regras puras do Supernova. Não conhece navegador nem WASM.
#![forbid(unsafe_code)]

pub mod config;
mod eras;
pub mod events;
mod fusion;
mod physics;
mod rng;
mod state;

pub use physics::Body;
pub use state::{BODY_FIELDS, Game};
