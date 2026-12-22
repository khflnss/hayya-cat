use rusqlite::{Connection, Result};
use std::path::Path;

pub fn init_db(db_path: &Path) -> Result<Connection> {
    let conn = Connection::open(db_path)?;

    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS prayer_schedules (
          date_iso TEXT NOT NULL,
          location_key TEXT NOT NULL,
          fajr_ts INTEGER NOT NULL,
          dhuhr_ts INTEGER NOT NULL,
          asr_ts INTEGER NOT NULL,
          maghrib_ts INTEGER NOT NULL,
          isha_ts INTEGER NOT NULL,
          source TEXT NOT NULL,
          fetched_at INTEGER NOT NULL,
          PRIMARY KEY (date_iso, location_key)
        );

        CREATE TABLE IF NOT EXISTS prayer_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date_iso TEXT NOT NULL,
          prayer_name TEXT NOT NULL,
          status TEXT NOT NULL,
          locked_at INTEGER,
          returned_at INTEGER,
          note TEXT,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS meta_state (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        ",
    )?;

    Ok(conn)
}