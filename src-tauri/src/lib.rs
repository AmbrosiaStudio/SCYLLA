mod editing;
mod history;
mod media;
mod projects;
mod profiles;
mod social;
mod workspace;

use std::{path::PathBuf, sync::Mutex};
use tauri::Manager;

pub struct AppState {
    pub database: Mutex<rusqlite::Connection>,
    pub media_dir: PathBuf,
}

#[tauri::command]
fn app_health() -> &'static str { "ok" }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data)?;
            let media_dir = app_data.join("media");
            std::fs::create_dir_all(&media_dir)?;
            let database_path = app_data.join("scylla.sqlite3");
            let connection = rusqlite::Connection::open(database_path)?;
            projects::initialize(&connection)?;
            profiles::initialize(&connection)?;
            workspace::initialize(&connection)?;
            social::initialize(&connection)?;
            history::initialize(&connection)?;
            media::initialize(&connection)?;
            app.manage(AppState { database: Mutex::new(connection), media_dir });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_health,
            projects::list_projects,
            projects::create_project,
            projects::update_project_metadata,
            projects::list_project_categories,
            profiles::get_x_profile,
            profiles::save_x_profile,
            projects::list_messages,
            projects::add_message,
            workspace::list_conversations,
            workspace::create_conversation,
            workspace::update_conversation_platform,
            workspace::update_conversation_title,
            workspace::delete_conversation,
            workspace::list_characters,
            workspace::create_character,
            social::get_workspace_document,
            social::save_workspace_document,
            social::update_character_profile,
            workspace::update_message,
            workspace::delete_message,
            editing::list_conversation_messages,
            editing::add_conversation_message,
            history::list_message_revisions,
            history::history_status,
            history::undo_message_action,
            history::redo_message_action,
            media::save_media,
            media::list_media,
            media::read_media
        ])
        .run(tauri::generate_context!())
        .expect("error while running SCYLLA");
}
