use crate::{
    cache::cache_manager::get_cache_by_jp,
    constants::constants::HTTP_OK_STATUS,
    helpers::{
        http_helpers::{http_error, http_response},
        parser::parse_response_to_open_ai,
    },
    http::http_handler::CacheConnection,
};

pub async fn cache_only_mode_processing(
    cache_connection: &CacheConnection,
    japanese_text: &str,
    is_gpt_like_output: bool,
) -> String {
    let result = match resolve_cache_mode_single_line(cache_connection, japanese_text).await {
        Ok(result) => result,
        Err(error) => http_error(error.0, &error.1.to_string()),
    };

    if is_gpt_like_output {
        match serde_json::to_string(&parse_response_to_open_ai(result)) {
            Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
            Err(e) => http_error(500, &e.to_string()),
        }
    } else {
        match serde_json::to_string(&result) {
            Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
            Err(e) => http_error(500, &e.to_string()),
        }
    }
}

pub async fn cache_only_mode_batch_processing(
    cache_connection: &CacheConnection,
    japanese_texts: Vec<String>,
) -> String {
    let cache_connection = cache_connection.lock().await;
    let conn = match cache_connection.as_ref() {
        Some(conn) => conn,
        None => return http_error(400, "cache need to be set before using cache mode"),
    };

    let mut translated_texts = Vec::with_capacity(japanese_texts.len());

    for japanese_text in japanese_texts {
        match get_cache_by_jp(conn, japanese_text.as_ref()) {
            Ok(Some(cached)) => {
                translated_texts.push(cached);
            }
            Ok(None) => {
                translated_texts.push(format!("<== NO CACHE FOUND: {} ==>", japanese_text));
            }
            Err(e) => return http_error(500, &e.to_string()),
        }
    }

    match serde_json::to_string(&translated_texts) {
        Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
        Err(e) => http_error(500, &e.to_string()),
    }
}

pub async fn resolve_cache_mode_single_line(
    cache_connection: &CacheConnection,
    japanese_text: &str,
) -> Result<String, (u16, String)> {
    let cache_connection = cache_connection.lock().await;
    let conn = match cache_connection.as_ref() {
        Some(conn) => conn,
        None => {
            return Err((
                400,
                "cache need to be set before using cache mode".to_string(),
            ))
        }
    };

    match get_cache_by_jp(conn, japanese_text) {
        Ok(Some(cached)) => Ok(cached),
        Ok(None) => Ok(format!("<== NO CACHE FOUND: {} ==>", japanese_text)),
        Err(e) => Err((500, e.to_string())),
    }
}
