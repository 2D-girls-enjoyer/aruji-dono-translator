use rusqlite::{params, Connection, Error, OptionalExtension, Result, TransactionBehavior};
use std::{collections::HashMap, fs, path::Path};

use crate::helpers::text_utils::normalize_text;

pub struct CacheConnectionResult {
    pub connection: Connection,
    pub cache_dir: String,
}

pub struct ResolvedLine {
    pub en: String,
    pub label: Option<String>,
    pub from_cache: bool,
}

pub fn connect_cache(path: String, cache_name: String) -> Result<CacheConnectionResult> {
    let cache_dir = Path::new(&path).join(&cache_name);

    fs::create_dir_all(&cache_dir).map_err(|_| Error::InvalidPath(cache_dir.clone()))?;

    let db_path = cache_dir.join(format!("{}.db", cache_name));

    let connection = Connection::open(db_path)?;

    connection.busy_timeout(std::time::Duration::from_millis(5000))?;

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
    ")?;

    Ok(CacheConnectionResult {
        connection,
        cache_dir: cache_dir.to_string_lossy().into_owned().replace('\\', "/"),
    })
}

pub fn get_cache_by_jp(conn: &Connection, japanese: &str) -> Result<Option<String>> {
    let japanese = normalize_text(japanese);
    conn.query_row(
        "SELECT en FROM translations WHERE jp = ?1",
        params![japanese],
        |row| row.get(0),
    )
    .optional()
}

pub fn insert_cache(conn: &mut Connection, jp: &str, en: &str, label: Option<&str>) -> Result<()> {
    let jp = normalize_text(jp);
    let label = label.map(normalize_text);

    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;

    tx.execute(
        "INSERT INTO translations (jp, en, label) VALUES (?1, ?2, ?3)
        ON CONFLICT(jp) DO UPDATE SET en = excluded.en, label = excluded.label",
        params![jp, en, label],
    )?;

    tx.commit()?;
    Ok(())
}

pub fn insert_cache_batch_if_absent<'a, I>(
    tx: &rusqlite::Transaction,
    entries: I,
    label: Option<&str>,
) -> rusqlite::Result<usize>
where
    I: IntoIterator<Item = (&'a str, &'a str)>,
{
    let label = label.map(normalize_text);
    let label = label.as_deref();

    let mut stmt = tx.prepare_cached(
        "INSERT INTO translations (jp, en, label) VALUES (?1, ?2, ?3)
        ON CONFLICT(jp) DO NOTHING",
    )?;
    let mut inserted = 0;
    for (jp, en) in entries {
        let jp = normalize_text(jp);
        if jp.trim().is_empty() || en.trim().is_empty() {
            continue;
        }
        inserted += stmt.execute(params![&*jp, &*en, label])?;
    }
    Ok(inserted)
}

pub fn resolve_or_insert_batch<F>(
    conn: &mut rusqlite::Connection,
    lines: &[String],
    label: Option<&str>,
    render: F,
) -> rusqlite::Result<Vec<ResolvedLine>>
where
    F: Fn(&str) -> String,
{
    let norms: Vec<_> = lines.iter().map(|l| normalize_text(l)).collect();

    // 1) short read, no transaction held afterwards
    let mut hits = Vec::with_capacity(lines.len());
    {
        let mut select = conn.prepare_cached("SELECT en, label FROM translations WHERE jp = ?1")?;
        for n in &norms {
            hits.push(
                select
                    .query_row(params![&**n], |r| {
                        Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?))
                    })
                    .optional()?,
            );
        }
    }

    // 2) render outside any transaction; dedupe within the batch
    let label = label.map(normalize_text);
    let label = label.as_deref();

    let mut rendered: HashMap<String, String> = HashMap::new();
    let mut out = Vec::with_capacity(lines.len());
    for ((line, norm), hit) in lines.iter().zip(&norms).zip(hits) {
        if let Some((en, lbl)) = hit {
            out.push(ResolvedLine {
                en,
                label: lbl,
                from_cache: true,
            });
            continue;
        }

        let en = rendered
            .entry(norm.to_string())
            .or_insert_with(|| render(line).trim().to_string())
            .clone();

        out.push(ResolvedLine {
            en,
            label: label.map(str::to_owned),
            from_cache: false,
        });
    }

    // 3) short write transaction (IMMEDIATE so it can't hit BUSY_SNAPSHOT)
    let mut lost: HashMap<String, (String, Option<String>)> = HashMap::new();

    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    {
        let mut insert = tx.prepare_cached(
            "INSERT INTO translations (jp, en, label) VALUES (?1, ?2, ?3)
            ON CONFLICT(jp) DO NOTHING",
        )?;
        for (norm, en) in &rendered {
            if norm.is_empty() || en.is_empty() {
                continue;
            }
            if insert.execute(params![norm, en, label])? == 0 {
                let stored = tx
                    .query_row(
                        "SELECT en, label FROM translations WHERE jp = ?1",
                        params![norm],
                        |r| Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?)),
                    )
                    .optional()?;
                if let Some(row) = stored {
                    lost.insert(norm.clone(), row);
                }
            }
        }
    }
    tx.commit()?;

    for (line, norm) in out.iter_mut().zip(&norms) {
        if line.from_cache {
            continue;
        }
        let key: &str = norm;
        if let Some((en, lbl)) = lost.get(key) {
            line.en = en.clone();
            line.label = lbl.clone();
            line.from_cache = true;
        }
    }

    Ok(out)
}
