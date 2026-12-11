use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;
use zstd::stream::read::Decoder as ZstdDecoder;
use zstd::stream::write::Encoder as ZstdEncoder;

use crate::cache_manager::get_cache_path;
use crate::helpers::cache_validator::{find_db_file, validate_cache_db};

const ZSTD_LEVEL: i32 = 10;
const COMPRESS_PROGRESS_EVENT: &str = "cache-compress-progress";
const DECOMPRESS_PROGRESS_EVENT: &str = "cache-decompress-progress";
const DECOMPRESS_ERROR_EVENT: &str = "cache-decompress-error";

#[derive(Serialize, Clone)]
pub struct ArchiveFailure {
    pub archive_path: String,
    pub archive_name: String,
    pub error: String,
}

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ArchiveStage {
    Collecting,
    Compressing,
    Extracting,
    Done,
}

#[derive(Clone, Serialize)]
pub struct ArchiveProgress {
    pub archive_index: usize,
    pub archive_count: usize,
    pub archive_name: String,
    pub stage: ArchiveStage,
}

struct DirEntryInfo {
    full_path: PathBuf,
    relative_path: PathBuf,
    metadata: fs::Metadata,
    is_dir: bool,
}

#[derive(Default)]
pub struct CompressCancelFlag(Arc<AtomicBool>);

#[derive(Default)]
pub struct DecompressCancelFlag(Arc<AtomicBool>);

enum ExtractStatus {
    Done,
    Cancelled,
}

#[derive(serde::Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum CompressOutcome {
    Completed { archives: Vec<String> },
    Cancelled,
}

#[derive(serde::Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum DecompressOutcome {
    Completed { archives: Vec<String> },
    Cancelled,
}

