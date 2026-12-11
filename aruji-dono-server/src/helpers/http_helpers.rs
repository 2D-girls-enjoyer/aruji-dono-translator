use serde::Serialize;
use serde_json::json;
use std::io::Write as _;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::{
    io::{AsyncWrite, AsyncWriteExt},
    net::TcpStream,
};
use uuid::Uuid;

pub const CORS_HEADERS: &str = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type, Authorization";

pub const CORS_PREFLIGHT: &str = "HTTP/1.1 204 No Content\r\n\
    Access-Control-Allow-Origin: *\r\n\
    Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n\
    Access-Control-Allow-Headers: Content-Type, Authorization\r\n\
    Access-Control-Max-Age: 86400\r\n\
    Content-Length: 0\r\n\
    \r\n";

const STREAM_HEADER_AS_BYTES: &[u8] = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\nTransfer-Encoding: chunked\r\nAccess-Control-Allow-Origin: *\r\nConnection: keep-alive\r\n\r\n".as_bytes();
const STREAM_DONE_CHUNKED: &[u8] = b"E\r\ndata: [DONE]\n\n\r\n0\r\n\r\n";
const HDR: usize = 10;

pub type BoxErr = Box<dyn std::error::Error + Send + Sync>;

pub struct StreamMeta {
    pub id: String,
    pub created: u64,
    pub model: String,
}

impl StreamMeta {
    pub fn new(model: &str) -> Self {
        Self {
            id: format!("chatcmpl-{}", Uuid::new_v4().simple()),
            created: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
            model: model.to_owned(),
        }
    }
}

#[derive(Serialize)]
struct Chunk<'a> {
    id: &'a str,
    object: &'static str,
    created: u64,
    model: &'a str,
    choices: [Choice<'a>; 1],
}

#[derive(Serialize)]
struct Choice<'a> {
    index: u32,
    delta: Delta<'a>,
    finish_reason: Option<&'static str>,
}

#[derive(Serialize, Default)]
struct Delta<'a> {
    #[serde(skip_serializing_if = "Option::is_none")]
    role: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    content: Option<&'a str>,
}

pub async fn send_response(
    stream: &mut TcpStream,
    response: String,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    stream.write_all(response.as_bytes()).await?;
    stream.shutdown().await?;
    Ok(())
}

#[inline]
pub fn http_error(code: u16, reason: &str) -> String {
    let body = serde_json::to_string(&serde_json::json!({ "error": reason }))
        .unwrap_or_else(|_| r#"{"error":"unknown"}"#.to_string());
    http_response(code, status_text(code), &body)
}

#[inline]
pub fn http_response(status: u16, reason: &str, body: &str) -> String {
    format!(
        "HTTP/1.1 {} {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n{}\r\n\r\n{}",
        status, reason, body.len(), CORS_HEADERS, body
    )
}

#[inline]
pub async fn write_sse_headers(stream: &mut TcpStream) -> Result<(), BoxErr> {
    stream.write_all(STREAM_HEADER_AS_BYTES).await?;
    Ok(())
}

async fn write_sse_delta<W: AsyncWrite + Unpin>(
    stream: &mut W,
    buf: &mut Vec<u8>,
    meta: &StreamMeta,
    delta: Delta<'_>,
    finish_reason: Option<&'static str>,
) -> Result<(), BoxErr> {
    let chunk = Chunk {
        id: &meta.id,
        object: "chat.completion.chunk",
        created: meta.created,
        model: &meta.model,
        choices: [Choice {
            index: 0,
            delta,
            finish_reason,
        }],
    };

    // Reserve space in front for the chunk-size header, build the frame after it
    buf.clear();
    buf.resize(HDR, 0);
    buf.extend_from_slice(b"data: ");
    serde_json::to_writer(&mut *buf, &chunk)?;
    buf.extend_from_slice(b"\n\n");
    let frame_len = buf.len() - HDR;
    buf.extend_from_slice(b"\r\n");

    // Right-align the header so header + frame is one contiguous slice
    let mut hdr = [0u8; HDR];
    let mut cur = &mut hdr[..];
    write!(cur, "{:X}\r\n", frame_len)?;
    let hlen = HDR - cur.len();
    let start = HDR - hlen;
    buf[start..HDR].copy_from_slice(&hdr[..hlen]);

    stream.write_all(&buf[start..]).await?;
    Ok(())
}

pub async fn write_sse_role<W: AsyncWrite + Unpin>(
    stream: &mut W,
    buf: &mut Vec<u8>,
    meta: &StreamMeta,
) -> Result<(), BoxErr> {
    let delta = Delta {
        role: Some("assistant"),
        content: Some(""),
    };
    write_sse_delta(stream, buf, meta, delta, None).await
}

pub async fn write_sse_chunk<W: AsyncWrite + Unpin>(
    stream: &mut W,
    buf: &mut Vec<u8>,
    meta: &StreamMeta,
    content: &str,
) -> Result<(), BoxErr> {
    let delta = Delta {
        role: None,
        content: Some(content),
    };
    write_sse_delta(stream, buf, meta, delta, None).await
}

pub async fn write_sse_finish<W: AsyncWrite + Unpin>(
    stream: &mut W,
    buf: &mut Vec<u8>,
    meta: &StreamMeta,
) -> Result<(), BoxErr> {
    write_sse_delta(stream, buf, meta, Delta::default(), Some("stop")).await
}

#[inline]
pub async fn write_sse_done<W: AsyncWrite + Unpin>(stream: &mut W) -> Result<(), BoxErr> {
    stream.write_all(STREAM_DONE_CHUNKED).await?;
    Ok(())
}

#[inline]
pub async fn stream_error(
    stream: &mut TcpStream,
    code: u16,
    msg: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let body = json!({
        "error": {
            "message": msg,
            "type": openai_error_type(code),
            "param": null,
            "code": null
        }
    })
    .to_string();

    let response = http_response(code, status_text(code), &body);
    stream.write_all(response.as_bytes()).await?;
    Ok(())
}

fn openai_error_type(code: u16) -> &'static str {
    match code {
        401 => "authentication_error",
        403 => "permission_error",
        404 => "not_found_error",
        429 => "rate_limit_error",
        400..=499 => "invalid_request_error",
        _ => "server_error",
    }
}

fn status_text(code: u16) -> &'static str {
    match code {
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        429 => "Too Many Requests",
        500 => "Internal Server Error",
        502 => "Bad Gateway",
        503 => "Service Unavailable",
        _ => "Error",
    }
}
