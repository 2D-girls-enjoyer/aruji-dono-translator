use anyhow::Result;
use llama_cpp_4::{
    context::LlamaContext,
    llama_batch::LlamaBatch,
    model::{LlamaModel, Special},
    sampling::LlamaSampler,
    token::LlamaToken,
};
use serde::{Deserialize, Serialize};
use std::collections::hash_map::DefaultHasher;
use std::{
    hash::{Hash, Hasher},
    sync::atomic::{AtomicBool, Ordering},
};
use tokio::sync::mpsc;

use crate::{
    helpers::text_utils::{normalize_without_trim_text}, inference::{inference_thread_manager::StreamChunk, model_configuration::ModelConfiguration},
};

const PENALTY_DISABLED_REPEAT: f32 = 1.0;
const PENALTY_DISABLED_FREQ: f32 = 0.0;
const PENALTY_DISABLED_PRESENT: f32 = 0.0;
const PENALTY_DISABLED_LAST_N: i32 = 0;
const MAX_TOKEN_DEFAULT: i32 = 516;

#[derive(Deserialize, Serialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

impl ChatMessage {
    pub fn system(content: impl Into<String>) -> Self {
        Self {
            role: "system".into(),
            content: content.into(),
        }
    }
    pub fn user(content: impl Into<String>) -> Self {
        Self {
            role: "user".into(),
            content: content.into(),
        }
    }
    pub fn assistant(content: impl Into<String>) -> Self {
        Self {
            role: "assistant".into(),
            content: content.into(),
        }
    }
}

/// Shared decode loop. Calls `on_chunk` with each flushed UTF-8 fragment.
/// Returns an error if any llama.cpp operation fails.
fn generate_tokens_into(
    model: &LlamaModel,
    ctx: &mut LlamaContext,
    tokens: Vec<LlamaToken>,
    model_configuration: &ModelConfiguration,
    japanese_string: &str,
    cancel: &AtomicBool,
    mut on_chunk: impl FnMut(&str) -> bool,
) -> Result<bool> {
    if cancel.load(Ordering::Relaxed) {
        return Ok(false);
    }
    ctx.clear_kv_cache();

    if cancel.load(Ordering::Relaxed) {
        return Ok(false);
    }

    let n_tokens = tokens.len();
    if n_tokens == 0 {
        anyhow::bail!("empty prompt");
    }
    let n_ctx_usize = ctx.n_ctx() as usize;
    if n_tokens >= n_ctx_usize {
        anyhow::bail!("prompt too long: {n_tokens} tokens, context is {n_ctx_usize}");
    }

    let n_batch = (ctx.n_batch() as usize).max(1);
    let mut batch = LlamaBatch::new(n_batch, 1);

    for (chunk_idx, chunk) in tokens.chunks(n_batch).enumerate() {
        if cancel.load(Ordering::Relaxed) {
            return Ok(false);
        }
        batch.clear();
        let base = chunk_idx * n_batch;
        for (i, &tok) in chunk.iter().enumerate() {
            let is_last = base + i == n_tokens - 1;
            batch.add(tok, (base + i) as i32, &[0], is_last)?;
        }
        ctx.decode(&mut batch)?;
    }

    let sampler = LlamaSampler::chain_simple(get_sampler(model_configuration, japanese_string));
    let mut pos = n_tokens as i32;

    // Avoid byte_buf entirely for the common case (most tokens decode to
    // valid UTF-8 on their own). Only fall back to buffering on partial
    // multi-byte sequences.
    let mut byte_buf: Vec<u8> = Vec::with_capacity(4);
    let mut tail_buf = String::new();
    let mut n_generated = 0;
    let max_tokens = model_configuration.max_tokens.unwrap_or(MAX_TOKEN_DEFAULT);
    let n_ctx = ctx.n_ctx() as i32;

    let stop_strings: Vec<&str> = model_configuration
        .stop_tokens
        .as_deref()
        .unwrap_or_default()
        .iter()
        .map(|s| s.as_str())
        .collect();
    let max_stop_bytes = stop_strings.iter().map(|s| s.len()).max().unwrap_or(0);

    let mut cancelled = false;

    'generate: loop {
        if cancel.load(Ordering::Relaxed) {
            cancelled = true;
            break;
        }

        if pos >= n_ctx - 1 {
            break;
        }

        let token = sampler.sample(ctx, batch.n_tokens() - 1);

        if model.is_eog_token(token) || n_generated >= max_tokens {
            break;
        }

        byte_buf.extend_from_slice(&model.token_to_bytes(token, Special::Tokenize)?);

        if let Ok(s) = std::str::from_utf8(&byte_buf) {
            tail_buf.push_str(s);
            byte_buf.clear();

            if let Some(idx) = stop_strings.iter().filter_map(|s| tail_buf.find(*s)).min() {
                tail_buf.truncate(idx);
                break 'generate; // post-loop flush emits what's left
            }

            if tail_buf.len() > max_stop_bytes {
                let flush_end = tail_buf.floor_char_boundary(tail_buf.len() - max_stop_bytes);
                if flush_end > 0 {
                    if !on_chunk(&tail_buf[..flush_end]) {
                        break 'generate;
                    }
                    tail_buf.drain(..flush_end);
                }
            }
        }

        batch.clear();
        batch.add(token, pos, &[0], true)?;
        pos += 1;
        n_generated += 1;
        ctx.decode(&mut batch)?;
    }

    if cancelled {
        return Ok(false);
    }

    // flush remainder
    let remaining = tail_buf.trim_end();
    if !remaining.is_empty() {
        on_chunk(remaining);
    }

    if !byte_buf.is_empty() {
        let tail = String::from_utf8_lossy(&byte_buf);
        let tail = tail.trim();
        if !tail.is_empty() {
            on_chunk(tail);
        }
    }

    Ok(true)
}

