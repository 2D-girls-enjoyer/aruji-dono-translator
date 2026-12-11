use std::{
    any::Any,
    num::NonZeroU32,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
};

use crate::{
    helpers::{sanitize::sanitize_jp_text, text_utils::normalize_text},
    inference::{
        model_configuration::ModelConfiguration,
        translate::{translate, translate_stream},
    },
    pre_configured_models::{get_configurations, get_model_prompt_token, PreConfiguredModels},
};
use llama_cpp_4::{
    context::params::LlamaContextParams,
    llama_backend::LlamaBackend,
    model::{params::LlamaModelParams, LlamaModel},
};
use tokio::sync::{mpsc, oneshot};

const DEFAULT_CTX_SIZE: i32 = 512;

pub enum StreamChunk {
    Token(String),
    Done,
    Error(String),
}

pub enum InferenceCommand {
    Translate {
        text: String,
        reply: oneshot::Sender<Result<String, String>>,
        model_config: ModelConfiguration,
        pre_configured_model: Option<PreConfiguredModels>,
    },
    TranslateMany {
        texts: Vec<String>,
        reply: oneshot::Sender<Result<Vec<String>, String>>,
        model_config: ModelConfiguration,
        pre_configured_model: Option<PreConfiguredModels>,
    },
    TranslateStream {
        text: String,
        chunk_tx: mpsc::Sender<StreamChunk>,
        model_config: ModelConfiguration,
        pre_configured_model: Option<PreConfiguredModels>,
    },
    Shutdown {
        done: oneshot::Sender<()>,
    },
}

pub struct InferenceHandle {
    pub tx: mpsc::Sender<InferenceCommand>,
    pub cancel: Arc<AtomicBool>,
}

/// Extracts a human-readable message from a caught panic payload.
fn panic_message(payload: &(dyn Any + Send)) -> String {
    if let Some(s) = payload.downcast_ref::<&str>() {
        s.to_string()
    } else if let Some(s) = payload.downcast_ref::<String>() {
        s.clone()
    } else {
        "unknown panic in inference thread".to_string()
    }
}

