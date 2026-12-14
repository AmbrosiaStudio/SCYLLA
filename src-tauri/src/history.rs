use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use crate::{projects::Message, AppState};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryStatus {
    pub can_undo: bool,
    pub can_redo: bool,
    pub cursor: i64,
    pub latest_sequence: i64,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS history_entries (
          sequence INTEGER PRIMARY KEY AUTOINCREMENT,
          project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          message_id TEXT NOT NULL,
          before_json TEXT,
          after_json TEXT,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_history_conversation_sequence
          ON history_entries(conversation_id, sequence DESC);
        CREATE TABLE IF NOT EXISTS history_cursors (
          conversation_id TEXT PRIMARY KEY NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          cursor_sequence INTEGER NOT NULL DEFAULT 0
        );"
    )
}

pub fn record_message(
    connection: &Connection,
    project_id: &str,
    conversation_id: &str,
    message_id: &str,
    before: Option<&Message>,
    after: Option<&Message>,
) -> Result<(), rusqlite::Error> {
    let cursor: i64 = connection.query_row(
        "SELECT cursor_sequence FROM history_cursors WHERE conversation_id = ?1",
        [conversation_id], |row| row.get(0)
    ).optional()?.unwrap_or(0);
    connection.execute(
        "DELETE FROM history_entries WHERE conversation_id = ?1 AND sequence > ?2",
        params![conversation_id, cursor],
    )?;
    let before_json = before.map(serde_json::to_string).transpose().map_err(|error| rusqlite::Error::ToSqlConversionFailure(Box::new(error)))?;
    let after_json = after.map(serde_json::to_string).transpose().map_err(|error| rusqlite::Error::ToSqlConversionFailure(Box::new(error)))?;
    connection.execute(
        "INSERT INTO history_entries (project_id, conversation_id, message_id, before_json, after_json, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![project_id, conversation_id, message_id, before_json, after_json, chrono::Utc::now().to_rfc3339()],
    )?;
    let sequence = connection.last_insert_rowid();
    connection.execute(
        "INSERT INTO history_cursors (conversation_id, cursor_sequence) VALUES (?1, ?2)
         ON CONFLICT(conversation_id) DO UPDATE SET cursor_sequence = excluded.cursor_sequence",
        params![conversation_id, sequence],
    )?;
    Ok(())
}

fn apply_snapshot(connection: &Connection, message_id: &str, snapshot: Option<String>, conversation_id: &str) -> Result<(), String> {
    connection.execute("DELETE FROM messages WHERE id = ?1", [message_id]).map_err(|e| e.to_string())?;
    if let Some(json) = snapshot {
        let message: Message = serde_json::from_str(&json).map_err(|e| e.to_string())?;
        connection.execute(
            "INSERT INTO messages (id, project_id, author, body, direction, created_at, conversation_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![message.id, message.project_id, message.author, message.body, message.direction, message.created_at, conversation_id],
        ).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn status_for(connection: &Connection, conversation_id: &str) -> Result<HistoryStatus, String> {
    let cursor: i64 = connection.query_row(
        "SELECT cursor_sequence FROM history_cursors WHERE conversation_id = ?1",
        [conversation_id], |row| row.get(0)
    ).optional().map_err(|e| e.to_string())?.unwrap_or(0);
    let latest: i64 = connection.query_row(
        "SELECT COALESCE(MAX(sequence), 0) FROM history_entries WHERE conversation_id = ?1",
        [conversation_id], |row| row.get(0)
    ).map_err(|e| e.to_string())?;
    let can_undo: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM history_entries WHERE conversation_id = ?1 AND sequence <= ?2)",
        params![conversation_id, cursor], |row| row.get(0)
    ).map_err(|e| e.to_string())?;
    let can_redo: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM history_entries WHERE conversation_id = ?1 AND sequence > ?2)",
        params![conversation_id, cursor], |row| row.get(0)
    ).map_err(|e| e.to_string())?;
    Ok(HistoryStatus { can_undo, can_redo, cursor, latest_sequence: latest })
}


#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MessageRevision {
    pub id: String,
    pub message_id: String,
    pub body: String,
    pub author: String,
    pub direction: String,
    pub operation: String,
    pub created_at: String,
}

#[tauri::command]
pub fn list_message_revisions(
    state: tauri::State<'_, AppState>,
    message_id: String,
) -> Result<Vec<MessageRevision>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, message_id, body, author, direction, operation, created_at
         FROM message_revisions WHERE message_id = ?1 ORDER BY created_at DESC LIMIT 50"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([message_id], |row| Ok(MessageRevision {
        id: row.get(0)?, message_id: row.get(1)?, body: row.get(2)?, author: row.get(3)?,
        direction: row.get(4)?, operation: row.get(5)?, created_at: row.get(6)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn history_status(state: tauri::State<'_, AppState>, conversation_id: String) -> Result<HistoryStatus, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    status_for(&connection, &conversation_id)
}

#[tauri::command]
pub fn undo_message_action(state: tauri::State<'_, AppState>, conversation_id: String) -> Result<HistoryStatus, String> {
    let mut connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let transaction = connection.transaction().map_err(|e| e.to_string())?;
    let status = status_for(&transaction, &conversation_id)?;
    if status.can_undo {
        let (sequence, message_id, before_json): (i64, String, Option<String>) = transaction.query_row(
            "SELECT sequence, message_id, before_json FROM history_entries
             WHERE conversation_id = ?1 AND sequence <= ?2 ORDER BY sequence DESC LIMIT 1",
            params![conversation_id, status.cursor], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        ).map_err(|e| e.to_string())?;
        apply_snapshot(&transaction, &message_id, before_json, &conversation_id)?;
        transaction.execute("UPDATE history_cursors SET cursor_sequence = ?1 WHERE conversation_id = ?2",
            params![sequence - 1, conversation_id]).map_err(|e| e.to_string())?;
    }
    transaction.commit().map_err(|e| e.to_string())?;
    status_for(&connection, &conversation_id)
}

#[tauri::command]
pub fn redo_message_action(state: tauri::State<'_, AppState>, conversation_id: String) -> Result<HistoryStatus, String> {
    let mut connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let transaction = connection.transaction().map_err(|e| e.to_string())?;
    let status = status_for(&transaction, &conversation_id)?;
    if status.can_redo {
        let (sequence, message_id, after_json): (i64, String, Option<String>) = transaction.query_row(
            "SELECT sequence, message_id, after_json FROM history_entries
             WHERE conversation_id = ?1 AND sequence > ?2 ORDER BY sequence ASC LIMIT 1",
            params![conversation_id, status.cursor], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        ).map_err(|e| e.to_string())?;
        apply_snapshot(&transaction, &message_id, after_json, &conversation_id)?;
        transaction.execute("UPDATE history_cursors SET cursor_sequence = ?1 WHERE conversation_id = ?2",
            params![sequence, conversation_id]).map_err(|e| e.to_string())?;
    }
    transaction.commit().map_err(|e| e.to_string())?;
    status_for(&connection, &conversation_id)
}