pub fn translate(
    model: &LlamaModel,
    ctx: &mut LlamaContext,
    tokens: Vec<LlamaToken>,
    model_configuration: &ModelConfiguration,
    japanese_string: &str,
    cancel: &AtomicBool,
) -> Result<String> {
    let cap_hint = model_configuration.max_tokens.unwrap_or(MAX_TOKEN_DEFAULT) as usize * 4;
    let mut output = String::with_capacity(cap_hint);

    let completed = generate_tokens_into(
        model,
        ctx,
        tokens,
        model_configuration,
        japanese_string,
        cancel,
        |chunk| {
            output.push_str(chunk);
            true
        },
    )?;

    if !completed {
        anyhow::bail!("cancelled");
    }

    Ok(output.trim().to_string())
}

pub fn translate_stream(
    model: &LlamaModel,
    ctx: &mut LlamaContext,
    tokens: Vec<LlamaToken>,
    model_configuration: &ModelConfiguration,
    japanese_string: &str,
    chunk_tx: mpsc::Sender<StreamChunk>,
    cancel: &AtomicBool,
) -> Result<()> {
    match generate_tokens_into(
        model,
        ctx,
        tokens,
        model_configuration,
        japanese_string,
        cancel,
        |chunk| {
            chunk_tx
                .blocking_send(StreamChunk::Token(normalize_without_trim_text(chunk)))
                .is_ok()
        },
    ) {
        Ok(true) => {
            let _ = chunk_tx.blocking_send(StreamChunk::Done);
            Ok(())
        }
        Ok(false) => {
            let _ = chunk_tx.blocking_send(StreamChunk::Error("cancelled".to_string()));
            Ok(())
        }
        Err(e) => {
            let _ = chunk_tx.blocking_send(StreamChunk::Error(e.to_string()));
            Err(e)
        }
    }
}

fn get_sampler(
    model_configuration: &ModelConfiguration,
    japanese_string: &str,
) -> Vec<LlamaSampler> {
    let repeat_penalty = model_configuration
        .repeat_penalty
        .unwrap_or(PENALTY_DISABLED_REPEAT);
    let freq_penalty = model_configuration
        .freq_penalty
        .unwrap_or(PENALTY_DISABLED_FREQ);
    let present_penalty = model_configuration
        .present_penalty
        .unwrap_or(PENALTY_DISABLED_PRESENT);
    let last_n_penalty = model_configuration
        .last_n_penalty
        .unwrap_or(PENALTY_DISABLED_LAST_N) as i32;

    let temperature = model_configuration.temperature.unwrap_or(0.0);
    let is_greedy = temperature == 0.0;

    let mut samplers: Vec<LlamaSampler> = Vec::new();

    samplers.push(LlamaSampler::penalties(
        last_n_penalty,
        repeat_penalty,
        freq_penalty,
        present_penalty,
    ));

    if is_greedy {
        samplers.push(LlamaSampler::greedy());
    } else {
        if let Some(top_k) = model_configuration.top_k {
            samplers.push(LlamaSampler::top_k(top_k));
        }
        if let Some(top_p) = model_configuration.top_p {
            samplers.push(LlamaSampler::top_p(top_p, 1));
        }
        if let Some(min_p) = model_configuration.min_p {
            samplers.push(LlamaSampler::min_p(min_p, 1));
        }

        samplers.push(LlamaSampler::temp(temperature));
        samplers.push(LlamaSampler::dist(make_seed(japanese_string)));
    }

    samplers
}

fn make_seed(japanese_string: &str) -> u32 {
    let mut hasher = DefaultHasher::new();
    japanese_string.hash(&mut hasher);
    hasher.finish() as u32
}
