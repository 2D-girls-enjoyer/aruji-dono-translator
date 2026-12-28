use crate::{
    constants::constants::HTTP_OK_STATUS,
    helpers::http_helpers::{http_error, http_response},
    http::http_handler::{CacheConnection, SpecialMode, State},
    pre_configured_models::get_model_name,
};
use serde::Serialize;
use std::path::Path;

#[allow(non_snake_case)]
#[derive(Serialize)]
struct StatusResponse<'a> {
    status: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    model: &'a Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    cache: &'a Option<String>,
    specialMode: &'a SpecialMode,
    lineSizeThreshold: &'a i8,
}

pub async fn handle_finish_app(state: State, cache_connection: CacheConnection) -> String {
    let state = state.lock().await;
    let _ = state.shutdown_tx.send(true);
    let cache_connection = cache_connection.lock().await.take();

    match cache_connection {
        Some(connection) => {
            let _ = connection.close();
        }
        None => (),
    }

    http_response(200, HTTP_OK_STATUS, "またね")
}

pub async fn handle_status_app(state: State) -> String {
    let state_lock = state.lock().await;

    let model_name: Option<String> = match &state_lock.pre_configured_model {
        Some(pcm) => Some(get_model_name(pcm).to_string()),
        None => Path::new(&state_lock.model_path)
            .file_stem()
            .and_then(|s| s.to_str())
            .map(String::from),
    };

    match serde_json::to_string(&StatusResponse {
        status: HTTP_OK_STATUS,
        model: &model_name,
        cache: &state_lock.cache_path,
        specialMode: &state_lock.special_mode,
        lineSizeThreshold: &state_lock.line_size_threshold
    }) {
        Ok(status) => http_response(200, HTTP_OK_STATUS, &status),
        Err(e) => http_error(500, &e.to_string()),
    }
}