#[tauri::command]
pub fn cancel_compression(flag: tauri::State<CompressCancelFlag>) {
    flag.0.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn cancel_decompression(flag: tauri::State<DecompressCancelFlag>) {
    flag.0.store(true, Ordering::SeqCst);
}

#[tauri::command(async)]
pub fn compress_caches(
    app: AppHandle,
    cancel_flag: tauri::State<CompressCancelFlag>,
    cache_names: Vec<String>,
    output_dir: String,
) -> Result<CompressOutcome, String> {
    let output_dir = PathBuf::from(output_dir);
    fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Failed to create output dir: {}", e))?;

    let base_cache_path =
        get_cache_path().map_err(|e| format!("Failed to resolve cache path: {}", e))?;

    let cancel_flag = cancel_flag.0.clone();
    cancel_flag.store(false, Ordering::SeqCst);

    let archive_count = cache_names.len();
    let mut results = Vec::with_capacity(archive_count);
    let mut created_paths: Vec<PathBuf> = Vec::with_capacity(archive_count);

    for (idx, cache_name) in cache_names.iter().enumerate() {
        if cancel_flag.load(Ordering::SeqCst) {
            cleanup_output_files(&created_paths);
            return Ok(CompressOutcome::Cancelled);
        }

        let folder_path = base_cache_path.join(cache_name);

        if !folder_path.exists() {
            return Err(format!("Cache '{}' does not exist", cache_name));
        }
        if !folder_path.is_dir() {
            return Err(format!("Cache '{}' is not a directory", cache_name));
        }

        let archive_path = unique_archive_path(&output_dir, cache_name);
        created_paths.push(archive_path.clone());

        let archive_stem = archive_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(cache_name)
            .trim_end_matches(".tar")
            .to_string();

        emit_stage(&app, COMPRESS_PROGRESS_EVENT, idx, archive_count, &archive_stem, ArchiveStage::Collecting);
        let entries = collect_dir_entries(&folder_path)?;

        emit_stage(&app, COMPRESS_PROGRESS_EVENT, idx, archive_count, &archive_stem, ArchiveStage::Compressing);

        let out_file = File::create(&archive_path)
            .map_err(|e| format!("Failed to create '{}': {}", archive_path.display(), e))?;
        let zstd_writer = ZstdEncoder::new(out_file, ZSTD_LEVEL)
            .map_err(|e| format!("Failed to init zstd encoder: {}", e))?;
        let mut tar_builder = tar::Builder::new(zstd_writer);

        for entry in &entries {
            if cancel_flag.load(Ordering::SeqCst) {
                drop(tar_builder);
                cleanup_output_files(&created_paths);
                return Ok(CompressOutcome::Cancelled);
            }

            if entry.is_dir {
                if !entry.relative_path.as_os_str().is_empty() {
                    tar_builder
                        .append_dir(&entry.relative_path, &entry.full_path)
                        .map_err(|e| format!("Failed to add directory to archive: {}", e))?;
                }
                continue;
            }

            let file = File::open(&entry.full_path)
                .map_err(|e| format!("Failed to open '{}': {}", entry.full_path.display(), e))?;

            let tar_path = rename_stem_in_path(&entry.relative_path, cache_name, &archive_stem);

            let mut header = tar::Header::new_gnu();
            header.set_metadata(&entry.metadata);
            header.set_size(entry.metadata.len());
            header.set_cksum();

            tar_builder
                .append_data(&mut header, &tar_path, file)
                .map_err(|e| format!("Failed to add '{}' to archive: {}", entry.full_path.display(), e))?;
        }

        let zstd_writer = tar_builder
            .into_inner()
            .map_err(|e| format!("Failed to finalize tar stream for '{}': {}", cache_name, e))?;
        zstd_writer
            .finish()
            .map_err(|e| format!("Failed to finalize zstd stream for '{}': {}", cache_name, e))?;

        emit_stage(&app, COMPRESS_PROGRESS_EVENT, idx, archive_count, &archive_stem, ArchiveStage::Done);

        results.push(archive_path.to_string_lossy().into_owned().replace('\\', "/"));
    }

    Ok(CompressOutcome::Completed { archives: results })
}

#[tauri::command(async)]
pub fn decompress_caches(
    app: AppHandle,
    cancel_flag: tauri::State<DecompressCancelFlag>,
    archives: Vec<String>,
) -> Result<DecompressOutcome, String> {
    let base_cache_path =
        get_cache_path().map_err(|e| format!("Failed to resolve cache path: {}", e))?;
    fs::create_dir_all(&base_cache_path)
        .map_err(|e| format!("Failed to create cache dir: {}", e))?;

    let cancel_flag = cancel_flag.0.clone();
    cancel_flag.store(false, Ordering::SeqCst);

    let archive_count = archives.len();
    let mut results = Vec::with_capacity(archive_count);
    let mut created_dirs: Vec<PathBuf> = Vec::with_capacity(archive_count);

    for (idx, archive) in archives.iter().enumerate() {
        if cancel_flag.load(Ordering::SeqCst) {
            cleanup_output_dirs(&created_dirs);
            return Ok(DecompressOutcome::Cancelled);
        }

        let archive_path = PathBuf::from(archive);
        let file_name = archive_path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| archive.clone());

        if !archive_path.is_file() {
            report_failure(&app, archive, &file_name, &format!("'{}' is not a file", archive));
            continue;
        }

        let base_name = file_name
            .strip_suffix(".tar.zst")
            .unwrap_or_else(|| file_name.trim_end_matches(".zst"))
            .to_string();

        let dest_dir = unique_dest_dir(&base_cache_path, &base_name);

        if let Err(e) = fs::create_dir(&dest_dir) {
            report_failure(
                &app,
                archive,
                &file_name,
                &format!("Failed to create destination dir '{}': {}", dest_dir.display(), e),
            );
            continue;
        }

        emit_stage(&app, DECOMPRESS_PROGRESS_EVENT, idx, archive_count, &file_name, ArchiveStage::Extracting);

        match extract_archive(&archive_path, &file_name, &dest_dir, &base_name, &cancel_flag) {
            Ok(ExtractStatus::Done) => {
                created_dirs.push(dest_dir.clone());
                emit_stage(&app, DECOMPRESS_PROGRESS_EVENT, idx, archive_count, &file_name, ArchiveStage::Done);
                results.push(dest_dir.to_string_lossy().into_owned().replace('\\', "/"));
            }
            Ok(ExtractStatus::Cancelled) => {
                let _ = fs::remove_dir_all(&dest_dir);
                cleanup_output_dirs(&created_dirs);
                return Ok(DecompressOutcome::Cancelled);
            }
            Err(error) => {
                let _ = fs::remove_dir_all(&dest_dir);
                report_failure(&app, archive, &file_name, &error);
            }
        }
    }

    Ok(DecompressOutcome::Completed { archives: results })
}

fn emit_stage(
    app: &AppHandle,
    event: &'static str,
    archive_index: usize,
    archive_count: usize,
    archive_name: &str,
    stage: ArchiveStage,
) {
    let _ = app.emit(
        event,
        ArchiveProgress {
            archive_index,
            archive_count,
            archive_name: archive_name.to_string(),
            stage,
        },
    );
}


