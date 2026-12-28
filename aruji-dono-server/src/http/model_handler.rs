use crate::{
    cache::cache_manager::connect_cache,
    constants::constants::{EMPTY, HTTP_OK_STATUS, MODEL_ALREADY_LOADED, MODEL_NOT_LOADED},
    hardware::hardware_auto_detect::{detect_backend, recommended_threads},
    helpers::{
        http_helpers::{http_error, http_response},
        parser::Request,
    },
    http::http_handler::{AppState, CacheConnection, SpecialMode, State},
    inference::{
        inference_thread_manager::spawn_inference_thread,
        model_configuration::{ModelBalanceType, ModelConfiguration},
        model_split_counter::calculate_gpu_layer,
    },
    pre_configured_models::{get_model_path, PreConfiguredModels},
    shutdown_and_wait,
};
use rusqlite::Connection;
use serde::Deserialize;
use std::{
    path::PathBuf,
    sync::{atomic::Ordering, Arc},
};
use tokio::sync::MutexGuard;

#[allow(non_snake_case)]
#[derive(Deserialize)]
struct LoadModel {
    path: Option<String>,
    preConfig: Option<PreConfiguredModels>,
    balance: ModelBalanceType,
    cachePath: Option<String>,
    cacheName: Option<String>,
    lineSizeThreshold: Option<i8>,
}

#[allow(non_snake_case)]
#[derive(Deserialize)]
struct SwitchOnTranslatorMode {
    cachePath: String,
    cacheName: String,
}

#[allow(non_snake_case)]
#[derive(Deserialize)]
struct SwitchOnCacheOnlyMode {
    cachePath: String,
    cacheName: String,
    lineSizeThreshold: Option<i8>,
}

