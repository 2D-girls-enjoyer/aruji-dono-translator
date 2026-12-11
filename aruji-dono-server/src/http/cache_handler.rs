use serde::Deserialize;

use crate::{
    cache::cache_manager::connect_cache,
    constants::constants::{EMPTY, HTTP_OK_STATUS},
    helpers::{
        http_helpers::{http_error, http_response},
        parser::Request,
    },
    http::http_handler::{CacheConnection, State},
};

#[allow(non_snake_case)]
#[derive(Deserialize)]
struct LoadCache {
    cachePath: Option<String>,
    cacheName: Option<String>,
}

pub async fn handle_offload_cache(state: State, cache_connection: CacheConnection) -> String {
    let connection = cache_connection.lock().await.take();

    match connection {
        Some(conn) => {
            let _ = conn.close();
            state.lock().await.cache_path.take();
            return http_response(200, HTTP_OK_STATUS, EMPTY);
        }
        None => {
            return http_response(200, HTTP_OK_STATUS, "No cache was loaded");
        }
    }
}

pub async fn handle_load_cache(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
) -> String {
    let load_cache_request: LoadCache = match serde_json::from_str(req.body) {
        Ok(p) => p,
        Err(e) => return http_error(400, &e.to_string()),
    };

    let cache_path: Option<String> = load_cache_request.cachePath;
    let cache_name: Option<String> = load_cache_request.cacheName;

    let mut state = state.lock().await;
    let mut cache_connection = cache_connection.lock().await;

    if cache_path.is_some() && cache_name.is_some() {
        if cache_connection.is_some() {
            let current_connection = cache_connection.take().unwrap();

            if let Err(error) = current_connection.close() {
                eprintln!("Failed to close sqlite connection {}", error.1);
            }
        }

        match connect_cache(cache_path.unwrap(), cache_name.unwrap()) {
            Ok(connection_result) => {
                *cache_connection = Some(connection_result.connection);
                state.cache_path = Some(connection_result.cache_dir);
            }
            Err(error) => return http_error(500, &error.to_string()),
        }
    } else {
        *cache_connection = None;
    }

    return http_response(200, HTTP_OK_STATUS, EMPTY);
}

pub async fn handle_create_cache(req: Request<'_>) -> String {
    let load_cache_request: LoadCache = match serde_json::from_str(req.body) {
        Ok(p) => p,
        Err(e) => return http_error(400, &e.to_string()),
    };

    let cache_path: Option<String> = load_cache_request.cachePath;
    let cache_name: Option<String> = load_cache_request.cacheName;

    match connect_cache(cache_path.unwrap(), cache_name.unwrap()) {
        Ok(connection_result) => {
            let _ = connection_result.connection.close();
            return http_response(200, HTTP_OK_STATUS, EMPTY);
        }
        Err(error) => return http_error(500, &error.to_string()),
    }
}
