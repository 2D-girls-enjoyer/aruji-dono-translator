use std::sync::Arc;
use std::time::Duration;
use std::process::Stdio;
use tokio::process::Command;
use tokio::io::{AsyncBufReadExt, AsyncRead, BufReader};
use tokio::sync::Mutex;
use tokio::time::timeout;
use std::fs::File;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[cfg(target_os = "windows")]
const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x01000000;

const SERVER_BIN_NAME: &str = "aruji-dono-server.exe";
const CRASH_DETECTION_WINDOW: Duration = Duration::from_millis(800);
const MAX_LOG_LINES: usize = 200;

#[tauri::command(async)]
pub async fn start_server(port: Option<String>) -> Result<(), String> {
    let exe_path = crate::get_base_path()?
        .join("core")
        .join(SERVER_BIN_NAME);

    if !exe_path.exists() {
        return Err(format!("Server binary not found at {:?}", exe_path));
    }

    let log_dir = crate::get_base_path()?.join("core");
    let log_path = log_dir.join("server.log");

    let stdout_file = File::create(&log_path)
        .map_err(|e| format!("Failed to create server log file: {e}"))?;
    let stderr_file = stdout_file
        .try_clone()
        .map_err(|e| format!("Failed to clone log file handle: {e}"))?;

    let port = port.unwrap_or_else(|| "14366".to_string());

    let mut cmd = Command::new(&exe_path);
    cmd.arg("--port").arg(&port);
    cmd.stdout(Stdio::from(stdout_file));
    cmd.stderr(Stdio::from(stderr_file));

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW | CREATE_BREAKAWAY_FROM_JOB);

    let mut child = match cmd.spawn() {
        Ok(child) => child,
        #[cfg(target_os = "windows")]
        Err(e) if e.raw_os_error() == Some(5) => {
            cmd.creation_flags(CREATE_NO_WINDOW);
            cmd.spawn().map_err(|e| format!("Fallback spawn also failed: {e}"))?
        }
        Err(e) => return Err(format!("Failed to spawn server: {e}")),
    };

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let log_buffer = Arc::new(Mutex::new(Vec::<String>::new()));

    if let Some(stdout) = stdout {
        spawn_log_drain(stdout, Arc::clone(&log_buffer));
    }
    if let Some(stderr) = stderr {
        spawn_log_drain(stderr, Arc::clone(&log_buffer));
    }

    match timeout(CRASH_DETECTION_WINDOW, child.wait()).await {
        Ok(status) => {
            let captured = {
                let buf = log_buffer.lock().await;
                buf.join("\n")
            };

            let status_str = status
                .map(|s| s.to_string())
                .unwrap_or_else(|e| e.to_string());

            Err(format!(
                "Server exited early ({status_str}). {}",
                if captured.trim().is_empty() {
                    "No output captured — port may already be in use.".to_string()
                } else {
                    captured
                }
            ))
        }
        Err(_) => Ok(()),
    }
}

fn spawn_log_drain(
    reader: impl AsyncRead + Unpin + Send + 'static,
    buffer: Arc<Mutex<Vec<String>>>,
) {
    tokio::spawn(async move {
        let mut reader = BufReader::new(reader);
        let mut raw_line = Vec::new();

        loop {
            raw_line.clear();
            match reader.read_until(b'\n', &mut raw_line).await {
                Ok(0) => break,
                Ok(_) => {
                    let line = String::from_utf8_lossy(&raw_line)
                        .trim_end_matches(['\r', '\n'])
                        .to_string();

                    let mut buf = buffer.lock().await;
                    buf.push(line);
                    if buf.len() > MAX_LOG_LINES {
                        buf.remove(0);
                    }
                }
                Err(e) => {
                    let mut buf = buffer.lock().await;
                    buf.push(format!("[log drain error: {e}]"));
                    break;
                }
            }
        }
    });
}