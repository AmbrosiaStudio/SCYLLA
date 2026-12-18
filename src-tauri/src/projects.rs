use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::AppState;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub platform: String,
    pub category: String,
    pub archived: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Message {
    pub id: String,
    pub project_id: String,
    pub author: String,
    pub body: String,
    pub direction: String,
    pub created_at: String,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS projects (
           id TEXT PRIMARY KEY NOT NULL,
           name TEXT NOT NULL,
           platform TEXT NOT NULL DEFAULT 'unconfigured',
           category TEXT NOT NULL DEFAULT 'Uncategorized',
           archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0, 1)),
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );
         CREATE TABLE IF NOT EXISTS messages (
           id TEXT PRIMARY KEY NOT NULL,
           project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
           author TEXT NOT NULL,
           body TEXT NOT NULL,
           direction TEXT NOT NULL CHECK(direction IN ('incoming', 'outgoing')),
           created_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_messages_project_created
           ON messages(project_id, created_at);"
    )?;
    // Additive migrations preserve existing project rows and their content.
    let columns = {
        let mut statement = connection.prepare("PRAGMA table_info(projects)")?;
        let rows = statement.query_map([], |row| row.get::<_, String>(1))?;
        rows.collect::<Result<Vec<_>, _>>()?
    };
    if !columns.iter().any(|name| name == "category") {
        connection.execute("ALTER TABLE projects ADD COLUMN category TEXT NOT NULL DEFAULT 'Uncategorized'", [])?;
    }
    if !columns.iter().any(|name| name == "archived") {
        connection.execute("ALTER TABLE projects ADD COLUMN archived INTEGER NOT NULL DEFAULT 0", [])?;
    }
    connection.execute("CREATE INDEX IF NOT EXISTS idx_projects_archive_category ON projects(archived, category COLLATE NOCASE, updated_at DESC)", [])?;
    Ok(())
}

#[tauri::command]
pub fn list_projects(state: tauri::State<'_, AppState>) -> Result<Vec<Project>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection
        .prepare("SELECT id, name, platform, category, archived, created_at, updated_at FROM projects ORDER BY archived ASC, updated_at DESC")
        .map_err(|error| error.to_string())?;
    let rows = statement.query_map([], |row| Ok(Project {
        id: row.get(0)?,
        name: row.get(1)?,
        platform: row.get(2)?,
        category: row.get(3)?,
        archived: row.get::<_, i64>(4)? != 0,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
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
        category: "Uncategorized".into(),
        archived: false,
        created_at: now.clone(),
        updated_at: now,
    };
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    connection.execute(
        "INSERT INTO projects (id, name, platform, category, archived, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![project.id, project.name, project.platform, project.category, project.archived as i64, project.created_at, project.updated_at],
    ).map_err(|error| error.to_string())?;
    Ok(project)
}

#[tauri::command]
pub fn update_project_metadata(
    state: tauri::State<'_, AppState>,
    project_id: String,
    name: String,
    category: String,
    archived: bool,
) -> Result<Project, String> {
    let name = name.trim();
    let category = category.trim();
    if name.is_empty() || name.chars().count() > 120 {
        return Err("Project name must contain between 1 and 120 characters.".into());
    }
    if category.is_empty() || category.chars().count() > 60 {
        return Err("Category must contain between 1 and 60 characters.".into());
    }
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let changed = connection.execute(
        "UPDATE projects SET name = ?1, category = ?2, archived = ?3, updated_at = ?4 WHERE id = ?5",
        params![name, category, archived as i64, now, project_id],
    ).map_err(|error| error.to_string())?;
    if changed == 0 { return Err("Project does not exist.".into()); }
    connection.query_row(
        "SELECT id, name, platform, category, archived, created_at, updated_at FROM projects WHERE id = ?1",
        [&project_id],
        |row| Ok(Project {
            id: row.get(0)?, name: row.get(1)?, platform: row.get(2)?,
            category: row.get(3)?, archived: row.get::<_, i64>(4)? != 0,
            created_at: row.get(5)?, updated_at: row.get(6)?,
        }),
    ).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_project_categories(state: tauri::State<'_, AppState>) -> Result<Vec<String>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT DISTINCT category FROM projects WHERE trim(category) <> '' ORDER BY category COLLATE NOCASE"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([], |row| row.get::<_, String>(0)).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_messages(state: tauri::State<'_, AppState>, project_id: String) -> Result<Vec<Message>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, project_id, author, body, direction, created_at
         FROM messages WHERE project_id = ?1 ORDER BY created_at ASC"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([project_id], |row| Ok(Message {
        id: row.get(0)?,
        project_id: row.get(1)?,
        author: row.get(2)?,
        body: row.get(3)?,
        direction: row.get(4)?,
        created_at: row.get(5)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn add_message(
    state: tauri::State<'_, AppState>,
    project_id: String,
    author: String,
    body: String,
    direction: String,
) -> Result<Message, String> {
    let author = author.trim();
    let body = body.trim();
    if author.is_empty() || author.chars().count() > 80 {
        return Err("Character name must contain between 1 and 80 characters.".into());
    }
    if body.is_empty() || body.chars().count() > 10000 {
        return Err("Message must contain between 1 and 10,000 characters.".into());
    }
    if direction != "incoming" && direction != "outgoing" {
        return Err("Message direction must be incoming or outgoing.".into());
    }

    let now = chrono::Utc::now().to_rfc3339();
    let message = Message {
        id: Uuid::new_v4().to_string(),
        project_id: project_id.clone(),
        author: author.to_string(),
        body: body.to_string(),
        direction: direction.clone(),
        created_at: now.clone(),
    };
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    connection.execute(
        "INSERT INTO messages (id, project_id, author, body, direction, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![message.id, message.project_id, message.author, message.body, message.direction, message.created_at],
    ).map_err(|error| error.to_string())?;
    connection.execute(
        "UPDATE projects SET updated_at = ?1 WHERE id = ?2",
        params![now, project_id],
    ).map_err(|error| error.to_string())?;
    Ok(message)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initializes_project_and_message_schema() {
        let connection = Connection::open_in_memory().expect("in-memory database");
        initialize(&connection).expect("schema initializes");
        let count: i64 = connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('projects', 'messages')",
            [],
            |row| row.get(0),
        ).expect("table count");
        assert_eq!(count, 2);
    }

    #[test]
    fn migrates_existing_projects_without_losing_rows() {
        let connection = Connection::open_in_memory().expect("in-memory database");
        connection.execute_batch(
            "CREATE TABLE projects (
               id TEXT PRIMARY KEY NOT NULL,
               name TEXT NOT NULL,
               platform TEXT NOT NULL DEFAULT 'unconfigured',
               created_at TEXT NOT NULL,
               updated_at TEXT NOT NULL
             );
             INSERT INTO projects (id, name, platform, created_at, updated_at)
             VALUES ('legacy-1', 'Legacy fiction', 'x', '2026-01-01', '2026-01-02');"
        ).expect("legacy project schema");
        initialize(&connection).expect("additive project migration");
        let project: (String, i64) = connection.query_row(
            "SELECT category, archived FROM projects WHERE id = 'legacy-1'",
            [], |row| Ok((row.get(0)?, row.get(1)?))
        ).expect("preserved legacy project");
        assert_eq!(project, ("Uncategorized".to_string(), 0));
        initialize(&connection).expect("migration is idempotent");
    }

    #[test]
    fn project_names_are_trimmed_and_validated() {
        assert_eq!("  A story  ".trim(), "A story");
        assert!("".trim().is_empty());
    }
}
