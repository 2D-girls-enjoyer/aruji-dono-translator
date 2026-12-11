use std::fs;
use std::io::ErrorKind;
use std::path::PathBuf;

const HACHIMI_DIR: &str = "hachimi";
const LOCALIZED_DATA_DIR: &str = "localized_data_1";
const TL_REPO_CACHE_FILE: &str = ".tl_repo_cache_1";
const LUNA_DIR: &str = "cache";
const TRANSLATION_RECORD: &str = "translation_record";



//Path must be the holder of game's .exe for ref bcz who knows if they change
#[tauri::command(async)]
pub fn clean_hachimi(path: String) -> Result<(), String> {
    let hachimi = PathBuf::from(path).join(HACHIMI_DIR);

    if !hachimi.is_dir() {
        return Err(format!("'{HACHIMI_DIR}' folder not found at {}", hachimi.display()));
    }

    match fs::remove_dir_all(hachimi.join(LOCALIZED_DATA_DIR)) {
        Ok(()) => {},
        Err(e) if e.kind() == ErrorKind::NotFound => {},
        Err(e) => return Err(format!("failed to delete '{LOCALIZED_DATA_DIR}': {e}")),
    };

    match fs::remove_file(hachimi.join(TL_REPO_CACHE_FILE)) {
        Ok(()) => {},
        Err(e) if e.kind() == ErrorKind::NotFound => {},
        Err(e) => return Err(format!("failed to delete '{TL_REPO_CACHE_FILE}': {e}")),
    };
    
    Ok(())
}

#[tauri::command(async)]
pub fn clean_luna(path: String) -> Result<(), String> {
    let luna = PathBuf::from(path).join(LUNA_DIR);

    if !luna.is_dir() {
        return Err(format!("'{LUNA_DIR}' folder not found at {}", luna.display()));
    }

    match fs::remove_dir_all(luna.join(TRANSLATION_RECORD)) {
        Ok(()) => {},
        Err(e) if e.kind() == ErrorKind::NotFound => {},
        Err(e) => return Err(format!("failed to delete '{TRANSLATION_RECORD}': {e}")),
    };
    
    Ok(())
}