fn collect_dir_entries(folder_path: &Path) -> Result<Vec<DirEntryInfo>, String> {
    let mut entries = Vec::new();

    for entry in WalkDir::new(folder_path) {
        let entry = entry.map_err(|e| format!("Failed to walk '{}': {}", folder_path.display(), e))?;
        let path = entry.path();
        let metadata = entry
            .metadata()
            .map_err(|e| format!("Failed to stat '{}': {}", path.display(), e))?;
        let is_dir = metadata.is_dir();

        let relative_path = if path == folder_path {
            PathBuf::new()
        } else {
            path.strip_prefix(folder_path)
                .map_err(|e| format!("Failed to compute relative path: {}", e))?
                .to_path_buf()
        };

        entries.push(DirEntryInfo {
            full_path: path.to_path_buf(),
            relative_path,
            metadata,
            is_dir,
        });
    }

    Ok(entries)
}

fn unique_archive_path(output_dir: &Path, cache_name: &str) -> PathBuf {
    let base_path = output_dir.join(format!("{}.tar.zst", cache_name));
    if !base_path.exists() {
        return base_path;
    }

    let mut n = 2;
    loop {
        let candidate = output_dir.join(format!("{} ({}).tar.zst", cache_name, n));
        if !candidate.exists() {
            return candidate;
        }
        n += 1;
    }
}

fn unique_dest_dir(parent: &Path, base_name: &str) -> PathBuf {
    let base_path = parent.join(base_name);
    if !base_path.exists() {
        return base_path;
    }

    let mut n = 2;
    loop {
        let candidate = parent.join(format!("{} ({})", base_name, n));
        if !candidate.exists() {
            return candidate;
        }
        n += 1;
    }
}

fn rename_stem_in_path(path: &Path, old_stem: &str, new_stem: &str) -> PathBuf {
    if old_stem == new_stem {
        return path.to_path_buf();
    }
    match path.file_name().and_then(|n| n.to_str()) {
        Some(name) if name.starts_with(old_stem) => {
            let renamed = format!("{}{}", new_stem, &name[old_stem.len()..]);
            match path.parent() {
                Some(parent) if !parent.as_os_str().is_empty() => parent.join(renamed),
                _ => PathBuf::from(renamed),
            }
        }
        _ => path.to_path_buf(),
    }
}

fn cleanup_output_files(paths: &[PathBuf]) {
    for p in paths {
        let _ = fs::remove_file(p);
    }
}

fn cleanup_output_dirs(paths: &[PathBuf]) {
    for p in paths {
        let _ = fs::remove_dir_all(p);
    }
}

fn report_failure(app: &AppHandle, path: &str, name: &str, error: &str) {
    let _ = app.emit(
        DECOMPRESS_ERROR_EVENT,
        ArchiveFailure {
            archive_path: path.to_string(),
            archive_name: name.to_string(),
            error: error.to_string(),
        },
    );
}

fn extract_archive(
    archive_path: &Path,
    display_name: &str,
    dest_dir: &Path,
    base_name: &str,
    cancel_flag: &AtomicBool,
) -> Result<ExtractStatus, String> {
    let in_file = File::open(archive_path)
        .map_err(|e| format!("Failed to open '{}': {}", display_name, e))?;
    let decoder = ZstdDecoder::new(in_file)
        .map_err(|e| format!("Failed to init zstd decoder for '{}': {}", display_name, e))?;
    let mut tar_archive = tar::Archive::new(decoder);

    let entries = tar_archive
        .entries()
        .map_err(|e| format!("Failed to read entries in '{}': {}", display_name, e))?;

    for entry in entries {
        if cancel_flag.load(Ordering::SeqCst) {
            return Ok(ExtractStatus::Cancelled);
        }

        let mut entry = entry
            .map_err(|e| format!("Failed to read entry in '{}': {}", display_name, e))?;
        entry
            .unpack_in(dest_dir)
            .map_err(|e| format!("Failed to extract entry from '{}': {}", display_name, e))?;
    }

    let final_name = dest_dir
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(base_name)
        .to_string();

    if final_name != base_name {
        for entry in fs::read_dir(dest_dir)
            .map_err(|e| format!("Failed to read '{}': {}", dest_dir.display(), e))?
        {
            let old_path = entry
                .map_err(|e| format!("Failed to read entry in '{}': {}", dest_dir.display(), e))?
                .path();
            let new_path = rename_stem_in_path(&old_path, base_name, &final_name);
            if new_path != old_path {
                fs::rename(&old_path, &new_path)
                    .map_err(|e| format!("Failed to rename '{}': {}", old_path.display(), e))?;
            }
        }
    }

    find_db_file(dest_dir)
        .and_then(|db| validate_cache_db(&db))
        .map_err(|reason| format!("'{}' is not a valid cache: {}", display_name, reason))?;

    Ok(ExtractStatus::Done)
}