// SPECIAL MODE HANDLERS
pub async fn handle_switch_on_translator_mode(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
) -> String {
    let switch_on_translator_mode: SwitchOnTranslatorMode = match serde_json::from_str(req.body) {
        Ok(sotm) => sotm,
        Err(e) => return http_error(400, &e.to_string()),
    };

    if let Err(error) = set_cache_and_special_mode(
        state,
        cache_connection,
        switch_on_translator_mode.cachePath,
        switch_on_translator_mode.cacheName,
        None,
        SpecialMode::TranslatorMode,
    )
    .await
    {
        return http_error(500, error.as_ref());
    }

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_switch_off_translator_mode(
    state: State,
    cache_connection: CacheConnection,
) -> String {
    let mut state = state.lock().await;
    let connection = cache_connection.lock().await.take();

    offload_cache_and_special_mode(&mut state, connection, true);

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_switch_on_cache_only_mode(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
) -> String {
    let switch_on_cache_only_mode: SwitchOnCacheOnlyMode = match serde_json::from_str(req.body) {
        Ok(socom) => socom,
        Err(e) => return http_error(400, &e.to_string()),
    };

    if let Err(error) = set_cache_and_special_mode(
        state,
        cache_connection,
        switch_on_cache_only_mode.cachePath,
        switch_on_cache_only_mode.cacheName,
        switch_on_cache_only_mode.lineSizeThreshold,
        SpecialMode::CacheOnlyMode,
    )
    .await
    {
        return http_error(500, error.as_ref());
    }

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_switch_off_cache_only_mode(
    state: State,
    cache_connection: CacheConnection,
) -> String {
    let mut state = state.lock().await;
    let connection = cache_connection.lock().await.take();

    offload_cache_and_special_mode(&mut state, connection, true);

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

// USUAL MODEL LOADS
pub async fn handle_offload_model(state: State) -> String {
    let mut state = state.lock().await;

    match offload_model(&mut state).await {
        Ok(()) => http_response(200, HTTP_OK_STATUS, EMPTY),
        Err(_) => http_response(200, HTTP_OK_STATUS, MODEL_NOT_LOADED),
    }
}

pub async fn handle_load_model(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
) -> String {
    {
        let mut state = state.lock().await;
        let mut cache_connection = cache_connection.lock().await;
        let _ = offload_current_mode(&mut state, cache_connection.take()).await;
        state.special_mode = SpecialMode::DefaultMode;
    }

    let load_model_request: LoadModel = match serde_json::from_str(req.body) {
        Ok(lm) => lm,
        Err(e) => return http_error(400, &e.to_string()),
    };

    let path: String;
    let model_config: Option<ModelConfiguration>;
    let pre_config: Option<PreConfiguredModels>;
    let cache_path: Option<String>;
    let cache_name: Option<String>;
    let line_size_threshold: i8;

    if load_model_request.preConfig.is_some() {
        let pre_configured_models = load_model_request.preConfig.unwrap();
        path = get_model_path(&pre_configured_models);
        model_config = None;
        pre_config = Some(pre_configured_models);
        cache_path = load_model_request.cachePath;
        cache_name = load_model_request.cacheName;
        line_size_threshold = load_model_request.lineSizeThreshold.unwrap_or(0);
    } else {
        if load_model_request.path.is_none() {
            return http_error(400, "No path or pre configured model provided");
        }

        path = load_model_request.path.unwrap();

        //temporary until BYOM support
        model_config = Some(ModelConfiguration {
            n_ctx: None,
            max_tokens: None,
            temperature: None,
            repeat_penalty: None,
            freq_penalty: None,
            present_penalty: None,
            last_n_penalty: None,
            top_p: None,
            top_k: None,
            min_p: None,
            stop_tokens: None,
        });
        pre_config = None;
        cache_path = None;
        cache_name = None;
        line_size_threshold = 0;
    }

    let mut state = state.lock().await;
    let mut cache_connection = cache_connection.lock().await;

    state.model_config = model_config.clone();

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
        state.cache_path = None;
    }

    if state.model_path == path {
        if let Some(balance) = state.balance.as_ref() {
            if load_model_request.balance == *balance {
                return http_response(200, HTTP_OK_STATUS, MODEL_ALREADY_LOADED);
            }
        }
    }

    if let Some(sender) = state.sender.take() {
        if let Some(cancel) = state.cancel.take() {
            cancel.store(true, Ordering::Relaxed);
        }

        shutdown_and_wait(sender).await;
        state.model_path = EMPTY.to_string();
        eprintln!("Previous model unloaded");
    }

    let n_cpu_layers = recommended_threads() as u32;
    let model_path = PathBuf::from(&path);
    let n_gpu_layers: u32;

    match &load_model_request.balance {
        ModelBalanceType::GPU => {
            println!("GPU mode chosen");
            n_gpu_layers = 999;
        }
        ModelBalanceType::CPU => {
            println!("CPU mode chosen");
            n_gpu_layers = 0;
        }
        ModelBalanceType::AUTO => {
            println!("AUTO mode chosen");
            n_gpu_layers = calculate_gpu_layer(detect_backend(), &model_path);
        }
    }

    match spawn_inference_thread(
        Arc::clone(&state.llama_backend),
        model_path,
        n_gpu_layers,
        n_cpu_layers,
        pre_config,
        &model_config,
    )
    .await
    {
        Ok(handle) => {
            state.sender = Some(handle.tx);
            state.cancel = Some(handle.cancel);
            state.balance = Some(load_model_request.balance);
            state.model_path = path.clone();
            state.pre_configured_model = pre_config;
            state.line_size_threshold = line_size_threshold;

            eprintln!("Loaded model: {}", path);

            #[cfg(target_os = "windows")]
            trim_working_set();

            http_response(200, HTTP_OK_STATUS, EMPTY)
        }
        Err(error) => http_error(500, &error),
    }
}

#[cfg(windows)]
fn trim_working_set() {
    use windows::Win32::System::ProcessStatus::K32EmptyWorkingSet;
    use windows::Win32::System::Threading::GetCurrentProcess;
    unsafe {
        let _ = K32EmptyWorkingSet(GetCurrentProcess());
    }
}

async fn set_cache_and_special_mode(
    state: State,
    cache_connection: CacheConnection,
    cache_path: String,
    cache_name: String,
    line_size_threshold: Option<i8>,
    special_mode: SpecialMode,
) -> Result<(), String> {
    {
        let mut cache_connection = cache_connection.lock().await;
        let mut state = state.lock().await;

        let _ = offload_current_mode(&mut state, cache_connection.take()).await;

        if let Some(current_connection) = cache_connection.take() {
            if let Err(error) = current_connection.close() {
                return Err(format!("Failed to close sqlite connection {}", error.1));
            }
        }

        let connection_result = connect_cache(cache_path, cache_name)
            .map_err(|e| format!("Failed to connect cache: {e}"))?;

        *cache_connection = Some(connection_result.connection);
        state.cache_path = Some(connection_result.cache_dir);
        state.special_mode = special_mode;

        state.line_size_threshold = match line_size_threshold {
            Some(size) => size,
            None => 0,
        }
    }

    Ok(())
}

async fn offload_current_mode(
    state: &mut MutexGuard<'_, AppState>,
    connection: Option<Connection>,
) -> Result<(), String> {
    match state.special_mode {
        SpecialMode::TranslatorMode => {
            offload_cache_and_special_mode(state, connection, false);
            Ok(())
        }
        SpecialMode::CacheOnlyMode => {
            offload_cache_and_special_mode(state, connection, false);
            Ok(())
        }
        SpecialMode::DefaultMode => offload_model(state).await,
    }
}

#[inline]
async fn offload_model(state: &mut MutexGuard<'_, AppState>) -> Result<(), String> {
    if let Some(sender) = state.sender.take() {
        if let Some(cancel) = state.cancel.take() {
            cancel.store(true, Ordering::Relaxed);
        }

        shutdown_and_wait(sender).await;
        eprintln!("Model offloaded");
        state.model_path = EMPTY.to_string();
        state.pre_configured_model = None;

        Ok(())
    } else {
        Err(MODEL_NOT_LOADED.to_string())
    }
}

#[inline]
fn offload_cache_and_special_mode(
    state: &mut MutexGuard<'_, AppState>,
    connection: Option<Connection>,
    go_back_to_default_mode: bool,
) {
    if connection.is_some() {
        let _ = connection.unwrap().close();
        state.cache_path.take();
    }

    if go_back_to_default_mode {
        state.special_mode = SpecialMode::DefaultMode;
    }

    state.model_path = EMPTY.to_string();
}
