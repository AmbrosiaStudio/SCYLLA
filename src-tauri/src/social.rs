use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use serde_json::Value;
use crate::AppState;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDocument {
    pub project_id: String,
    pub document_key: String,
    pub document_json: String,
    pub updated_at: String,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS workspace_documents (
           project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
           document_key TEXT NOT NULL,
           document_json TEXT NOT NULL,
           updated_at TEXT NOT NULL,
           PRIMARY KEY(project_id, document_key)
         );
         CREATE INDEX IF NOT EXISTS idx_workspace_documents_updated
           ON workspace_documents(updated_at DESC);"
    )
}

#[tauri::command]
pub fn get_workspace_document(
    state: tauri::State<'_, AppState>,
    project_id: String,
    document_key: String,
) -> Result<Option<String>, String> {
    if document_key.is_empty() || document_key.len() > 80 {
        return Err("Workspace document key must contain 1–80 characters.".into());
    }
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    connection.query_row(
        "SELECT document_json FROM workspace_documents WHERE project_id = ?1 AND document_key = ?2",
        params![project_id, document_key],
        |row| row.get(0),
    ).optional().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_workspace_document(
    state: tauri::State<'_, AppState>,
    project_id: String,
    document_key: String,
    document_json: String,
) -> Result<(), String> {
    if document_key.is_empty() || document_key.len() > 80 {
        return Err("Workspace document key must contain 1–80 characters.".into());
    }
    if document_json.len() > 10 * 1024 * 1024 {
        return Err("Workspace document exceeds 10 MB.".into());
    }
    serde_json::from_str::<Value>(&document_json).map_err(|_| "Invalid workspace document JSON.".to_string())?;
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let exists: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM projects WHERE id = ?1)",
        [&project_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if !exists { return Err("Project does not exist.".into()); }
    connection.execute(
        "INSERT INTO workspace_documents(project_id, document_key, document_json, updated_at)
         VALUES(?1, ?2, ?3, ?4)
         ON CONFLICT(project_id, document_key) DO UPDATE SET
           document_json = excluded.document_json, updated_at = excluded.updated_at",
        params![project_id, document_key, document_json, now],
    ).map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_character_profile(
    state: tauri::State<'_, AppState>,
    character_id: String,
    display_name: String,
    handle: Option<String>,
    bio: Option<String>,
    avatar_path: Option<String>,
) -> Result<(), String> {
    let name = display_name.trim();
    if name.is_empty() || name.chars().count() > 80 {
        return Err("Character name must contain between 1 and 80 characters.".into());
    }
    let handle = handle.map(|value| value.trim().trim_start_matches('@').to_string()).filter(|value| !value.is_empty());
    if handle.as_ref().is_some_and(|value| value.chars().count() > 64) {
        return Err("Character handle cannot exceed 64 characters.".into());
    }
    let bio = bio.map(|value| value.trim().to_string()).filter(|value| !value.is_empty());
    if bio.as_ref().is_some_and(|value| value.chars().count() > 500) {
        return Err("Character bio cannot exceed 500 characters.".into());
    }
    let avatar_path = avatar_path.filter(|value| !value.trim().is_empty());
    if avatar_path.as_ref().is_some_and(|value| value.len() > 512 || value.contains("..") || value.contains('\\')) {
        return Err("Avatar path must be a safe app-managed relative path.".into());
    }
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let changed = connection.execute(
        "UPDATE characters SET display_name = ?1, handle = ?2, bio = ?3, avatar_path = ?4, updated_at = ?5 WHERE id = ?6",
        params![name, handle, bio, avatar_path, now, character_id],
    ).map_err(|error| error.to_string())?;
    if changed == 0 { return Err("Character does not exist.".into()); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn creates_persistent_document_table() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE projects(id TEXT PRIMARY KEY);").unwrap();
        initialize(&c).unwrap();
        let count: i64 = c.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='workspace_documents'",
            [], |r| r.get(0)
        ).unwrap();
        assert_eq!(count, 1);
    }
}
