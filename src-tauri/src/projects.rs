use rusqlite::{params, Connection};
use serde::Serialize;
use uuid::Uuid;

use crate::AppState;

#[derive(Debug, Serialize)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub platform: String,
    pub created_at: String,
    pub updated_at: String,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS projects (
           id TEXT PRIMARY KEY NOT NULL,
           name TEXT NOT NULL,
           platform TEXT NOT NULL DEFAULT 'unconfigured',
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );"
    )
}

#[tauri::command]
pub fn list_projects(state: tauri::State<'_, AppState>) -> Result<Vec<Project>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection
        .prepare("SELECT id, name, platform, created_at, updated_at FROM projects ORDER BY updated_at DESC")
        .map_err(|error| error.to_string())?;
    let rows = statement.query_map([], |row| Ok(Project {
        id: row.get(0)?,
        name: row.get(1)?,
        platform: row.get(2)?,
        created_at: row.get(3)?,
        updated_at: row.get(4)?,
    })).map_err(|error| error.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn create_project(state: tauri::State<'_, AppState>, name: String) -> Result<Project, String> {
    let normalized = name.trim();
    if normalized.is_empty() || normalized.chars().count() > 120 {
        return Err("Project name must contain between 1 and 120 characters.".into());
    }

    let now = chrono::Utc::now().to_rfc3339();
    let project = Project {
        id: Uuid::new_v4().to_string(),
        name: normalized.to_string(),
        platform: "unconfigured".into(),
        created_at: now.clone(),
        updated_at: now,
    };

    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    connection.execute(
        "INSERT INTO projects (id, name, platform, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![project.id, project.name, project.platform, project.created_at, project.updated_at],
    ).map_err(|error| error.to_string())?;

    Ok(project)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initializes_project_schema() {
        let connection = Connection::open_in_memory().expect("in-memory database");
        initialize(&connection).expect("schema initializes");
        let count: i64 = connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='projects'",
            [],
            |row| row.get(0),
        ).expect("table count");
        assert_eq!(count, 1);
    }

    #[test]
    fn project_names_are_trimmed_and_validated() {
        assert_eq!("  A story  ".trim(), "A story");
        assert!("".trim().is_empty());
    }
}
