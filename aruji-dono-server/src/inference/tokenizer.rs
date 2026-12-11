use anyhow::{anyhow, Result};
use llama_cpp_4::{
    model::{AddBos, LlamaChatMessage, LlamaModel},
    token::LlamaToken,
};

use crate::inference::translate::ChatMessage;

pub fn tokenize_chat_prompt(
    model: &LlamaModel,
    messages: Vec<ChatMessage>,
    model_chat_template: &String,
) -> Option<Vec<LlamaToken>> {
    let llama_msgs: Vec<LlamaChatMessage> = messages
        .into_iter()
        .map(|m| {
            LlamaChatMessage::new(m.role, m.content).map_err(|e| anyhow!("bad chat message: {e}"))
        })
        .collect::<Result<Vec<_>>>()
        .ok()?;

    let prompt = model
        .apply_chat_template(Some(&model_chat_template), &llama_msgs, true)
        .ok()?;

    let llama_tokens = model.str_to_token(&prompt, AddBos::Never).ok()?;

    return Some(llama_tokens);
}
