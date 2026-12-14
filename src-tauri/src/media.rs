use base64::Engine;
use rusqlite::{params, Connection};
use serde::Serialize;
use std::{fs, path::PathBuf};
use tauri::State;
use uuid::Uuid;

use crate::AppState;

const MAX_MEDIA_BYTES: usize = 20 * 1024 * 1024;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaAsset {
    pub id: String,
    pub project_id: String,
    pub conversation_id: String,
    pub message_id: String,
    pub file_name: String,
    pub mime_type: String,
    pub size_bytes: i64,
    pub created_at: String,
}

pub fn initialize(connection: &Connection) -> Result<(), rusqlite::Error> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS media_assets (
          id TEXT PRIMARY KEY NOT NULL,
          project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          message_id TEXT NOT NULL,
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          storage_name TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_media_message ON media_assets(message_id, created_at);"
    )
}

fn valid_signature(mime: &str, bytes: &[u8]) -> bool {
    match mime {
        "image/png" => bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]),
        "image/jpeg" => bytes.starts_with(&[0xff, 0xd8, 0xff]),
        "image/webp" => bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP",
        "image/gif" => bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a"),
        "audio/mpeg" => bytes.starts_with(b"ID3") || (bytes.len() > 1 && bytes[0] == 0xff && bytes[1] & 0xe0 == 0xe0),
        "audio/mp4" => bytes.len() >= 8 && &bytes[4..8] == b"ftyp",
        "audio/ogg" => bytes.starts_with(b"OggS"),
        "audio/wav" | "audio/x-wav" => bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WAVE",
        "audio/webm" => bytes.starts_with(&[0x1a, 0x45, 0xdf, 0xa3]),
        _ => false,
    }
}

fn extension_for(mime: &str) -> Option<&'static str> {
    match mime {
        "image/png" => Some("png"),
        "image/jpeg" => Some("jpg"),
        "image/webp" => Some("webp"),
        "image/gif" => Some("gif"),
        "audio/mpeg" => Some("mp3"),
        "audio/mp4" => Some("m4a"),
        "audio/ogg" => Some("ogg"),
        "audio/wav" | "audio/x-wav" => Some("wav"),
        "audio/webm" => Some("webm"),
        _ => None,
    }
}

#[tauri::command]
pub fn save_media(
    state: State<'_, AppState>,
    project_id: String,
    conversation_id: String,
    message_id: String,
    file_name: String,
    mime_type: String,
    bytes: Vec<u8>,
) -> Result<MediaAsset, String> {
    if bytes.is_empty() || bytes.len() > MAX_MEDIA_BYTES {
        return Err("Media must be between 1 byte and 20 MB.".into());
    }
    let extension = extension_for(&mime_type).ok_or_else(|| "Unsupported media type. Use PNG, JPEG, WebP, GIF or common audio formats.".to_string())?;
    if !valid_signature(&mime_type, &bytes) {
        return Err("The file contents do not match the selected media type.".into());
    }
    let safe_name: String = file_name.chars().filter(|c| !c.is_control() && *c != '/' && *c != '\\').take(120).collect();
    if safe_name.trim().is_empty() { return Err("A valid file name is required.".into()); }

    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let valid: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM messages WHERE id = ?1 AND project_id = ?2 AND conversation_id = ?3)",
        params![message_id, project_id, conversation_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if !valid { return Err("The attachment message does not belong to this conversation.".into()); }

    let id = Uuid::new_v4().to_string();
    let storage_name = format!("{id}.{extension}");
    let destination: PathBuf = state.media_dir.join(&storage_name);
    fs::write(&destination, &bytes).map_err(|error| format!("Could not store media: {error}"))?;
    let created_at = chrono::Utc::now().to_rfc3339();
    let asset = MediaAsset {
        id, project_id: project_id.clone(), conversation_id: conversation_id.clone(),
        message_id: message_id.clone(), file_name: safe_name, mime_type,
        size_bytes: bytes.len() as i64, created_at: created_at.clone(),
    };
    let result = connection.execute(
        "INSERT INTO media_assets (id, project_id, conversation_id, message_id, file_name, mime_type, size_bytes, storage_name, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![asset.id, asset.project_id, asset.conversation_id, asset.message_id, asset.file_name,
          asset.mime_type, asset.size_bytes, storage_name, created_at],
    );
    if let Err(error) = result {
        let _ = fs::remove_file(destination);
        return Err(error.to_string());
    }
    Ok(asset)
}

#[tauri::command]
pub fn list_media(state: State<'_, AppState>, conversation_id: String) -> Result<Vec<MediaAsset>, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut statement = connection.prepare(
        "SELECT id, project_id, conversation_id, message_id, file_name, mime_type, size_bytes, created_at
         FROM media_assets WHERE conversation_id = ?1 ORDER BY created_at ASC"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map([conversation_id], |row| Ok(MediaAsset {
        id: row.get(0)?, project_id: row.get(1)?, conversation_id: row.get(2)?, message_id: row.get(3)?,
        file_name: row.get(4)?, mime_type: row.get(5)?, size_bytes: row.get(6)?, created_at: row.get(7)?,
    })).map_err(|error| error.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn read_media(state: State<'_, AppState>, asset_id: String) -> Result<String, String> {
    let connection = state.database.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let storage_name: String = connection.query_row(
        "SELECT storage_name FROM media_assets WHERE id = ?1", [&asset_id], |row| row.get(0)
    ).map_err(|error| error.to_string())?;
    if storage_name.contains('/') || storage_name.contains('\\') || storage_name.contains("..") {
        return Err("Invalid media storage reference.".into());
    }
    let bytes = fs::read(state.media_dir.join(storage_name)).map_err(|error| error.to_string())?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_known_safe_media_types_are_accepted() {
        assert_eq!(extension_for("image/png"), Some("png"));
        assert_eq!(extension_for("audio/mpeg"), Some("mp3"));
        assert_eq!(extension_for("application/x-msdownload"), None);
        assert_eq!(extension_for("image/svg+xml"), None);
    }

    #[test]
    fn signatures_must_match_declared_mime_types() {
        assert!(valid_signature("image/png", &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]));
        assert!(!valid_signature("image/png", b"not a png"));
        assert!(valid_signature("audio/ogg", b"OggS\0"));
        assert!(!valid_signature("audio/ogg", b"plain text"));
    }

    #[test]
    fn media_size_limit_is_twenty_megabytes() {
        assert_eq!(MAX_MEDIA_BYTES, 20 * 1024 * 1024);
    }
}
