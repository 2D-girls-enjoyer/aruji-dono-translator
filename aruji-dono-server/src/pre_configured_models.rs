use llama_cpp_4::model::AddBos;
use llama_cpp_4::model::LlamaModel;
use llama_cpp_4::token::LlamaToken;
use serde::Deserialize;

use crate::inference::model_configuration::ModelConfiguration;
use crate::inference::tokenizer::tokenize_chat_prompt;
use crate::inference::translate::ChatMessage;
use std::env;
use std::fs;

const LLAMA3_START_HEADER: i32 = 128006; // <|start_header_id|>
const LLAMA3_END_HEADER: i32 = 128007; // <|end_header_id|>

macro_rules! model_name {
    ($base:ident, $file:ident, $lit:literal) => {
        const $base: &str = $lit;
        const $file: &str = concat!($lit, ".gguf");
    };
}
model_name!(VNQ5LLM_NAME, VNQ5LLM_FILE, "vntl-llama3-8b-v2-hf-q5_k_m");
model_name!(LFM350M_NAME, LFM350M_FILE, "LFM2-350M-ENJP-MT-F32");
model_name!(HY18B_NAME, HY18B_FILE, "Hy-MT2-1.8B-Q8_0");
model_name!(
    SHISA_QWEN3_NAME,
    SHISA_QWEN3_FILE,
    "shisa-v2.1-qwen3-8B-Q3_K_M"
);

#[derive(Deserialize, Clone, Copy)]
pub enum PreConfiguredModels {
    VnQ5Llm,
    Lfm350m,
    Hy18b,
    ShisaQwen3,
}

pub fn get_model_name(pre_configured_model: &PreConfiguredModels) -> &str {
    match pre_configured_model {
        PreConfiguredModels::VnQ5Llm => VNQ5LLM_NAME,
        PreConfiguredModels::Lfm350m => LFM350M_NAME,
        PreConfiguredModels::Hy18b => HY18B_NAME,
        PreConfiguredModels::ShisaQwen3 => SHISA_QWEN3_NAME,
    }
}

pub fn get_model_path(pre_configured_model: &PreConfiguredModels) -> String {
    match pre_configured_model {
        PreConfiguredModels::VnQ5Llm => get_model_dir(VNQ5LLM_FILE),
        PreConfiguredModels::Lfm350m => get_model_dir(LFM350M_FILE),
        PreConfiguredModels::Hy18b => get_model_dir(HY18B_FILE),
        PreConfiguredModels::ShisaQwen3 => get_model_dir(SHISA_QWEN3_FILE),
    }
}
pub fn get_model_prompt_token(
    pre_configured_model: &PreConfiguredModels,
    model: &LlamaModel,
    japanese_text: &str,
    model_chat_template: &Option<String>,
) -> Option<Vec<LlamaToken>> {
    match pre_configured_model {
        PreConfiguredModels::VnQ5Llm => get_VnQ5Llm_token(model, japanese_text),
        PreConfiguredModels::Lfm350m => {
            get_Lfm350m_token(model, japanese_text, model_chat_template.as_ref()?)
        }
        PreConfiguredModels::Hy18b => {
            get_Hy18b_token(model, japanese_text, model_chat_template.as_ref()?)
        }
        PreConfiguredModels::ShisaQwen3 => {
            get_ShisaQwen3_token(model, japanese_text, model_chat_template.as_ref()?)
        }
    }
}

