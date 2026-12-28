mod cache;
mod constants;
mod hardware;
mod helpers;
mod http;
mod inference;
mod pre_configured_models;

use crate::constants::constants::{DEFAULT_TRANSLATOR_PLACEHOLDER, EMPTY, MAX_TRANSLATIONS};
use crate::helpers::http_helpers::{send_response, CORS_PREFLIGHT};
use crate::helpers::parser::{parse_request, read_request};
use crate::http::http_handler::SpecialMode::DefaultMode;
use crate::http::http_handler::{
    handle_http, AppState, CacheConnection, State, TranslatorModeState, TranslatorState,
};
use crate::http::translate_handler::handle_translate_openai_chat_stream;
use crate::inference::inference_thread_manager::InferenceCommand;
use anyhow::Result;
use llama_cpp_4::llama_backend::LlamaBackend;
use serde::Deserialize;
use std::collections::VecDeque;
use std::{env, sync::Arc};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{mpsc, oneshot, Mutex};

#[derive(Deserialize)]
struct StreamFlag {
    #[serde(default)]
    stream: bool,
}

#[tokio::main]
async fn main() -> Result<()> {
    // Future CUDA  support because dev is lazy
    // #[cfg(windows)]
    // disable_cuda_on_old_driver();

    let mut port = String::from("14366");
    let mut args = env::args().skip(1);

    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--port" => {
                if let Some(v) = args.next() {
                    port = v;
                }
            }
            _ => {}
        }
    }

    let listen_address = format!("0.0.0.0:{}", port);
    let llama_backend = Arc::new(LlamaBackend::init()?);
    let (shutdown_tx, mut shutdown_rx) = tokio::sync::watch::channel(false);

    let state: State = Arc::new(Mutex::new(AppState {
        llama_backend,
        sender: None,
        model_path: EMPTY.to_string(),
        model_config: None,
        pre_configured_model: None,
        balance: None,
        shutdown_tx,
        cache_path: None,
        special_mode: DefaultMode,
        cancel: None,
        latest_translations: VecDeque::with_capacity(MAX_TRANSLATIONS),
        line_size_threshold: 0,
    }));
    let cache_connection: CacheConnection = Arc::new(Mutex::new(None));
    let translator_mode_state: TranslatorState = Arc::new(Mutex::new(TranslatorModeState {
        label_placeholder: None,
        translation_placeholder: DEFAULT_TRANSLATOR_PLACEHOLDER.to_string(),
        translations: VecDeque::with_capacity(MAX_TRANSLATIONS),
    }));

    let listener = TcpListener::bind(&listen_address)
        .await
        .expect("Failed to bind");

    println!("Server listening on {}", listen_address);

    loop {
        tokio::select! {
            result = listener.accept() => {
                match result {
                    Ok((stream, peer)) => {
                        let state_clone = Arc::clone(&state);
                        let cache_connection_clone = Arc::clone(&cache_connection);
                        let translator_state = Arc::clone(&translator_mode_state);
                        tokio::spawn(async move {
                            if let Err(e) = handle(stream, state_clone, cache_connection_clone, translator_state).await {
                                eprintln!("[{}] error: {}", peer, e);
                            }
                        });
                    }
                    Err(e) => eprintln!("accept error: {}", e),
                }
            }
            _ = shutdown_rx.changed() => {
                println!("It's over...");
                break;
            }
        }
    }
    Ok(())
}

// Future CUDA support because dev is lazy
// #[cfg(windows)]
// fn disable_cuda_on_old_driver() {
//     unsafe {
//         let Ok(lib) = libloading::Library::new("nvcuda.dll") else { return };
//         let Ok(get) = lib.get::<unsafe extern "system" fn(*mut i32) -> i32>(b"cuDriverGetVersion\0")
//         else { return };
//         let mut v = 0;
//         if get(&mut v) != 0 || v < 12090 {
//             eprintln!("NVIDIA driver too old for CUDA 12.9, using Vulkan");
//             env::set_var("CUDA_VISIBLE_DEVICES", "-1");
//         }
//     }
// }

async fn handle(
    mut stream: TcpStream,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let raw = read_request(&mut stream).await?;
    let req = parse_request(&raw)?;

    if req.method.eq_ignore_ascii_case("OPTIONS") {
        use tokio::io::AsyncWriteExt;
        stream.write_all(CORS_PREFLIGHT.as_bytes()).await?;
        return Ok(());
    }

    if req.method.eq_ignore_ascii_case("POST") && req.path == "/v1/chat/completions" {
        if is_stream_request(req.body.as_bytes()) {
            return handle_translate_openai_chat_stream(
                req,
                &mut stream,
                state,
                cache_connection,
                translator_state,
            )
            .await;
        }
    }

    let response = handle_http(req, state, cache_connection, translator_state).await;
    send_response(&mut stream, response).await?;
    Ok(())
}

#[inline]
fn is_stream_request(body: &[u8]) -> bool {
    serde_json::from_slice::<StreamFlag>(body)
        .map(|f| f.stream)
        .unwrap_or(false)
}

async fn shutdown_and_wait(sender: mpsc::Sender<InferenceCommand>) {
    let (done_tx, done_rx) = oneshot::channel();
    let _ = sender
        .send(InferenceCommand::Shutdown { done: done_tx })
        .await;
    let _ = done_rx.await;
    eprintln!("Thread confirmed dead, VRAM freed");
}