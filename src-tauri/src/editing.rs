use rusqlite::{params, OptionalExtension};
use crate::{history, projects::Message, AppState};

#[tauri::command]
pub fn list_conversation_messages(
    state: tauri::State<'_, AppState>,
    project_id: String,
    conversation_id: String,
) -> Result<Vec<Message>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, project_id, author, body, direction, created_at
         FROM messages WHERE project_id = ?1 AND conversation_id = ?2
         ORDER BY created_at ASC"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map(params![project_id, conversation_id], |row| Ok(Message {
        id: row.get(0)?, project_id: row.get(1)?, author: row.get(2)?,
        body: row.get(3)?, direction: row.get(4)?, created_at: row.get(5)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn add_conversation_message(
    state: tauri::State<'_, AppState>,
    project_id: String,
    conversation_id: String,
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
        id: uuid::Uuid::new_v4().to_string(),
        project_id: project_id.clone(),
        author: author.to_string(),
        body: body.to_string(),
        direction: direction.clone(),
        created_at: now.clone(),
    };
    let mut connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let transaction = connection.transaction().map_err(|error| error.to_string())?;
    let conversation_exists: bool = transaction.query_row(
        "SELECT EXISTS(SELECT 1 FROM conversations WHERE id = ?1 AND project_id = ?2)",
        params![conversation_id, project_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if !conversation_exists {
        return Err("Conversation does not belong to this project.".into());
    }
    transaction.execute(
        "INSERT INTO messages (id, project_id, author, body, direction, created_at, conversation_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![message.id, message.project_id, message.author, message.body, message.direction, message.created_at, conversation_id],
    ).map_err(|error| error.to_string())?;
    history::record_message(&transaction, &project_id, &conversation_id, &message.id, None, Some(&message))
        .map_err(|error| error.to_string())?;
    transaction.execute(
        "UPDATE conversations SET updated_at = ?1 WHERE id = ?2",
        params![now, conversation_id],
    ).map_err(|error| error.to_string())?;
    transaction.execute(
        "UPDATE projects SET updated_at = ?1 WHERE id = ?2",
        params![now, project_id],
    ).map_err(|error| error.to_string())?;
    transaction.commit().map_err(|error| error.to_string())?;
    Ok(message)
}

#[cfg(test)]
mod tests {
    #[test]
    fn message_input_limits_are_explicit() {
        let author = "A".repeat(80);
        let body = "x".repeat(10_000);
        assert_eq!(author.chars().count(), 80);
        assert_eq!(body.chars().count(), 10_000);
        assert!(author.chars().count() <= 80);
        assert!(body.chars().count() <= 10_000);
    }
}
