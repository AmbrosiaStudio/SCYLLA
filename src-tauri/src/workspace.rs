use rusqlite::{params, Connection};
use serde::Serialize;
use uuid::Uuid;

use crate::{history, projects::Message, AppState};

const SUPPORTED_PLATFORMS: &[&str] = &[
    "imessage", "x", "x_ios", "x_android",
    "whatsapp", "whatsapp_ios", "whatsapp_android",
    "telegram", "telegram_ios", "telegram_android",
    "instagram", "instagram_ios", "instagram_android",
    "kakaotalk_ios", "kakaotalk_android",
    "messenger", "messenger_ios", "messenger_android",
    "snapchat", "snapchat_ios", "snapchat_android",
    "tinder", "instagram_story", "notification",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    pub id: String,
    pub project_id: String,
    pub title: String,
    pub platform: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Character {
    pub id: String,
    pub project_id: String,
    pub display_name: String,
    pub handle: Option<String>,
    pub avatar_path: Option<String>,
    pub bio: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "PRAGMA foreign_keys = ON;
         CREATE TABLE IF NOT EXISTS conversations (
           id TEXT PRIMARY KEY NOT NULL,
           project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
           title TEXT NOT NULL,
           platform TEXT NOT NULL DEFAULT 'imessage',
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_conversations_project_updated
           ON conversations(project_id, updated_at DESC);
         CREATE TABLE IF NOT EXISTS characters (
           id TEXT PRIMARY KEY NOT NULL,
           project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
           display_name TEXT NOT NULL,
           handle TEXT,
           avatar_path TEXT,
           bio TEXT,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_characters_project_name
           ON characters(project_id, display_name);
         CREATE TABLE IF NOT EXISTS message_revisions (
           id TEXT PRIMARY KEY NOT NULL,
           message_id TEXT NOT NULL,
           project_id TEXT NOT NULL,
           body TEXT NOT NULL,
           author TEXT NOT NULL,
           direction TEXT NOT NULL,
           operation TEXT NOT NULL CHECK(operation IN ('edit', 'delete')),
           created_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_message_revisions_message
           ON message_revisions(message_id, created_at DESC);"
    )?;

    let has_conversation_id = {
        let mut statement = connection.prepare("PRAGMA table_info(messages)")?;
        let columns = statement.query_map([], |row| row.get::<_, String>(1))?;
        columns.collect::<Result<Vec<_>, _>>()?.iter().any(|name| name == "conversation_id")
    };
    if !has_conversation_id {
        connection.execute("ALTER TABLE messages ADD COLUMN conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL", [])?;
    }

    // Preserve legacy project-level messages by moving them into a default conversation.
    connection.execute(
        "INSERT INTO conversations (id, project_id, title, platform, created_at, updated_at)
         SELECT lower(hex(randomblob(16))), p.id, 'Conversation 1', 'imessage', datetime('now'), datetime('now')
         FROM projects p
         WHERE EXISTS (SELECT 1 FROM messages m WHERE m.project_id = p.id AND m.conversation_id IS NULL)
           AND NOT EXISTS (SELECT 1 FROM conversations c WHERE c.project_id = p.id)",
        [],
    )?;
    connection.execute(
        "UPDATE messages
         SET conversation_id = (
           SELECT c.id FROM conversations c
           WHERE c.project_id = messages.project_id
           ORDER BY c.created_at ASC LIMIT 1
         )
         WHERE conversation_id IS NULL",
        [],
    )?;
    Ok(())
}

#[tauri::command]
pub fn list_conversations(state: tauri::State<'_, AppState>, project_id: String) -> Result<Vec<Conversation>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, project_id, title, platform, created_at, updated_at
         FROM conversations WHERE project_id = ?1 ORDER BY updated_at DESC"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([project_id], |row| Ok(Conversation {
        id: row.get(0)?, project_id: row.get(1)?, title: row.get(2)?,
        platform: row.get(3)?, created_at: row.get(4)?, updated_at: row.get(5)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn create_conversation(
    state: tauri::State<'_, AppState>,
    project_id: String,
    title: String,
    platform: Option<String>,
) -> Result<Conversation, String> {
    let title = title.trim();
    if title.is_empty() || title.chars().count() > 120 {
        return Err("Conversation title must contain between 1 and 120 characters.".into());
    }
    let platform = platform.unwrap_or_else(|| "imessage".into());
    if !SUPPORTED_PLATFORMS.contains(&platform.as_str()) {
        return Err("Unsupported conversation platform.".into());
    }
    let now = chrono::Utc::now().to_rfc3339();
    let item = Conversation {
        id: Uuid::new_v4().to_string(), project_id: project_id.clone(),
        title: title.to_string(), platform, created_at: now.clone(), updated_at: now,
    };
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let exists: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM projects WHERE id = ?1)", [&project_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if !exists { return Err("Project does not exist.".into()); }
    connection.execute(
        "INSERT INTO conversations (id, project_id, title, platform, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![item.id, item.project_id, item.title, item.platform, item.created_at, item.updated_at],
    ).map_err(|error| error.to_string())?;
    Ok(item)
}

#[tauri::command]
pub fn update_conversation_title(
    state: tauri::State<'_, AppState>,
    conversation_id: String,
    title: String,
) -> Result<Conversation, String> {
    let title = title.trim();
    if title.is_empty() || title.chars().count() > 120 {
        return Err("Conversation title must contain between 1 and 120 characters.".into());
    }
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let changed = connection.execute(
        "UPDATE conversations SET title = ?1, updated_at = ?2 WHERE id = ?3",
        params![title, now, conversation_id],
    ).map_err(|error| error.to_string())?;
    if changed == 0 { return Err("Conversation does not exist.".into()); }
    connection.query_row(
        "SELECT id, project_id, title, platform, created_at, updated_at FROM conversations WHERE id = ?1",
        [&conversation_id],
        |row| Ok(Conversation {
            id: row.get(0)?, project_id: row.get(1)?, title: row.get(2)?, platform: row.get(3)?,
            created_at: row.get(4)?, updated_at: row.get(5)?,
        }),
    ).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_conversation(
    state: tauri::State<'_, AppState>,
    conversation_id: String,
) -> Result<(), String> {
    let mut connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let transaction = connection.transaction().map_err(|error| error.to_string())?;
    let storage_names = {
        let mut statement = transaction.prepare(
            "SELECT storage_name FROM media_assets WHERE conversation_id = ?1"
        ).map_err(|error| error.to_string())?;
        let rows = statement.query_map([&conversation_id], |row| row.get::<_, String>(0))
            .map_err(|error| error.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())?
    };
    let exists: bool = transaction.query_row(
        "SELECT EXISTS(SELECT 1 FROM conversations WHERE id = ?1)",
        [&conversation_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if !exists { return Err("Conversation does not exist.".into()); }

    transaction.execute(
        "DELETE FROM message_revisions WHERE message_id IN
         (SELECT id FROM messages WHERE conversation_id = ?1)",
        [&conversation_id],
    ).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM media_assets WHERE conversation_id = ?1", [&conversation_id])
        .map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM messages WHERE conversation_id = ?1", [&conversation_id])
        .map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM conversations WHERE id = ?1", [&conversation_id])
        .map_err(|error| error.to_string())?;
    transaction.commit().map_err(|error| error.to_string())?;

    for storage_name in storage_names {
        if !storage_name.contains('/') && !storage_name.contains('\\') && !storage_name.contains("..") {
            let _ = std::fs::remove_file(state.media_dir.join(storage_name));
        }
    }
    Ok(())
}

#[tauri::command]
pub fn update_conversation_platform(
    state: tauri::State<'_, AppState>,
    conversation_id: String,
    platform: String,
) -> Result<(), String> {
    if !SUPPORTED_PLATFORMS.contains(&platform.as_str()) {
        return Err("Unsupported conversation platform.".into());
    }
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let changed = connection.execute(
        "UPDATE conversations SET platform = ?1, updated_at = ?2 WHERE id = ?3",
        params![platform, now, conversation_id],
    ).map_err(|error| error.to_string())?;
    if changed == 0 { return Err("Conversation does not exist.".into()); }
    Ok(())
}

#[tauri::command]
pub fn list_characters(state: tauri::State<'_, AppState>, project_id: String) -> Result<Vec<Character>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, project_id, display_name, handle, avatar_path, bio, created_at, updated_at
         FROM characters WHERE project_id = ?1 ORDER BY display_name COLLATE NOCASE"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([project_id], |row| Ok(Character {
        id: row.get(0)?, project_id: row.get(1)?, display_name: row.get(2)?,
        handle: row.get(3)?, avatar_path: row.get(4)?, bio: row.get(5)?,
        created_at: row.get(6)?, updated_at: row.get(7)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn create_character(
    state: tauri::State<'_, AppState>,
    project_id: String,
    display_name: String,
    handle: Option<String>,
    bio: Option<String>,
) -> Result<Character, String> {
    let display_name = display_name.trim();
    if display_name.is_empty() || display_name.chars().count() > 80 {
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
    let now = chrono::Utc::now().to_rfc3339();
    let item = Character {
        id: Uuid::new_v4().to_string(), project_id: project_id.clone(),
        display_name: display_name.to_string(), handle, avatar_path: None, bio,
        created_at: now.clone(), updated_at: now,
    };
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    connection.execute(
        "INSERT INTO characters (id, project_id, display_name, handle, avatar_path, bio, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![item.id, item.project_id, item.display_name, item.handle, item.avatar_path, item.bio, item.created_at, item.updated_at],
    ).map_err(|error| error.to_string())?;
    Ok(item)
}

#[tauri::command]
pub fn update_message(
    state: tauri::State<'_, AppState>,
    message_id: String,
    author: String,
    body: String,
    direction: String,
) -> Result<(), String> {
    let author = author.trim();
    let body = body.trim();
    if author.is_empty() || author.chars().count() > 80 { return Err("Character name must contain between 1 and 80 characters.".into()); }
    if body.is_empty() || body.chars().count() > 10000 { return Err("Message must contain between 1 and 10,000 characters.".into()); }
    if direction != "incoming" && direction != "outgoing" { return Err("Message direction must be incoming or outgoing.".into()); }
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let old: (String, String, String, String, String, String) = connection.query_row(
        "SELECT project_id, author, body, direction, created_at, conversation_id FROM messages WHERE id = ?1",
        [&message_id], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?))
    ).map_err(|error| error.to_string())?;
    let before = Message { id: message_id.clone(), project_id: old.0.clone(), author: old.1.clone(), body: old.2.clone(), direction: old.3.clone(), created_at: old.4.clone() };
    let after = Message { id: message_id.clone(), project_id: old.0.clone(), author: author.to_string(), body: body.to_string(), direction: direction.clone(), created_at: old.4.clone() };
    history::record_message(&connection, &old.0, &old.5, &message_id, Some(&before), Some(&after)).map_err(|error| error.to_string())?;
    connection.execute(
        "INSERT INTO message_revisions (id, message_id, project_id, body, author, direction, operation, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'edit', ?7)",
        params![Uuid::new_v4().to_string(), message_id, old.0, old.2, old.1, old.3, now],
    ).map_err(|error| error.to_string())?;
    connection.execute(
        "UPDATE messages SET author = ?1, body = ?2, direction = ?3 WHERE id = ?4",
        params![author, body, direction, message_id],
    ).map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_message(state: tauri::State<'_, AppState>, message_id: String) -> Result<(), String> {
    let now = chrono::Utc::now().to_rfc3339();
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let old: (String, String, String, String, String, String) = connection.query_row(
        "SELECT project_id, author, body, direction, created_at, conversation_id FROM messages WHERE id = ?1",
        [&message_id], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?))
    ).map_err(|error| error.to_string())?;
    let before = Message { id: message_id.clone(), project_id: old.0.clone(), author: old.1.clone(), body: old.2.clone(), direction: old.3.clone(), created_at: old.4.clone() };
    history::record_message(&connection, &old.0, &old.5, &message_id, Some(&before), None).map_err(|error| error.to_string())?;
    connection.execute(
        "INSERT INTO message_revisions (id, message_id, project_id, body, author, direction, operation, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'delete', ?7)",
        params![Uuid::new_v4().to_string(), message_id, old.0, old.2, old.1, old.3, now],
    ).map_err(|error| error.to_string())?;
    connection.execute("DELETE FROM messages WHERE id = ?1", [&message_id]).map_err(|error| error.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn database() -> Connection {
        let connection = Connection::open_in_memory().expect("in-memory database");
        connection.execute_batch(
            "CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, platform TEXT NOT NULL DEFAULT 'unconfigured', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
             CREATE TABLE messages (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL, direction TEXT NOT NULL, created_at TEXT NOT NULL);"
        ).expect("legacy schema");
        connection
    }

    #[test]
    fn initializes_new_tables_and_migrates_legacy_messages() {
        let connection = database();
        initialize(&connection).expect("workspace migration");
        initialize(&connection).expect("migration is idempotent");
        let columns: i64 = connection.query_row(
            "SELECT COUNT(*) FROM pragma_table_info('messages') WHERE name = 'conversation_id'",
            [], |row| row.get(0)
        ).expect("column count");
        assert_eq!(columns, 1);
    }

    #[test]
    fn supports_independent_ios_and_android_device_targets() {
        for platform in ["imessage", "x_ios", "x_android", "whatsapp_ios", "whatsapp_android", "telegram_ios", "telegram_android", "instagram_ios", "instagram_android", "messenger_ios", "messenger_android", "snapchat_ios", "snapchat_android"] {
            assert!(SUPPORTED_PLATFORMS.contains(&platform), "missing {platform}");
        }
        assert!(!SUPPORTED_PLATFORMS.contains(&"unknown_android"));
    }

    #[test]
    fn migration_creates_character_and_revision_tables() {
        let connection = database();
        initialize(&connection).expect("workspace migration");
        let count: i64 = connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('characters', 'message_revisions', 'conversations')",
            [], |row| row.get(0)
        ).expect("table count");
        assert_eq!(count, 3);
    }
}
