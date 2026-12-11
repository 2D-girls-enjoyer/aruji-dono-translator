use crate::{constants::constants::EMPTY, inference::translate::ChatMessage};
use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::{io::AsyncReadExt, net::TcpStream};
use uuid::Uuid;

#[derive(Serialize)]
pub struct Choice {
    index: u32,
    message: ChatMessage,
    finish_reason: String,
}

#[derive(Serialize)]
pub struct Usage {
    prompt_tokens: u32,
    completion_tokens: u32,
    total_tokens: u32,
}

#[derive(Serialize)]
pub struct ChatResponse {
    id: String,
    object: String,
    created: u64,
    model: String,
    choices: Vec<Choice>,
    usage: Usage,
}

pub struct Request<'a> {
    pub method: &'a str,
    pub path: &'a str,
    pub body: &'a str,
}

pub fn parse_response_to_open_ai(translation: String) -> ChatResponse {
    let created = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    ChatResponse {
        id: format!("chatcmpl-{}", Uuid::new_v4().simple()),
        object: "chat.completion".to_string(),
        created,
        model: EMPTY.to_string(),
        choices: vec![Choice {
            index: 0,
            message: ChatMessage::assistant(translation),
            finish_reason: "stop".to_string(),
        }],
        usage: Usage {
            prompt_tokens: 0,
            completion_tokens: 0,
            total_tokens: 0,
        },
    }
}

pub fn parse_request(raw: &str) -> Result<Request<'_>, Box<dyn std::error::Error + Send + Sync>> {
    let first_line = raw.lines().next().ok_or("Empty request")?;
    let mut parts = first_line.splitn(3, ' ');
    let method = parts.next().ok_or("Missing method")?;
    let path = parts.next().ok_or("Missing path")?;

    let body = raw
        .find("\r\n\r\n")
        .map(|i| raw[i + 4..].trim())
        .unwrap_or(EMPTY);

    Ok(Request { method, path, body })
}

pub async fn read_request(
    stream: &mut TcpStream,
) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
    let mut buf = Vec::with_capacity(4096);
    let mut tmp = [0u8; 4096];

    loop {
        let n = stream.read(&mut tmp).await?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&tmp[..n]);

        let text = std::str::from_utf8(&buf).unwrap_or(EMPTY);
        if let Some(header_end) = text.find("\r\n\r\n") {
            let headers = &text[..header_end];
            let content_length = headers
                .lines()
                .find(|l| l.to_lowercase().starts_with("content-length:"))
                .and_then(|l| l.splitn(2, ':').nth(1))
                .and_then(|v| v.trim().parse::<usize>().ok())
                .unwrap_or(0);

            if buf.len() >= header_end + 4 + content_length {
                break;
            }
        }

        if buf.len() > 4 * 1024 * 1024 {
            return Err("Request too large".into());
        }
    }

    Ok(String::from_utf8_lossy(&buf).into_owned())
}
