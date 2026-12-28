use crate::{
    cache::cache_manager::{get_cache_by_jp, insert_cache_batch_if_absent}, constants::constants::{HTTP_OK_STATUS, MODEL_NOT_LOADED}, helpers::{http_helpers::{http_error, http_response}, text_utils::line_breaker}, http::{
        http_handler::{
            CacheConnection, DefaultModeTranslationEntry,
            SpecialMode::{CacheOnlyMode, DefaultMode, TranslatorMode},
            State, TranslatorState,
        }, translation_service::{
            commom::{InferenceContext, get_inference_context}, special_modes::{
                cache_mode_translation::cache_only_mode_batch_processing,
                translator_mode_translation::translator_mode_batch_processing,
            },
        },
    }, inference::inference_thread_manager::InferenceCommand,
};
use rusqlite::TransactionBehavior;
use std::collections::HashMap;
use tokio::sync::oneshot;

enum Slot {
    Hit(String),
    Miss(usize),
}

struct Resolved {
    text: String,
    from_cache: bool,
}

pub async fn translate_array_content(
    content: Vec<String>,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> String {
    let (ctx, line_size_threshold) = {
        let state = state.lock().await;
        match state.special_mode {
            DefaultMode => {}
            CacheOnlyMode => {
                let line_size_threshold = state.line_size_threshold;
                drop(state);
                return cache_only_mode_batch_processing(
                    &cache_connection, 
                    content,
                    line_size_threshold
                ).await;
            }
            TranslatorMode => {
                drop(state);
                return translator_mode_batch_processing(&translator_state, &cache_connection, content).await;
            }
        }
        
        (
            match get_inference_context(&state) {
                Some(c) => c,
                None => return http_error(400, MODEL_NOT_LOADED),
            },
            state.line_size_threshold
        )
    };

    let jps: Vec<&str> = content.iter().map(|s| s.trim()).collect();

    let (resolved, using_cache) = match lookup_cache(&cache_connection, &jps).await {
        Err(e) => return http_error(500, &e),

        Ok(Some((slots, misses))) => {
            let llm = if misses.is_empty() {
                Vec::new()
            } else {
                match infer(ctx, misses.clone()).await {
                    Ok(v) => v,
                    Err(e) => return http_error(500, &e),
                }
            };

            if let Err(e) = save_misses(&cache_connection, &misses, &llm).await {
                return http_error(500, &e);
            }

            let resolved: Vec<Resolved> = slots
                .into_iter()
                .map(|s| match s {
                    Slot::Hit(text) => Resolved { text, from_cache: true },
                    Slot::Miss(i) => Resolved { text: llm[i].clone(), from_cache: false },
                })
                .collect();
            (resolved, true)
        }

        Ok(None) => {
            let texts = jps.iter().map(|s| s.to_string()).collect();
            match infer(ctx, texts).await {
                Ok(v) => (
                    v.into_iter().map(|text| Resolved { text, from_cache: false }).collect(),
                    false,
                ),
                Err(e) => return http_error(500, &e),
            }
        }
    };

    // Record in latest_translations
    {
        let mut guard = state.lock().await;
        for (jp, r) in jps.iter().zip(&resolved) {
            guard.push_translation(DefaultModeTranslationEntry {
                jp: jp.to_string(),
                translation: r.text.clone(),
                label: None,
                from_cache: r.from_cache,
                using_cache,
            });
        }
    }


    let out: Vec<String> = match line_size_threshold > 0i8 {
        true => resolved.into_iter().map(|r| 
            line_breaker(&r.text, line_size_threshold as usize)
        ).collect(),
        false => resolved.into_iter().map(|r| r.text).collect(),
    };

    match serde_json::to_string(&out) {
        Ok(json) => http_response(200, HTTP_OK_STATUS, &json),
        Err(e) => http_error(500, &e.to_string()),
    }
}

async fn lookup_cache(
    cache_connection: &CacheConnection,
    jps: &[&str],
) -> Result<Option<(Vec<Slot>, Vec<String>)>, String> {
    let lock = cache_connection.lock().await;
    let Some(conn) = lock.as_ref() else {
        return Ok(None);
    };

    let mut slots = Vec::with_capacity(jps.len());
    let mut misses: Vec<String> = Vec::new();
    let mut miss_idx: HashMap<&str, usize> = HashMap::new();

    for &jp in jps {
        match get_cache_by_jp(conn, jp).map_err(|e| e.to_string())? {
            Some(cached) => slots.push(Slot::Hit(cached)),
            None => {
                let idx = *miss_idx.entry(jp).or_insert_with(|| {
                    misses.push(jp.to_owned());
                    misses.len() - 1
                });
                slots.push(Slot::Miss(idx));
            }
        }
    }
    Ok(Some((slots, misses)))
}

// Sends texts to the inference thread and returns trimmed translations.
async fn infer(ctx: InferenceContext, texts: Vec<String>) -> Result<Vec<String>, String> {
    let expected = texts.len();
    let (reply, reply_rx) = oneshot::channel();

    ctx.sender
        .send(InferenceCommand::TranslateMany {
            texts,
            reply,
            model_config: ctx.model_config,
            pre_configured_model: ctx.pre_configured_model,
        })
        .await
        .map_err(|e| e.to_string())?;

    let out = reply_rx.await.map_err(|e| e.to_string())??;
    if out.len() != expected {
        return Err("translation count mismatch".into());
    }
    Ok(out)
}

async fn save_misses(
    cache_connection: &CacheConnection,
    misses: &[String],
    llm: &[String],
) -> Result<(), String> {
    if misses.is_empty() {
        return Ok(());
    }
    let mut lock = cache_connection.lock().await;
    let conn = lock.as_mut().ok_or("cache save failed: connection is None")?;

    let tx = conn
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|e| format!("cache save begin failed: {e}"))?;

    let entries = misses.iter().zip(llm).map(|(j, t)| (j.as_str(), t.as_str()));
    insert_cache_batch_if_absent(&tx, entries, None)
        .map_err(|e| format!("cache save insert failed: {e}"))?;

    tx.commit().map_err(|e| format!("cache save commit failed: {e}"))
}