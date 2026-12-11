use crate::{
    cache::cache_manager::get_cache_by_jp,
    http::http_handler::{AppState, CacheConnection, DefaultModeTranslationEntry, State},
    inference::{
        inference_thread_manager::InferenceCommand, model_configuration::ModelConfiguration,
    },
    pre_configured_models::{get_configurations, PreConfiguredModels},
};
use tokio::sync::MutexGuard;

pub struct InferenceContext {
    pub sender: tokio::sync::mpsc::Sender<InferenceCommand>,
    pub model_config: ModelConfiguration,
    pub pre_configured_model: Option<PreConfiguredModels>,
}

pub enum CacheLookup {
    Hit(String),
    Miss,
}

pub async fn get_inference_context(state: &MutexGuard<'_, AppState>) -> Option<InferenceContext> {
    let sender = state.sender.as_ref()?.clone();
    let pre_configured_model = state.pre_configured_model;
    let model_config = match &state.model_config {
        Some(c) => c.clone(),
        None => match &pre_configured_model {
            Some(p) => get_configurations(p),
            None => ModelConfiguration::default(),
        },
    };
    Some(InferenceContext {
        sender,
        model_config,
        pre_configured_model,
    })
}

pub async fn lookup_cache(
    cache_connection: &CacheConnection,
    key: &str,
) -> Result<Option<CacheLookup>, String> {
    let lock = cache_connection.lock().await;
    let Some(conn) = lock.as_ref() else {
        return Ok(None);
    };
    match get_cache_by_jp(conn, key) {
        Ok(Some(cached)) => Ok(Some(CacheLookup::Hit(cached))),
        Ok(None) => Ok(Some(CacheLookup::Miss)),
        Err(e) => Err(e.to_string()),
    }
}

pub async fn record_translation(
    state: &State,
    jp: &str,
    translation: &str,
    from_cache: bool,
    using_cache: bool,
) {
    let mut guard = state.lock().await;
    guard.push_translation(DefaultModeTranslationEntry {
        jp: jp.to_owned(),
        translation: translation.to_owned(),
        label: None,
        from_cache,
        using_cache,
    });
}
