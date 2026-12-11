use crate::{
    cache::cache_manager::insert_cache,
    constants::constants::{HTTP_OK_STATUS, MODEL_NOT_LOADED},
    helpers::{
        http_helpers::{http_error, http_response},
        parser::parse_response_to_open_ai,
    },
    http::{
        http_handler::{CacheConnection, SpecialMode, State, TranslatorState},
        translation_service::{
            commom::{get_inference_context, lookup_cache, record_translation, CacheLookup},
            special_modes::{
                cache_mode_translation::cache_only_mode_processing,
                translator_mode_translation::tranlator_mode_processing,
            },
        },
    },
    inference::inference_thread_manager::InferenceCommand,
};
use tokio::sync::oneshot;

pub async fn translate_single(
    japanese_text: &str,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
    is_gpt_like_output: bool,
) -> String {
    let text = japanese_text.trim();
    let ctx;

    {
        let state = state.lock().await;

        match state.special_mode {
            SpecialMode::TranslatorMode => {
                drop(state);
                return tranlator_mode_processing(
                    &translator_state,
                    &cache_connection,
                    text,
                    is_gpt_like_output,
                )
                .await;
            }
            SpecialMode::CacheOnlyMode => {
                drop(state);
                return cache_only_mode_processing(
                    &cache_connection,
                    japanese_text,
                    is_gpt_like_output,
                )
                .await;
            }
            SpecialMode::DefaultMode => {}
        }

        ctx = match get_inference_context(&state).await {
            Some(c) => c,
            None => return http_error(400, MODEL_NOT_LOADED),
        };
    }

    let cache_lookup = match lookup_cache(&cache_connection, text).await {
        Ok(v) => v,
        Err(e) => return http_error(500, &e),
    };

    let using_cache = cache_lookup.is_some();

    let (reply_tx, reply_rx) = oneshot::channel();

    let (result, from_cache) = match cache_lookup {
        Some(CacheLookup::Hit(cached)) => (cached, true),

        Some(CacheLookup::Miss) => {
            if let Err(e) = ctx
                .sender
                .send(InferenceCommand::Translate {
                    text: text.to_string(),
                    reply: reply_tx,
                    model_config: ctx.model_config,
                    pre_configured_model: ctx.pre_configured_model,
                })
                .await
            {
                return http_error(500, &e.to_string());
            }

            let translation = match reply_rx.await {
                Ok(Ok(r)) => r,
                Ok(Err(e)) => return http_error(500, &e),
                Err(e) => return http_error(500, &e.to_string()),
            };

            let mut lock = cache_connection.lock().await;
            let _ = insert_cache(lock.as_mut().unwrap(), text, translation.trim(), None);

            (translation, false)
        }

        None => {
            if let Err(e) = ctx
                .sender
                .send(InferenceCommand::Translate {
                    text: text.to_string(),
                    reply: reply_tx,
                    model_config: ctx.model_config,
                    pre_configured_model: ctx.pre_configured_model,
                })
                .await
            {
                return http_error(500, &e.to_string());
            }

            match reply_rx.await {
                Ok(Ok(r)) => (r, false),
                Ok(Err(e)) => return http_error(500, &e),
                Err(e) => return http_error(500, &e.to_string()),
            }
        }
    };

    record_translation(&state, text, result.trim(), from_cache, using_cache).await;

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
