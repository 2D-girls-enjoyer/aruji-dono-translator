use crate::get_base_path;

#[tauri::command(async)]
pub fn list_models() -> Result<Vec<String>, String> {
  let model_path = get_base_path()?.join("core").join("model");

  std::fs::create_dir_all(&model_path)
    .map_err(|e| e.to_string())?;

  let models = std::fs::read_dir(&model_path)
    .map_err(|e| e.to_string())?
    .filter_map(|entry| {
      let entry = entry.ok()?;
      let path = entry.path();
      if path.is_file() && path.extension()?.to_str()? == "gguf" {
        entry.file_name().into_string().ok()
      } else {
        None
      }
    })
    .collect();

  Ok(models)
}

#[tauri::command(async)]
pub fn get_models_downloads_path() -> Result<std::path::PathBuf, String> {
  let config_dir = get_base_path()?.join("config");

  std::fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;

  Ok(config_dir.join("models-downloads.json"))
}

#[tauri::command(async)]
pub fn delete_model(file_name: String) -> Result<(), String> {
  if file_name.contains('/') || file_name.contains('\\') || file_name.contains("..") {
    return Err(format!("Invalid model file name: {file_name}"));
  }

  let model_path = get_base_path()?
    .join("core")
    .join("model")
    .join(&file_name);

  if !model_path.is_file() {
    return Err(format!("Model file not found: {file_name}"));
  }

  std::fs::remove_file(&model_path).map_err(|e| e.to_string())
}