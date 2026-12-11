use crate::{
    cache::cache_manager::{resolve_or_insert_batch, ResolvedLine},
    constants::constants::{HTTP_OK_STATUS, MAX_TRANSLATIONS, ORIGINAL_TOKEN},
    helpers::{
        http_helpers::{http_error, http_response},
        parser::parse_response_to_open_ai,
        text_utils::replace_token,
    },
    http::http_handler::{CacheConnection, TranslationEntry, TranslatorState},
};

pub async fn tranlator_mode_processing(
    translator_state: &TranslatorState,
    cache_connection: &CacheConnection,
    jp: &str,
    is_gpt_like_output: bool,
) -> String {
    let en = match resolve_translator_mode_line(translator_state, cache_connection, jp).await {
        Ok(en) => en,
        Err((code, msg)) => return http_error(code, &msg),
    };

    let json = if is_gpt_like_output {
        serde_json::to_string(&parse_response_to_open_ai(en))
    } else {
        serde_json::to_string(&en)
    };

    match json {
        Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
        Err(e) => http_error(500, &e.to_string()),
    }
}

pub async fn translator_mode_batch_processing(
    translator_state: &TranslatorState,
    cache_connection: &CacheConnection,
    jp: Vec<String>,
) -> String {
    if jp.is_empty() {
        return http_response(200, HTTP_OK_STATUS, "[]");
    }
    let count = jp.len();

    let (placeholder, label) = {
        let s = translator_state.lock().await;
        (
            s.translation_placeholder.clone(),
            s.label_placeholder.clone(),
        )
    };

    let jp_trimmed: Vec<String> = jp.iter().map(|l| l.trim().to_owned()).collect();

    let render = |line: &str| replace_token(&placeholder, ORIGINAL_TOKEN, line).into_owned();

    let results: Vec<ResolvedLine> = {
        let mut guard = cache_connection.lock().await;
        let Some(conn) = guard.as_mut() else {
            return http_error(500, "translation cache is not available");
        };
        match resolve_or_insert_batch(conn, &jp_trimmed, label.as_deref(), &render) {
            Ok(out) => out,
            Err(e) => return http_error(500, &e.to_string()),
        }
    };

    {
        let mut state = translator_state.lock().await;
        let start = count.saturating_sub(MAX_TRANSLATIONS);
        for (j, r) in jp_trimmed[start..].iter().zip(&results[start..]) {
            state.push_translation(TranslationEntry {
                jp: j.clone(),
                translation: r.en.clone(),
                label: r.label.clone(),
                from_cache: r.from_cache,
            });
        }
    }

    let body: Vec<&str> = results.iter().map(|r| r.en.as_str()).collect();
    match serde_json::to_string(&body) {
        Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
        Err(e) => http_error(500, &e.to_string()),
    }
}

pub async fn resolve_translator_mode_line(
    translator_state: &TranslatorState,
    cache_connection: &CacheConnection,
    jp: &str,
) -> Result<String, (u16, String)> {
    let jp = jp.trim();

    let (placeholder, label) = {
        let s = translator_state.lock().await;
        (
            s.translation_placeholder.clone(),
            s.label_placeholder.clone(),
        )
    };

    let render = |line: &str| replace_token(&placeholder, ORIGINAL_TOKEN, line).into_owned();

    let resolved: ResolvedLine = {
        let lines = [jp.to_owned()];
        let mut guard = cache_connection.lock().await;
        let Some(conn) = guard.as_mut() else {
            return Err((500, "translation cache is not available".to_owned()));
        };
        match resolve_or_insert_batch(conn, &lines, label.as_deref(), &render) {
            Ok(mut out) => out.remove(0),
            Err(e) => return Err((500, e.to_string())),
        }
    };

    let en = resolved.en.clone();

    {
        let mut state = translator_state.lock().await;
        state.push_translation(TranslationEntry {
            jp: jp.to_owned(),
            translation: resolved.en,
            label: resolved.label,
            from_cache: resolved.from_cache,
        });
    }

    Ok(en)
}
