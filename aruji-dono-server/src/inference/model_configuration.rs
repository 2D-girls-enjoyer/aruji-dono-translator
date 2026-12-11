use serde::{Deserialize, Serialize};

#[derive(Deserialize, PartialEq, Eq)]
pub enum ModelBalanceType {
    CPU,
    GPU,
    AUTO,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct ModelConfiguration {
    pub n_ctx: Option<i32>,
    pub max_tokens: Option<i32>,
    pub temperature: Option<f32>,
    pub top_p: Option<f32>,
    pub top_k: Option<i32>,
    pub min_p: Option<f32>,
    pub repeat_penalty: Option<f32>,
    pub freq_penalty: Option<f32>,
    pub present_penalty: Option<f32>,
    pub last_n_penalty: Option<i32>,
    pub stop_tokens: Option<Vec<String>>,
}

impl ModelConfiguration {
    pub fn default() -> Self {
        Self {
            n_ctx: Some(4096),
            max_tokens: Some(512),
            temperature: Some(0.3),
            top_p: Some(0.9),
            top_k: Some(40),
            min_p: Some(0.05),
            repeat_penalty: Some(1.1),
            freq_penalty: None,
            present_penalty: None,
            last_n_penalty: None,
            stop_tokens: None,
        }
    }
}
