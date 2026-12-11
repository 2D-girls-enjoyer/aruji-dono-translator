use futures_util::StreamExt;
use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
use tokio::fs::File;
use tokio::io::{AsyncWriteExt, BufWriter};
use tokio_util::sync::CancellationToken;

pub struct DownloadState {
    active: Mutex<HashMap<String, CancellationToken>>,
    client: reqwest::Client,
}

impl Default for DownloadState {
    fn default() -> Self {
        Self {
            active: Mutex::new(HashMap::new()),
            client: reqwest::Client::builder()
                .connect_timeout(std::time::Duration::from_secs(10))
                .build()
                .expect("failed to build reqwest client"),
        }
    }
}

#[derive(Debug, Serialize, Clone)]
pub struct DownloadProgress {
    pub file_name: String,
    pub downloaded: u64,
    pub total: u64,
    pub percent: f32,
}

#[derive(Debug, Serialize, Clone)]
pub struct DownloadFinished {
    pub file_name: String,
    pub cancelled: bool,
    pub error: Option<DownloadErrorInfo>,
}

#[derive(Debug, Serialize, Clone)]
pub struct DownloadErrorInfo {
    pub kind: DownloadErrorKind,
    pub status: Option<u16>,
    pub detail: String,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "snake_case")]
pub enum DownloadErrorKind {
    Network,
    BadStatus,
    Io,
}

#[derive(Debug, thiserror::Error)]
enum DownloadError {
    #[error(transparent)]
    Request(#[from] reqwest::Error),
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error("bad status")]
    BadStatus(u16),
    #[error("timed out")]
    Timeout,
    #[error("cancelled")]
    Cancelled,
}

impl DownloadError {
    fn to_info(&self) -> DownloadErrorInfo {
        match self {
            DownloadError::Request(e) => DownloadErrorInfo {
                kind: DownloadErrorKind::Network,
                status: None,
                detail: e.to_string(),
            },
            DownloadError::BadStatus(status) => DownloadErrorInfo {
                kind: DownloadErrorKind::BadStatus,
                status: Some(*status),
                detail: format!("server returned status {status}"),
            },
            DownloadError::Io(e) => DownloadErrorInfo {
                kind: DownloadErrorKind::Io,
                status: None,
                detail: e.to_string(),
            },
            DownloadError::Timeout => DownloadErrorInfo {
                kind: DownloadErrorKind::Network,
                status: None,
                detail: "connection timed out".into(),
            },
            DownloadError::Cancelled => unreachable!("cancelled is handled separately"),
        }
    }
}

#[tauri::command(async)]
pub async fn download_model(
    app: AppHandle,
    state: State<'_, DownloadState>,
    url: String,
    file_name: String,
) -> Result<(), String> {
    {
        let active = state.active.lock().map_err(|e| e.to_string())?;
        if active.contains_key(&file_name) {
            return Err("Download already in progress".into());
        }
    }

    let token = CancellationToken::new();
    state
        .active
        .lock()
        .map_err(|e| e.to_string())?
        .insert(file_name.clone(), token.clone());

    let result = run_download(&app, &state.client, &url, &file_name, token).await;

    state.active.lock().map_err(|e| e.to_string())?.remove(&file_name);

    let (cancelled, error) = match &result {
        Ok(_) => (false, None),
        Err(DownloadError::Cancelled) => (true, None),
        Err(e) => (false, Some(e.to_info())),
    };

    let _ = app.emit(
        "download-finished",
        DownloadFinished { file_name: file_name.clone(), cancelled, error },
    );

    result.map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cancel_download(state: State<'_, DownloadState>, file_name: String) -> Result<(), String> {
    let active = state.active.lock().map_err(|e| e.to_string())?;
    if let Some(token) = active.get(&file_name) {
        token.cancel();
    }
    Ok(())
}

async fn run_download(
    app: &AppHandle,
    client: &reqwest::Client,
    url: &str,
    file_name: &str,
    token: CancellationToken,
) -> Result<(), DownloadError> {
    let response = tokio::select! {
        _ = token.cancelled() => return Err(DownloadError::Cancelled),
        res = client.get(url).header("User-Agent", "aruji-dono").send() => res?,
    };

    if !response.status().is_success() {
        return Err(DownloadError::BadStatus(response.status().as_u16()));
    }

    let total = response.content_length().unwrap_or(0);

    let base = crate::get_base_path()
        .map_err(|e| DownloadError::Io(std::io::Error::new(std::io::ErrorKind::Other, e)))?;
    let model_dir = base.join("core").join("model");
    tokio::fs::create_dir_all(&model_dir).await?;

    let dest: PathBuf = model_dir.join(file_name);
    let tmp_path = dest.with_extension("part");

    let mut file = BufWriter::with_capacity(4 * 1024 * 1024, File::create(&tmp_path).await?);

    let mut stream = response.bytes_stream();
    let mut downloaded: u64 = 0;
    let mut last_emit = std::time::Instant::now();

    loop {
        tokio::select! {
            _ = token.cancelled() => {
                drop(file);
                let _ = tokio::fs::remove_file(&tmp_path).await;
                return Err(DownloadError::Cancelled);
            }
            chunk = tokio::time::timeout(std::time::Duration::from_secs(10), stream.next()) => {
                let chunk = match chunk {
                    Ok(c) => c,
                    Err(_elapsed) => {
                        drop(file);
                        let _ = tokio::fs::remove_file(&tmp_path).await;
                        return Err(DownloadError::Timeout);
                    }
                };
                match chunk {
                    Some(chunk) => {
                        let chunk = chunk?;
                        file.write_all(&chunk).await?;
                        downloaded += chunk.len() as u64;

                        let is_final = total > 0 && downloaded == total;
                        if last_emit.elapsed().as_millis() > 100 || is_final {
                            let percent = if total > 0 {
                                (downloaded as f32 / total as f32) * 100.0
                            } else {
                                0.0
                            };
                            let _ = app.emit("download-progress", DownloadProgress {
                                file_name: file_name.to_string(),
                                downloaded,
                                total,
                                percent,
                            });
                            last_emit = std::time::Instant::now();
                        }
                    }
                    None => break,
                }
            }
        }
    }

    file.flush().await?;
    drop(file);
    tokio::fs::rename(&tmp_path, &dest).await?;
    Ok(())
}