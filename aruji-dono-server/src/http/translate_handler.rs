use crate::constants::constants::HTTP_OK_STATUS;
use crate::helpers::http_helpers::{http_response, stream_error};
use crate::helpers::parser::Request;
use crate::http::http_handler::{DefaultModeTranslationEntry, TranslatorState};
use crate::http::translation_service::array_translate::translate_array_content;
use crate::http::translation_service::gpt_stream_translate::stream_translation;
use crate::http::translation_service::single_translate::translate_single;
use crate::{
    helpers::http_helpers::http_error,
    http::http_handler::{CacheConnection, State},
    inference::translate::ChatMessage,
};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use tokio::net::TcpStream;

const USER_ROLE: &str = "user";

#[derive(Deserialize)]
struct TranslateArrayRequest {
    content: Vec<String>,
}

#[derive(Deserialize)]
struct OpenAIChatCompletion {
    messages: Vec<ChatMessage>,
}

#[allow(non_snake_case)]
#[derive(Serialize)]
struct DefaultModeRecentTranslations<'a> {
    tranlations: &'a VecDeque<DefaultModeTranslationEntry>,
}

pub async fn handle_translate_array(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> String {
    let body: TranslateArrayRequest = match serde_json::from_str(req.body) {
        Ok(b) => b,
        Err(e) => {
            return http_error(400, &e.to_string());
        }
    };

    translate_array_content(body.content, state, cache_connection, translator_state).await
}

pub async fn handle_translate_single(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> String {
    let text: String = match serde_json::from_str(req.body) {
        Ok(t) => t,
        Err(e) => return http_error(400, &e.to_string()),
    };

    translate_single(&text, state, cache_connection, translator_state, false).await
}

pub async fn handle_translate_openai_chat(
    req: Request<'_>,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> String {
    let chat: OpenAIChatCompletion = match serde_json::from_str(req.body) {
        Ok(c) => c,
        Err(e) => return http_error(400, &e.to_string()),
    };
    translate_single(
        &user_message(&chat.messages),
        state,
        cache_connection,
        translator_state,
        true,
    )
    .await
}

pub async fn handle_translate_openai_chat_stream(
    req: Request<'_>,
    stream: &mut TcpStream,
    state: State,
    cache_connection: CacheConnection,
    translator_state: TranslatorState,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let chat: OpenAIChatCompletion = match serde_json::from_str(req.body) {
        Ok(c) => c,
        Err(e) => return stream_error(stream, 400, &e.to_string()).await,
    };
    let text = user_message(&chat.messages).trim().to_string();

    stream_translation(
        text, 
        stream, 
        state, 
        cache_connection, 
        translator_state,
    ).await
}

pub async fn handle_get_default_mode_recent_translations(state: State) -> String {
    let state = state.lock().await;

    match serde_json::to_string(&DefaultModeRecentTranslations {
        tranlations: &state.latest_translations,
    }) {
        Ok(response) => http_response(200, HTTP_OK_STATUS, &response),
        Err(e) => http_error(500, &e.to_string()),
    }
}

fn user_message(messages: &[ChatMessage]) -> String {
    messages
        .iter()
        .find(|m| m.role == USER_ROLE)
        .map(|m| m.content.clone())
        .unwrap_or_default()
}
