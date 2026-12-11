pub mod cache_manager;
pub mod server_manager;
pub mod download_manager;
pub mod models_manager;
pub mod compression_decompression;
pub mod hachimi_finder;
pub mod third_party_cache_purge;
mod helpers;

use tauri::Manager;
use std::{path::PathBuf, sync::{Mutex, OnceLock}};

use crate::compression_decompression::{CompressCancelFlag, DecompressCancelFlag};

static CONFIG_DIR: OnceLock<PathBuf> = OnceLock::new();
static BASE_PATH: OnceLock<PathBuf> = OnceLock::new();

pub(crate) fn get_base_path() -> Result<PathBuf, String> {
    if let Some(base) = BASE_PATH.get() {
        return Ok(base.clone());
    }

    let base = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .parent()
        .ok_or("Could not get exe directory")?
        .to_path_buf();

    Ok(BASE_PATH.get_or_init(|| base).clone())
}

fn init_config_dir() -> Result<(), String> {
    let dir = get_base_path()?.join("config");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    CONFIG_DIR
        .set(dir)
        .map_err(|_| "config dir already initialized".to_string())
}

fn config_dir() -> &'static PathBuf {
    CONFIG_DIR.get().expect("config dir not initialized")
}

#[tauri::command(async)]
fn get_server_pref_path() -> PathBuf {
    config_dir().join("server-pref.json")
}

#[tauri::command(async)]
fn get_third_party_tools_pref_path() -> PathBuf {
    config_dir().join("third-party-tools-pref.json")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            init_config_dir()?;
        
            #[cfg(debug_assertions)]
            {
                let window = app.get_webview_window("main").unwrap();
                window.open_devtools();
            }
        
            Ok(())
        })
        
        .manage(cache_manager::AppState {
            db: Mutex::new(None),
        })
        .manage(download_manager::DownloadState::default())
        .manage(CompressCancelFlag::default())
        .manage(DecompressCancelFlag::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
                let _ = window.unminimize();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            get_server_pref_path,
            get_third_party_tools_pref_path,
            models_manager::list_models,
            models_manager::get_models_downloads_path,
            models_manager::delete_model,
            cache_manager::list_caches, 
            cache_manager::get_cache_path,
            cache_manager::create_cache,
            cache_manager::add_translation,
            cache_manager::delete_cache,
            cache_manager::get_translations,
            cache_manager::update_translation,
            cache_manager::connect_cache,
            cache_manager::delete_translation,
            cache_manager::word_replacer,
            cache_manager::get_data_version,
            server_manager::start_server,
            download_manager::download_model,
            download_manager::cancel_download,
            compression_decompression::compress_caches,
            compression_decompression::decompress_caches,
            compression_decompression::cancel_compression,
            hachimi_finder::find_uma_jp,
            third_party_cache_purge::clean_hachimi,
            third_party_cache_purge::clean_luna,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}