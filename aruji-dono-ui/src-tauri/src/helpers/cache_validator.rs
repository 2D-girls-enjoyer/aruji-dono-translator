use rusqlite::{Connection, OpenFlags, OptionalExtension};
use std::path::{Path, PathBuf};
use std::fs;

const REQUIRED_TRIGGERS: [&str; 3] = ["translations_ins", "translations_upd", "translations_del"];

/// The archive must contain exactly one `.db` file (ignores -wal / -shm).
pub(crate) fn find_db_file(dir: &Path) -> Result<PathBuf, String> {
    let dbs: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|e| format!("Failed to read '{}': {}", dir.display(), e))?
        .filter_map(|e| e.ok())
        .map(|e| e.path())
        .filter(|p| p.is_file() && p.extension().and_then(|x| x.to_str()) == Some("db"))
        .collect();

    match dbs.len() {
        1 => Ok(dbs.into_iter().next().unwrap()),
        0 => Err("archive contains no .db file".to_string()),
        n => Err(format!("archive contains {} .db files, expected exactly 1", n)),
    }
}

/// Verifies the file is a healthy SQLite DB with the cache schema from `create_cache`.
/// The connection is dropped on return, so the file is unlocked afterwards (matters on Windows).
pub(crate) fn validate_cache_db(db_path: &Path) -> Result<(), String> {
    let conn = Connection::open_with_flags(
        db_path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|e| format!("not a valid SQLite database: {}", e))?;

    let check: String = conn
        .query_row("PRAGMA quick_check(1)", [], |r| r.get(0))
        .map_err(|e| format!("not a valid SQLite database: {}", e))?;
    if check != "ok" {
        return Err(format!("database is corrupted: {}", check));
    }

    let columns: Vec<(String, i64)> = {
        let mut stmt = conn
            .prepare("PRAGMA table_info(translations)")
            .map_err(|e| format!("schema check failed: {}", e))?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(1)?, r.get::<_, i64>(5)?))) // (name, pk)
            .map_err(|e| format!("schema check failed: {}", e))?;
        rows.collect::<Result<_, _>>()
            .map_err(|e| format!("schema check failed: {}", e))?
    };

    if columns.is_empty() {
        return Err("missing 'translations' table".to_string());
    }
    for required in ["jp", "en", "label"] {
        if !columns.iter().any(|(name, _)| name == required) {
            return Err(format!("'translations' table is missing column '{}'", required));
        }
    }
    if !columns.iter().any(|(name, pk)| name == "jp" && *pk > 0) {
        return Err("column 'jp' is not the primary key".to_string());
    }

    let exists = |kind: &str, name: &str| -> Result<bool, String> {
        conn.query_row(
            "SELECT 1 FROM sqlite_master WHERE type = ?1 AND name = ?2",
            [kind, name],
            |_| Ok(()),
        )
        .optional()
        .map(|o| o.is_some())
        .map_err(|e| format!("schema check failed: {}", e))
    };

    if !exists("table", "translations_fts")? {
        return Err("missing 'translations_fts' table".to_string());
    }
    for trigger in REQUIRED_TRIGGERS {
        if !exists("trigger", trigger)? {
            return Err(format!("missing trigger '{}'", trigger));
        }
    }

    conn.query_row("SELECT rowid FROM translations_fts LIMIT 1", [], |_| Ok(()))
        .optional()
        .map_err(|e| format!("FTS index is not usable: {}", e))?;

    Ok(())
}