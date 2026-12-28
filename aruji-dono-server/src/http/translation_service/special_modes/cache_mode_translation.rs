use crate::{
    cache::cache_manager::get_cache_by_jp, constants::constants::HTTP_OK_STATUS, helpers::{
        http_helpers::{http_error, http_response}, parser::parse_response_to_open_ai, text_utils::line_breaker,
    }, http::http_handler::CacheConnection,
};

pub async fn cache_only_mode_processing(
    cache_connection: &CacheConnection,
    japanese_text: &str,
    is_gpt_like_output: bool,
    line_breaker_threshold: i8,
) -> String {
    let mut result = match resolve_cache_mode_single_line(cache_connection, japanese_text).await {
        Ok(result) => result,
        Err(error) => http_error(error.0, &error.1.to_string()),
    };

    if line_breaker_threshold > 0i8 {
        result = line_breaker(&result, line_breaker_threshold as usize)
    }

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
    line_breaker_threshold: i8,
) -> String {
    let cache_connection = cache_connection.lock().await;
    let conn = match cache_connection.as_ref() {
        Some(conn) => conn,
        None => return http_error(400, "cache need to be set before using cache mode"),
    };

    let mut translated_texts = Vec::with_capacity(japanese_texts.len());
    

    //Ugly code so it dont need check if need to break everytime perf here is mandatory
    if line_breaker_threshold > 0i8 {
        for japanese_text in japanese_texts {
            match get_cache_by_jp(conn, japanese_text.as_ref()) {
                Ok(Some(cached)) => {
                    translated_texts.push(line_breaker(&cached, line_breaker_threshold as usize));
                }
                Ok(None) => {
                    translated_texts.push(
                        line_breaker(
                            &format!("<== NO CACHE FOUND: {} ==>", japanese_text),
                            line_breaker_threshold as usize
                        )
                    );
                }
                Err(e) => return http_error(500, &e.to_string()),
            }
        }
    } else {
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
