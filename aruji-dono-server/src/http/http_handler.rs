use crate::{
    constants::constants::MAX_TRANSLATIONS, helpers::{http_helpers::http_error, parser::Request}, http::{
        app_lifecylcle_handler::{handle_finish_app, handle_status_app}, cache_handler::{handle_create_cache, handle_load_cache, handle_offload_cache}, line_breaker_handler::handle_set_line_breaker, model_handler::{
            handle_load_model, handle_offload_model, handle_switch_off_cache_only_mode,
            handle_switch_off_translator_mode, handle_switch_on_cache_only_mode,
            handle_switch_on_translator_mode,
        }, translate_handler::{
            handle_get_default_mode_recent_translations, handle_translate_array,
            handle_translate_openai_chat, handle_translate_single,
        }, translator_mode_handler::{
            handle_clear_tranlator_mode_recent_translations, handle_clear_translator_placeholders,
            handle_get_tranlator_mode_placeholders, handle_get_tranlator_mode_recent_translations,
            handle_translator_placeholders,
        },
    }, inference::{
        inference_thread_manager::InferenceCommand,
        model_configuration::{ModelBalanceType, ModelConfiguration},
    }, pre_configured_models::PreConfiguredModels,
};
use llama_cpp_4::llama_backend::LlamaBackend;
use rusqlite::Connection;
use serde::Serialize;
use std::{
    collections::VecDeque,
    sync::{atomic::AtomicBool, Arc},
};
use tokio::sync::{mpsc, watch, Mutex};

#[derive(Serialize, Clone)]
pub struct TranslationEntry {
    pub jp: String,
    pub translation: String,
    pub label: Option<String>,
    pub from_cache: bool,
}

#[derive(Serialize, Clone)]
pub struct DefaultModeTranslationEntry {
    pub jp: String,
    pub translation: String,
    pub label: Option<String>,
    pub from_cache: bool,
    pub using_cache: bool,
}

pub struct AppState {
    pub llama_backend: Arc<LlamaBackend>,
    pub shutdown_tx: watch::Sender<bool>,
    pub sender: Option<mpsc::Sender<InferenceCommand>>,
    pub cancel: Option<Arc<AtomicBool>>,
    pub model_path: String,
    pub model_config: Option<ModelConfiguration>,
    pub balance: Option<ModelBalanceType>,
    pub pre_configured_model: Option<PreConfiguredModels>,
    pub cache_path: Option<String>,
    pub special_mode: SpecialMode,
    pub latest_translations: VecDeque<DefaultModeTranslationEntry>,
    pub line_size_threshold: i8,
}

fn push_bounded<T>(buf: &mut VecDeque<T>, entry: T) {
    if buf.len() >= MAX_TRANSLATIONS {
        buf.pop_front();
    }
    buf.push_back(entry);
}
impl AppState {
    pub fn push_translation(&mut self, entry: DefaultModeTranslationEntry) {
        push_bounded(&mut self.latest_translations, entry);
    }
}

pub struct TranslatorModeState {
    pub translation_placeholder: String,
    pub label_placeholder: Option<String>,
    pub translations: VecDeque<TranslationEntry>,
}

impl TranslatorModeState {
    pub fn push_translation(&mut self, entry: TranslationEntry) {
        push_bounded(&mut self.translations, entry);
    }
}

pub type State = Arc<Mutex<AppState>>;
pub type CacheConnection = Arc<Mutex<Option<Connection>>>;
pub type TranslatorState = Arc<Mutex<TranslatorModeState>>;

#[derive(PartialEq, Serialize, Clone, Debug)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SpecialMode {
    TranslatorMode,
    CacheOnlyMode,
    DefaultMode,
}

pub async fn handle_http(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> String {
    match req.method {
        "POST" => match req.path {
            "/" => handle_translate_array(req, state, cache_connection, translator_state).await,
            "/translate" => {
                handle_translate_single(req, state, cache_connection, translator_state).await
            }
            "/v1/chat/completions" => {
                handle_translate_openai_chat(req, state, cache_connection, translator_state).await
            }
            "/load-model" => handle_load_model(req, state, cache_connection).await,
            "/offload-model" => handle_offload_model(state).await,
            "/owari-da" => handle_finish_app(state, cache_connection).await,
            "/offload-cache" => handle_offload_cache(state, cache_connection).await,
            "/load-cache" => handle_load_cache(req, state, cache_connection).await,
            "/create-cache" => handle_create_cache(req).await,
            "/translator-mode/on" => {
                handle_switch_on_translator_mode(req, state, cache_connection).await
            }
            "/translator-mode/off" => {
                handle_switch_off_translator_mode(state, cache_connection).await
            }
            "/translator-mode/placeholders" => {
                handle_translator_placeholders(req, translator_state).await
            }
            "/translator-mode/placeholders/clear" => {
                handle_clear_translator_placeholders(translator_state).await
            }
            "/translator-mode/translations/clear" => {
                handle_clear_tranlator_mode_recent_translations(translator_state).await
            }
            "/cache-only-mode/on" => {
                handle_switch_on_cache_only_mode(req, state, cache_connection).await
            }
            "/cache-only-mode/off" => {
                handle_switch_off_cache_only_mode(state, cache_connection).await
            }
            "/line-breaker" => {
                handle_set_line_breaker(req, state).await
            }
            _ => http_error(404, "Not Found"),
        },
        "GET" => match req.path {
            "/daijobu" => handle_status_app(state).await,
            "/translator-mode/translations" => {
                handle_get_tranlator_mode_recent_translations(translator_state).await
            }
            "/translator-mode/placeholders" => {
                handle_get_tranlator_mode_placeholders(translator_state).await
            }
            "/default-mode/translations" => {
                handle_get_default_mode_recent_translations(state).await
            }
            _ => http_error(404, "Not Found"),
        },
        _ => http_error(405, "Method Not Allowed"),
    }
}