/// Holds everything produced by the startup phase (model load, chat
/// template extraction, context creation) so it can all be attempted
/// inside a single catch_unwind boundary.
//Create a thread to infer with llama and return a Sender for whoever use send whatever to the thread spawned
pub async fn spawn_inference_thread(
    llama_backend: Arc<LlamaBackend>,
    model_path: PathBuf,
    n_gpu_layers: u32,
    n_cpu_layers: u32,
    pre_config: Option<PreConfiguredModels>,
    model_config: &Option<ModelConfiguration>,
) -> Result<InferenceHandle, String> {
    let (tx, mut rx) = mpsc::channel::<InferenceCommand>(4);
    let (done_tx, done_rx) = oneshot::channel();

    let cancel = Arc::new(AtomicBool::new(false));
    let cancel_thread = cancel.clone();

    let ctx_size: i32;

    match pre_config {
        Some(pre_configured_models) => {
            ctx_size = get_configurations(&pre_configured_models)
                .max_tokens
                .unwrap_or(DEFAULT_CTX_SIZE);
        }
        None => match model_config {
            Some(model_configuration) => {
                ctx_size = model_configuration.max_tokens.unwrap_or(DEFAULT_CTX_SIZE);
            }
            None => {
                ctx_size = DEFAULT_CTX_SIZE;
            }
        },
    }

    std::thread::spawn(move || {
        // --- Step 1: load model (panic-safe) ---
        let model_result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            load_model(&llama_backend, &model_path, n_gpu_layers)
        }));

        let model = match model_result {
            Ok(Ok(m)) => m,
            Ok(Err(e)) => {
                let _ = done_tx.send(Err(e));
                return;
            }
            Err(panic_payload) => {
                let _ = done_tx.send(Err(format!(
                    "Model loading panicked: {}",
                    panic_message(panic_payload.as_ref())
                )));
                return;
            }
        };

        // --- Step 2: chat template extraction (panic-safe) ---
        let template_result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            if matches!(pre_config, Some(PreConfiguredModels::VnQ5Llm)) {
                None
            } else {
                model.get_chat_template(8192).ok()
            }
        }));

        let model_chat_template = match template_result {
            Ok(t) => t,
            Err(panic_payload) => {
                let _ = done_tx.send(Err(format!(
                    "Chat template extraction panicked: {}",
                    panic_message(panic_payload.as_ref())
                )));
                return;
            }
        };

        // --- Step 3: create context (panic-safe) ---
        // `model` stays owned in this scope for the rest of the thread's life,
        // so `ctx`'s borrow of it remains valid.
        let ctx_result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            model.new_context(
                &llama_backend,
                LlamaContextParams::default()
                    .with_n_threads(n_cpu_layers as i32)
                    .with_n_threads_batch(n_cpu_layers as i32)
                    .with_n_ctx(NonZeroU32::new(ctx_size as u32)),
            )
        }));

        let mut ctx = match ctx_result {
            Ok(Ok(c)) => c,
            Ok(Err(e)) => {
                let _ = done_tx.send(Err(format!("Error creating model context: {e}")));
                return;
            }
            Err(panic_payload) => {
                let _ = done_tx.send(Err(format!(
                    "Context creation panicked: {}",
                    panic_message(panic_payload.as_ref())
                )));
                return;
            }
        };

        let mut shutdown_signal: Option<oneshot::Sender<()>> = None;

        eprintln!("Inference thread ready");

        let _ = done_tx.send(Ok(true));

        while let Some(cmd) = rx.blocking_recv() {
            match cmd {
                InferenceCommand::Translate {
                    text,
                    reply,
                    model_config,
                    pre_configured_model,
                } => {
                    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                        send_to_translation(
                            &model,
                            &mut ctx,
                            &model_config,
                            &pre_configured_model,
                            &text,
                            &model_chat_template,
                            &cancel_thread,
                        )
                    }));

                    let final_result = match result {
                        Ok(r) => r,
                        Err(panic_payload) => Err(format!(
                            "Translation panicked: {}",
                            panic_message(panic_payload.as_ref())
                        )),
                    }
                    .map(|s| normalize_text(&s));

                    let _ = reply.send(final_result);
                }
                InferenceCommand::TranslateStream {
                    text,
                    chunk_tx,
                    model_config,
                    pre_configured_model,
                } => {
                    if let Some(value) = &pre_configured_model {
                        let token_result =
                            std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                                get_model_prompt_token(
                                    value,
                                    &model,
                                    &sanitize_jp_text(&text),
                                    &model_chat_template,
                                )
                            }));

                        match token_result {
                            Ok(None) => {
                                let _ = chunk_tx.blocking_send(StreamChunk::Error(
                                    "Could not tokenize".to_string(),
                                ));
                            }
                            Ok(Some(t)) => {
                                let stream_result =
                                    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                                        translate_stream(
                                            &model,
                                            &mut ctx,
                                            t,
                                            &model_config,
                                            &text,
                                            chunk_tx.clone(),
                                            &cancel_thread,
                                        )
                                    }));

                                match stream_result {
                                    Ok(Ok(())) => {}
                                    Ok(Err(e)) => {
                                        eprintln!("translate_stream error: {e}");
                                        let _ = chunk_tx.blocking_send(StreamChunk::Error(
                                            format!("translate_stream error: {e}"),
                                        ));
                                    }
                                    Err(panic_payload) => {
                                        let msg = format!(
                                            "translate_stream panicked: {}",
                                            panic_message(panic_payload.as_ref())
                                        );
                                        eprintln!("{msg}");
                                        let _ = chunk_tx.blocking_send(StreamChunk::Error(msg));
                                    }
                                }
                            }
                            Err(panic_payload) => {
                                let msg = format!(
                                    "Tokenization panicked: {}",
                                    panic_message(panic_payload.as_ref())
                                );
                                eprintln!("{msg}");
                                let _ = chunk_tx.blocking_send(StreamChunk::Error(msg));
                            }
                        }
                    } else {
                        let _ = chunk_tx.blocking_send(StreamChunk::Error(
                            "Unsupported custom prompt".to_string(),
                        ));
                    }
                }
                InferenceCommand::TranslateMany {
                    texts,
                    reply,
                    model_config,
                    pre_configured_model,
                } => {
                    let mut results = Vec::new();
                    let mut error: Option<String> = None;

                    for text in texts {
                        if cancel_thread.load(Ordering::Relaxed) {
                            error = Some("cancelled".to_string());
                            break;
                        }

                        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                            send_to_translation(
                                &model,
                                &mut ctx,
                                &model_config,
                                &pre_configured_model,
                                &text,
                                &model_chat_template,
                                &cancel_thread,
                            )
                        }));

                        match result {
                            Ok(Ok(r)) => results.push(normalize_text(&r)),
                            Ok(Err(e)) => {
                                error = Some(e);
                                break;
                            }
                            Err(panic_payload) => {
                                error = Some(format!(
                                    "Translation panicked: {}",
                                    panic_message(panic_payload.as_ref())
                                ));
                                break;
                            }
                        }
                    }

                    let _ = match error {
                        Some(e) => reply.send(Err(e)),
                        None => reply.send(Ok(results)),
                    };
                }
                InferenceCommand::Shutdown { done } => {
                    shutdown_signal = Some(done);
                    break;
                }
            }
        }

        if let Some(done) = shutdown_signal {
            let _ = done.send(());
        }
        eprintln!("Model unloaded, VRAM freed");
    });

    match done_rx.await {
        Ok(Ok(_)) => Ok(InferenceHandle { tx, cancel }),
        Ok(Err(e)) => Err(e),
        Err(_recv_error) => {
            Err("Inference thread ended unexpectedly before signaling readiness".to_string())
        }
    }
}

fn load_model(
    backend: &Arc<LlamaBackend>,
    model_path: &PathBuf,
    n_gpu_layers: u32,
) -> Result<LlamaModel, String> {
    LlamaModel::load_from_file(
        backend,
        model_path,
        &LlamaModelParams::default().with_n_gpu_layers(n_gpu_layers),
    )
    .map_err(|e| format!("Model load failed: {e}"))
}

fn send_to_translation(
    model: &LlamaModel,
    ctx: &mut llama_cpp_4::context::LlamaContext,
    model_config: &ModelConfiguration,
    pre_configured_models: &Option<PreConfiguredModels>,
    japanese_text: &str,
    model_chat_template: &Option<String>,
    cancel: &AtomicBool,
) -> Result<String, String> {
    if let Some(value) = pre_configured_models {
        let token = get_model_prompt_token(
            value,
            model,
            &sanitize_jp_text(japanese_text),
            model_chat_template,
        );

        if token.is_none() {
            return Err("Could not tokenize japanese text with the prompt".to_string());
        }

        match translate(
            model,
            ctx,
            token.unwrap(),
            model_config,
            japanese_text,
            cancel,
        ) {
            Ok(translation) => Ok(translation),
            Err(err) => Err(err.to_string()),
        }
    } else {
        Err("Unsupported custom prompt and model config".to_string())
    }
}
