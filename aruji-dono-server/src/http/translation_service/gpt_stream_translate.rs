use crate::{
    cache::cache_manager::insert_cache,
    constants::constants::{EMPTY, MODEL_NOT_LOADED},
    helpers::http_helpers::{
        stream_error, write_sse_chunk, write_sse_done, write_sse_finish, write_sse_headers,
        write_sse_role, BoxErr, StreamMeta,
    },
    http::{
        http_handler::{CacheConnection, SpecialMode, State, TranslatorState},
        translation_service::{
            commom::{get_inference_context, lookup_cache, record_translation, CacheLookup},
            special_modes::{
                cache_mode_translation::resolve_cache_mode_single_line,
                translator_mode_translation::resolve_translator_mode_line,
            },
        },
    },
    inference::inference_thread_manager::{InferenceCommand, StreamChunk},
};
use tokio::net::TcpStream;

pub async fn stream_translation(
    text: String,
    stream: &mut TcpStream,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> Result<(), BoxErr> {
    let ctx = {
        let guard = state.lock().await;
        match guard.special_mode {
            SpecialMode::TranslatorMode => {
                drop(guard);
                return stream_translator_mode_processing(
                    stream,
                    cache_connection,
                    translator_state,
                    text,
                )
                .await;
            }
            SpecialMode::CacheOnlyMode => {
                drop(guard);
                return stream_cache_only_mode_processing(stream, cache_connection, text).await;
            }
            SpecialMode::DefaultMode => match get_inference_context(&guard).await {
                Some(c) => c,
                None => {
                    drop(guard);
                    return stream_error(stream, 400, MODEL_NOT_LOADED).await;
                }
            },
        }
    };

    let cache_lookup = match lookup_cache(&cache_connection, &text).await {
        Ok(v) => v,
        Err(e) => return stream_error(stream, 500, &e).await,
    };

    let using_cache = cache_lookup.is_some();

    let meta = StreamMeta::new(EMPTY);
    let mut buf = Vec::with_capacity(1024);

    // Cache hit: stream it and return
    if let Some(CacheLookup::Hit(cached)) = &cache_lookup {
        write_sse_headers(stream).await?;
        write_sse_role(stream, &mut buf, &meta).await?;
        write_sse_chunk(stream, &mut buf, &meta, cached).await?;
        write_sse_finish(stream, &mut buf, &meta).await?;
        write_sse_done(stream).await?;

        record_translation(&state, &text, cached.trim(), true, using_cache).await;

        return Ok(());
    }

    // Cache miss or no cache: run inference
    let (chunk_tx, mut chunk_rx) = tokio::sync::mpsc::channel::<StreamChunk>(32);

    if let Err(e) = ctx
        .sender
        .send(InferenceCommand::TranslateStream {
            text: text.clone(),
            chunk_tx,
            model_config: ctx.model_config,
            pre_configured_model: ctx.pre_configured_model,
        })
        .await
    {
        return stream_error(stream, 500, &e.to_string()).await;
    }

    write_sse_headers(stream).await?;
    write_sse_role(stream, &mut buf, &meta).await?;

    let mut assembled = String::new();
    let mut failed = false;

    while let Some(chunk) = chunk_rx.recv().await {
        match chunk {
            StreamChunk::Token(s) => {
                write_sse_chunk(stream, &mut buf, &meta, &s).await?;
                assembled.push_str(&s);
            }
            StreamChunk::Done => break,
            StreamChunk::Error(e) => {
                eprintln!("Stream error: {e}");
                failed = true;
                break;
            }
        }
    }

    // Only signal a clean finish if the stream actually finished cleanly
    if !failed {
        write_sse_finish(stream, &mut buf, &meta).await?;
    }

    write_sse_done(stream).await?;

    if !failed && !assembled.is_empty() {
        record_translation(&state, &text, assembled.trim(), false, using_cache).await;

        if cache_lookup.is_some() {
            let mut lock = cache_connection.lock().await;
            if let Some(conn) = lock.as_mut() {
                let _ = insert_cache(conn, &text, assembled.trim(), None);
            }
        }
    }

    Ok(())
}

async fn stream_translator_mode_processing(
    stream: &mut TcpStream,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
    text: String,
) -> Result<(), BoxErr> {
    let en = match resolve_translator_mode_line(&translator_state, &cache_connection, &text).await {
        Ok(en) => en,
        Err((code, msg)) => return stream_error(stream, code, &msg).await,
    };

    let meta = StreamMeta::new("translator");
    let mut buf = Vec::with_capacity(1024);

    write_sse_headers(stream).await?;
    write_sse_role(stream, &mut buf, &meta).await?;
    write_sse_chunk(stream, &mut buf, &meta, &en).await?;
    write_sse_finish(stream, &mut buf, &meta).await?;
    write_sse_done(stream).await?;

    Ok(())
}

async fn stream_cache_only_mode_processing(
    stream: &mut TcpStream,
    cache_connection: CacheConnection,
    text: String,
) -> Result<(), BoxErr> {
    let en = match resolve_cache_mode_single_line(&cache_connection, &text).await {
        Ok(en) => en,
        Err((code, msg)) => return stream_error(stream, code, &msg).await,
    };

    let meta = StreamMeta::new("translator");
    let mut buf = Vec::with_capacity(1024);

    write_sse_headers(stream).await?;
    write_sse_role(stream, &mut buf, &meta).await?;
    write_sse_chunk(stream, &mut buf, &meta, &en).await?;
    write_sse_finish(stream, &mut buf, &meta).await?;
    write_sse_done(stream).await?;

    Ok(())
}