pub fn get_configurations(pre_configured_model: &PreConfiguredModels) -> ModelConfiguration {
    match pre_configured_model {
        PreConfiguredModels::VnQ5Llm => ModelConfiguration {
            n_ctx: Some(8192i32),
            max_tokens: Some(1024i32),
            temperature: Some(0.0),
            repeat_penalty: Some(1.0),
            freq_penalty: Some(0f32),
            present_penalty: Some(0.0),
            last_n_penalty: Some(0),
            top_p: None,
            top_k: None,
            min_p: None,
            stop_tokens: None,
        },
        PreConfiguredModels::Lfm350m => ModelConfiguration {
            n_ctx: Some(4096i32),
            max_tokens: Some(1024i32),
            temperature: Some(0.3),
            repeat_penalty: Some(1.05),
            freq_penalty: Some(0f32),
            present_penalty: Some(0.0),
            last_n_penalty: Some(0),
            top_p: Some(0.5),
            top_k: None,
            min_p: Some(0.1),
            stop_tokens: None,
        },
        PreConfiguredModels::Hy18b => ModelConfiguration {
            n_ctx: Some(4096i32),
            max_tokens: Some(4096i32),
            temperature: Some(0.7),
            repeat_penalty: Some(1.05),
            freq_penalty: None,
            present_penalty: None,
            last_n_penalty: None,
            top_p: Some(0.6),
            top_k: Some(20),
            min_p: None,
            stop_tokens: Some(vec![
                "<|im_end|>".to_string(),
                "<|im_end>".to_string(),
                "<br>".to_string(),
            ]),
        },
        PreConfiguredModels::ShisaQwen3 => ModelConfiguration {
            n_ctx: Some(4096i32),
            max_tokens: Some(1024i32),
            temperature: Some(0.1),
            repeat_penalty: Some(1.0),
            freq_penalty: Some(0.0),
            present_penalty: Some(0.2),
            last_n_penalty: None,
            top_p: Some(0.8),
            top_k: Some(20),
            min_p: None,
            stop_tokens: None,
        },
    }
}

fn get_model_dir(model_name: &str) -> String {
    let exe_path = env::current_exe().expect("Failed to get exe path");
    let exe_dir = exe_path.parent().expect("Failed to get exe directory");
    let mut path = exe_dir.to_path_buf();
    path.push("model");
    fs::create_dir_all(&path).expect("Failed to create directory");
    path.push(model_name);
    path.to_string_lossy().to_string()
}

#[allow(non_snake_case)]
fn get_VnQ5Llm_token(model: &LlamaModel, japanese_text: &str) -> Option<Vec<LlamaToken>> {
    let start_header = LlamaToken(LLAMA3_START_HEADER);
    let end_header = LlamaToken(LLAMA3_END_HEADER);
    let newlines = model.str_to_token("\n\n", AddBos::Never).ok()?;

    let mut tokens: Vec<LlamaToken> = Vec::new();

    tokens.push(model.token_bos());

    tokens.push(start_header);
    tokens.extend(model.str_to_token("Japanese", AddBos::Never).ok()?);
    tokens.push(end_header);
    tokens.extend(newlines.iter().copied());

    tokens.extend(model.str_to_token(japanese_text, AddBos::Never).ok()?);

    tokens.push(model.token_eot());

    tokens.push(start_header);
    tokens.extend(model.str_to_token("English", AddBos::Never).ok()?);
    tokens.push(end_header);
    tokens.extend(newlines.iter().copied());

    Some(tokens)
}

#[allow(non_snake_case)]
fn get_Lfm350m_token(
    model: &LlamaModel,
    japanese_text: &str,
    model_chat_template: &String,
) -> Option<Vec<LlamaToken>> {
    let messages: Vec<ChatMessage> = vec![
        ChatMessage::system("Translate to English."),
        ChatMessage::user(japanese_text),
    ];

    tokenize_chat_prompt(model, messages, model_chat_template)
}

#[allow(non_snake_case)]
fn get_Hy18b_token(
    model: &LlamaModel,
    japanese_text: &str,
    model_chat_template: &String,
) -> Option<Vec<LlamaToken>> {
    println!("sanitized: {japanese_text}");
    let messages:Vec<ChatMessage> = vec![
        ChatMessage::user(format!("Translate the following text into English. Note that you should only output the translated result without any additional explanation:\n\n{japanese_text}"))
    ];

    tokenize_chat_prompt(model, messages, model_chat_template)
}

#[allow(non_snake_case)]
fn get_ShisaQwen3_token(
    model: &LlamaModel,
    japanese_text: &str,
    model_chat_template: &String,
) -> Option<Vec<LlamaToken>> {
    let messages: Vec<ChatMessage> = vec![
        ChatMessage::system(
            "/no_think\n\
             You are a Japanese-to-English translator.\n\
             Rules:\n\
             - Output ONLY the translated English text.\n\
             - Do NOT include any introduction, heading, or closing line.\n\
             - Do NOT include translator notes, explanations, or parenthetical comments.\n\
             - Do NOT wrap the output in quotes or markdown.\n\
             - Preserve tone, emotion, and special characters (☆, ♪, ♡, etc.) from the original.",
        ),
        ChatMessage::user("やあ、元気？"),
        ChatMessage::assistant("Hey, how are you?"),
        ChatMessage::user(japanese_text),
    ];

    tokenize_chat_prompt(model, messages, model_chat_template)
}
