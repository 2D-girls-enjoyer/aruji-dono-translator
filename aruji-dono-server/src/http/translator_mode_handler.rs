use std::collections::VecDeque;

use crate::{
    constants::constants::{DEFAULT_TRANSLATOR_PLACEHOLDER, EMPTY, HTTP_OK_STATUS},
    helpers::{
        http_helpers::{http_error, http_response},
        parser::Request,
    },
    http::http_handler::{TranslationEntry, TranslatorState},
};
use serde::{Deserialize, Serialize};

#[allow(non_snake_case)]
#[derive(Deserialize)]
struct TranslatorPlaceholdersRequest {
    translationPlaceholder: Option<String>,
    labelPlaceholder: Option<String>,
}

#[allow(non_snake_case)]
#[derive(Serialize)]
struct TranslatorModeRecentTranslations<'a> {
    tranlations: &'a VecDeque<TranslationEntry>,
}

#[allow(non_snake_case)]
#[derive(Serialize)]
struct TranslatorModeCurrentPlaceholder<'a> {
    translationPlaceholder: &'a String,
    labelPlaceholder: &'a Option<String>,
}

pub async fn handle_translator_placeholders(
    req: Request<'_>,
    translator_state: TranslatorState,
) -> String {
    let body: TranslatorPlaceholdersRequest = match serde_json::from_str(req.body) {
        Ok(b) => b,
        Err(e) => return http_error(400, &e.to_string()),
    };

    let mut translator_state = translator_state.lock().await;

    translator_state.label_placeholder = body.labelPlaceholder;

    match body.translationPlaceholder {
        Some(t) => {
            translator_state.translation_placeholder = t;
        }
        None => {}
    }

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_clear_translator_placeholders(translator_state: TranslatorState) -> String {
    let mut translator_state = translator_state.lock().await;

    translator_state.label_placeholder = None;
    translator_state.translation_placeholder = DEFAULT_TRANSLATOR_PLACEHOLDER.to_string();

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_clear_tranlator_mode_recent_translations(
    translator_state: TranslatorState,
) -> String {
    let mut translator_state = translator_state.lock().await;

    translator_state.translations.clear();

    http_response(200, HTTP_OK_STATUS, EMPTY)
}

pub async fn handle_get_tranlator_mode_recent_translations(
    translator_state: TranslatorState,
) -> String {
    let translator_state = translator_state.lock().await;

    match serde_json::to_string(&TranslatorModeRecentTranslations {
        tranlations: &translator_state.translations,
    }) {
        Ok(response) => http_response(200, HTTP_OK_STATUS, &response),
        Err(e) => http_error(500, &e.to_string()),
    }
}

pub async fn handle_get_tranlator_mode_placeholders(translator_state: TranslatorState) -> String {
    let translator_state = translator_state.lock().await;

    match serde_json::to_string(&TranslatorModeCurrentPlaceholder {
        labelPlaceholder: &translator_state.label_placeholder,
        translationPlaceholder: &translator_state.translation_placeholder,
    }) {
        Ok(response) => http_response(200, HTTP_OK_STATUS, &response),
        Err(e) => http_error(500, &e.to_string()),
    }
}
