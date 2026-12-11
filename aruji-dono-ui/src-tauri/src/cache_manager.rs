use std::sync::Mutex;
use rusqlite::Connection;
use rusqlite::params_from_iter;
use tauri::State;

use crate::get_base_path;
use unicode_normalization::UnicodeNormalization;

pub struct AppState {
    pub db: Mutex<Option<Connection>>,
}

#[derive(serde::Serialize)]
pub struct TranslationEntry {
    pub jp: String,
    pub en: String,
    pub label: Option<String>,
}

#[derive(serde::Serialize)]
pub struct TranslationPage {
    pub entries: Vec<TranslationEntry>,
    pub total: i64,
}

const BULK_REPLACE_CHUNK_SIZE: usize = 1000;

#[tauri::command]
pub fn create_cache(cache_name: String) -> Result<String, String> {
    let cache_dir = get_cache_path().unwrap().join(&cache_name);

    if cache_dir.exists() {
        return Err(format!("Cache '{}' already exists", cache_name));
    }

    std::fs::create_dir_all(&cache_dir)
        .map_err(|e| format!("Failed to create cache dir: {}", e))?;

    let db_path = cache_dir.join(format!("{}.db", cache_name));
    
    let connection = Connection::open(&db_path)
        .map_err(|e| format!("Failed to open DB: {}", e))?;

    connection.execute_batch("
        PRAGMA journal_mode=WAL;
        PRAGMA synchronous=NORMAL;
        PRAGMA cache_size=-64000;
        PRAGMA temp_store=MEMORY;

        CREATE TABLE IF NOT EXISTS translations (
            jp TEXT PRIMARY KEY,
            en TEXT NOT NULL,
            label TEXT NULL
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS translations_fts
            USING fts5(jp, en, label, content=translations, content_rowid=rowid, tokenize='trigram');

        CREATE TRIGGER IF NOT EXISTS translations_ins
            AFTER INSERT ON translations BEGIN
                INSERT INTO translations_fts(rowid, jp, en, label)
                VALUES (new.rowid, new.jp, new.en, new.label);
            END;

        CREATE TRIGGER IF NOT EXISTS translations_upd
            AFTER UPDATE ON translations BEGIN
                INSERT INTO translations_fts(translations_fts, rowid, jp, en, label)
                VALUES ('delete', old.rowid, old.jp, old.en, old.label);
                INSERT INTO translations_fts(rowid, jp, en, label)
                VALUES (new.rowid, new.jp, new.en, new.label);
            END;

        CREATE TRIGGER IF NOT EXISTS translations_del
            AFTER DELETE ON translations BEGIN
                INSERT INTO translations_fts(translations_fts, rowid, jp, en, label)
                VALUES ('delete', old.rowid, old.jp, old.en, old.label);
            END;
    ").map_err(|e| format!("Failed to execute batch PRAGMA/Schema: {}", e))?;

    Ok(cache_dir.to_string_lossy().into_owned().replace('\\', "/"))
}

#[tauri::command]
pub fn add_translation(state: State<'_, AppState>, jp: String, en: String, label: Option<String>) -> Result<(), String> {
    let db_guard = state.db.lock().unwrap();
    let db = db_guard.as_ref().ok_or("Database not connected. Please call connect_cache first.")?;

    let jp = normalize_text(&jp);
    let en = normalize_text(&en);
    let label = label.as_deref().map(normalize_text);

    db.execute(
        "INSERT INTO translations (jp, en, label) VALUES (?1, ?2, ?3)",
        rusqlite::params![jp, en, label],
    ).map_err(|e| format!("Failed to insert translation: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn delete_cache(state: State<'_, AppState>, cache_name: String) -> Result<(), String> {
    let cache_dir = get_cache_path().unwrap().join(&cache_name);

    {
        let mut db_guard = state.db.lock().unwrap();
        if let Some(conn) = db_guard.as_ref() {
            if let Some(db_path) = conn.path().map(|p| p.to_string()) {
                let target_path = cache_dir.join(format!("{}.db", cache_name));
                if db_path == target_path.to_string_lossy() {
                    *db_guard = None;
                }
            }
        }
    }

    if !cache_dir.exists() {
        return Ok(());
    }

    std::fs::remove_dir_all(&cache_dir)
        .map_err(|e| format!("Failed to delete cache dir: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn list_caches() -> Result<Vec<String>, String> {
    let cache_path = get_cache_path().unwrap();

    std::fs::create_dir_all(&cache_path)
        .map_err(|e| e.to_string())?;

    let folders = std::fs::read_dir(&cache_path)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| {
            let entry = entry.ok()?;
            if entry.file_type().ok()?.is_dir() {
                entry.file_name().into_string().ok()
            } else {
                None
            }
        })
        .collect();

    Ok(folders)
}

#[tauri::command]
pub fn get_cache_path() -> Result<std::path::PathBuf, String> {
    Ok(get_base_path()?.join("cache"))
}

#[tauri::command(async)]
pub fn get_translations(
    state: State<'_, AppState>,
    page: i64,
    page_size: i64,
    search_column: Option<String>,
    search_query: Option<String>,
    sort_order: Option<String>,
) -> Result<TranslationPage, String> {
    let db_guard = state.db.lock().unwrap();
    let db = db_guard.as_ref().ok_or("Database not connected. Please call connect_cache first.")?;

    let direction = match sort_order.as_deref().unwrap_or("asc") {
        "asc" => "ASC",
        "desc" => "DESC",
        other => return Err(format!("Invalid sort order: {}", other)),
    };

    let offset = (page.max(1) - 1) * page_size;
    let has_search = search_query.as_ref().map(|q| !q.trim().is_empty()).unwrap_or(false);

    if has_search {
        let column = search_column.unwrap_or_else(|| "jp".to_string());
        if !["jp", "en", "label"].contains(&column.as_str()) {
            return Err(format!("Invalid search column: {}", column));
        }

        let query_str = normalize_text(search_query.unwrap().trim());
        let trimmed = query_str.trim();

        if trimmed.chars().count() < 3 {
            let escaped_like = trimmed.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
            let like_pattern = format!("%{}%", escaped_like);

            let total: i64 = db.query_row(
                &format!("SELECT COUNT(*) FROM translations WHERE {} LIKE ?1 ESCAPE '\\'", column),
                rusqlite::params![like_pattern],
                |row| row.get(0),
            ).map_err(|e| format!("Failed to count search results: {}", e))?;

            let mut stmt = db.prepare(
                &format!(
                    "SELECT jp, en, label FROM translations WHERE {} LIKE ?1 ESCAPE '\\' ORDER BY rowid {} LIMIT ?2 OFFSET ?3",
                    column, direction
                )
            ).map_err(|e| format!("Failed to prepare search statement: {}", e))?;

            let entries = stmt.query_map(rusqlite::params![like_pattern, page_size, offset], |row| {
                Ok(TranslationEntry { jp: row.get(0)?, en: row.get(1)?, label: row.get(2)? })
            }).map_err(|e| format!("Failed to query search results: {}", e))?
              .collect::<Result<Vec<_>, _>>()
              .map_err(|e| format!("Failed to collect search results: {}", e))?;

            return Ok(TranslationPage { entries, total });
        }

        let escaped = trimmed.replace('"', "\"\"");
        let match_expr = format!("{}:\"{}\"", column, escaped);

        let total: i64 = db.query_row(
            "SELECT COUNT(*) FROM translations_fts WHERE translations_fts MATCH ?1",
            rusqlite::params![match_expr],
            |row| row.get(0),
        ).map_err(|e| format!("Failed to count search results: {}", e))?;

        let mut stmt = db.prepare(
            &format!(
                "SELECT t.jp, t.en, t.label FROM translations_fts f
                 JOIN translations t ON t.rowid = f.rowid
                 WHERE translations_fts MATCH ?1
                 ORDER BY t.rowid {}
                 LIMIT ?2 OFFSET ?3",
                direction
            )
        ).map_err(|e| format!("Failed to prepare search statement: {}", e))?;

        let entries = stmt.query_map(rusqlite::params![match_expr, page_size, offset], |row| {
            Ok(TranslationEntry { jp: row.get(0)?, en: row.get(1)?, label: row.get(2)? })
        }).map_err(|e| format!("Failed to query search results: {}", e))?
          .collect::<Result<Vec<_>, _>>()
          .map_err(|e| format!("Failed to collect search results: {}", e))?;

        Ok(TranslationPage { entries, total })
    } else {
        let total: i64 = db.query_row("SELECT COUNT(*) FROM translations", [], |row| row.get(0))
            .map_err(|e| format!("Failed to count translations: {}", e))?;

        let mut stmt = db.prepare(
            &format!(
                "SELECT jp, en, label FROM translations ORDER BY rowid {} LIMIT ?1 OFFSET ?2",
                direction
            )
        ).map_err(|e| format!("Failed to prepare statement: {}", e))?;

        let entries = stmt.query_map(rusqlite::params![page_size, offset], |row| {
            Ok(TranslationEntry { jp: row.get(0)?, en: row.get(1)?, label: row.get(2)? })
        }).map_err(|e| format!("Failed to query translations: {}", e))?
          .collect::<Result<Vec<_>, _>>()
          .map_err(|e| format!("Failed to collect translations: {}", e))?;

        Ok(TranslationPage { entries, total })
    }
}

#[tauri::command]
pub fn update_translation(
    state: State<'_, AppState>,
    original_jp: String,
    jp: String,
    en: String,
    label: Option<String>,
) -> Result<(), String> {
    let db_guard = state.db.lock().unwrap();
    let db = db_guard.as_ref().ok_or("Database not connected. Please call connect_cache first.")?;
    
    let jp = normalize_text(&jp);
    let en = normalize_text(&en);
    let label = label.as_deref().map(normalize_text);

    let updated = db.execute(
        "UPDATE translations SET jp = ?1, en = ?2, label = ?3 WHERE jp = ?4",
        rusqlite::params![jp, en, label, original_jp],
    ).map_err(|e| format!("Failed to update translation: {}", e))?;

    if updated == 0 {
        return Err(format!("No translation found for '{}'", original_jp));
    }
    
    Ok(())
}

#[tauri::command]
pub fn delete_translation(state: State<'_, AppState>, jp: String) -> Result<(), String> {
    let db_guard = state.db.lock().unwrap();
    let db = db_guard.as_ref().ok_or("Database not connected. Please call connect_cache first.")?;

    db.execute(
        "DELETE FROM translations WHERE jp = ?1",
        rusqlite::params![jp],
    ).map_err(|e| format!("Failed to delete translation: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn connect_cache(state: State<'_, AppState>, cache_name: String) -> Result<(), String> {
    let cache_dir = get_cache_path()?.join(&cache_name);
    let db_path = cache_dir.join(format!("{}.db", cache_name));

    if !db_path.exists() {
        return Err(format!("Cache '{}' does not exist", cache_name));
    }

    let connection = Connection::open(&db_path)
        .map_err(|e| format!("Failed to open DB: {}", e))?;
    
    connection.busy_timeout(std::time::Duration::from_millis(5000))
        .map_err(|e| format!("Failed to set busy timeout: {}", e))?;
    
    connection.execute_batch("
        PRAGMA journal_mode=WAL;
        PRAGMA synchronous=NORMAL;
        PRAGMA cache_size=-64000;
        PRAGMA temp_store=MEMORY;
        PRAGMA foreign_keys=ON;
    ").map_err(|e| format!("Failed to set connection PRAGMAs: {}", e))?;

    let mut db_guard = state.db.lock().unwrap();
    *db_guard = Some(connection);

    Ok(())
}

#[tauri::command(async)]
pub fn word_replacer(
    state: State<'_, AppState>,
    search: String,
    replace: String,
    column: String,
) -> Result<i64, String> {
    let db_column = match column.as_str() {
        "jp" => "jp",
        "en" => "en",
        "notes" => "label",
        other => return Err(format!("Invalid column: {}", other)),
    };

    let mut db_guard = state.db.lock().unwrap();
    let db = db_guard.as_mut().ok_or("Database not connected. Please call connect_cache first.")?;

    let search = normalize_text(&search);
    let replace = normalize_text(&replace);
    let trimmed = search.trim();

    if trimmed.is_empty() {
        return Err("Search term cannot be empty".to_string());
    }

    // --- Phase 1: locate candidate rowids. Pure read, never touches the
    // write lock, so it can't starve insert_cache on the other connection. ---
    let mut rowids: Vec<i64> = Vec::new();

    if trimmed.chars().count() >= 3 {
        let escaped = trimmed.replace('"', "\"\"");
        let match_expr = format!("{}:\"{}\"", db_column, escaped);

        let mut stmt = db
            .prepare_cached("SELECT rowid FROM translations_fts WHERE translations_fts MATCH ?1")
            .map_err(|e| format!("Failed to prepare match query: {}", e))?;
        let rows = stmt
            .query_map(rusqlite::params![match_expr], |row| row.get(0))
            .map_err(|e| format!("Failed to query matches: {}", e))?;
        for r in rows {
            rowids.push(r.map_err(|e| format!("Failed to read rowid: {}", e))?);
        }
    } else {
        let escaped_like = search.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
        let like_pattern = format!("%{}%", escaped_like);

        let sql = format!("SELECT rowid FROM translations WHERE {} LIKE ?1 ESCAPE '\\'", db_column);
        let mut stmt = db
            .prepare_cached(&sql)
            .map_err(|e| format!("Failed to prepare LIKE query: {}", e))?;
        let rows = stmt
            .query_map(rusqlite::params![like_pattern], |row| row.get(0))
            .map_err(|e| format!("Failed to query matches: {}", e))?;
        for r in rows {
            rowids.push(r.map_err(|e| format!("Failed to read rowid: {}", e))?);
        }
    }

    if rowids.is_empty() {
        return Ok(0);
    }

    // --- Phase 2: apply the replace in short, chunked write transactions,
    // batching each chunk into a single IN(...) UPDATE instead of one
    // execute() per row, so SQLite's VM processes each chunk in one pass. ---
    let mut total_updated: i64 = 0;

    for chunk in rowids.chunks(BULK_REPLACE_CHUNK_SIZE) {
        let placeholders = (3..chunk.len() + 3).map(|i| format!("?{i}")).collect::<Vec<_>>().join(",");
        let sql = format!(
            "UPDATE translations SET {0} = REPLACE({0}, ?1, ?2)
            WHERE rowid IN ({1}) AND instr({0}, ?1) > 0",
            db_column, placeholders
        );

        let tx = db.transaction().map_err(|e| format!("Failed to start transaction: {}", e))?;
        {
            let mut stmt = tx
                .prepare_cached(&sql)
                .map_err(|e| format!("Failed to prepare update: {}", e))?;

            let mut params: Vec<&dyn rusqlite::ToSql> = Vec::with_capacity(chunk.len() + 2);
            params.push(&search);
            params.push(&replace);
            for rowid in chunk {
                params.push(rowid);
            }

            let n = stmt
                .execute(params_from_iter(params))
                .map_err(|e| format!("Failed to update chunk: {}", e))?;
            total_updated += n as i64;
        }
        tx.commit().map_err(|e| format!("Failed to commit chunk: {}", e))?;
    }

    // --- Phase 3: fold the WAL growth from all those chunk commits back
    // into the main file. PASSIVE never blocks readers/writers — it just
    // does as much as it can and returns, so it's safe to run unconditionally. ---
    let _ = db.execute_batch("PRAGMA wal_checkpoint(PASSIVE);");

    Ok(total_updated)
}

#[tauri::command(async)]
pub fn get_data_version(state: State<'_, AppState>) -> Result<i64, String> {
    let guard = state.db.lock().unwrap();
    let db = guard.as_ref().ok_or("Database not connected. Please call connect_cache first.")?;
    db.query_row("PRAGMA data_version", [], |r| r.get(0))
        .map_err(|e| format!("Failed to read data_version: {}", e))
}

fn normalize_text(input: &str) -> String {
    // Multi-codepoint-to-multi-char replacements first (ellipsis -> "...")
    let expanded = input.replace(['\u{2026}'], "...");

    // NFKC: width folding + combining-char composition
    let nfkc: String = expanded.nfkc().collect();

    // Single-char punctuation folding NFKC won't do
    nfkc.chars()
        .map(|c| match c {
            '\u{2018}' | '\u{2019}' | '\u{201A}' | '\u{201B}' | '\u{FF07}' => '\'',
            '\u{201C}' | '\u{201D}' | '\u{201E}' | '\u{201F}' | '\u{FF02}' => '"',
            '\u{2013}' | '\u{2014}' | '\u{2212}' => '-',
            '\u{00A0}' | '\u{3000}' => ' ', // NBSP, fullwidth space -> regular space
            _ => c,
        })
        .collect()
}