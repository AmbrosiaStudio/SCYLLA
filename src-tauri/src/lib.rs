mod editing;
mod projects;
mod workspace;

use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub database: Mutex<rusqlite::Connection>,
}

#[tauri::command]
fn app_health() -> &'static str {
    "ok"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data)?;
            let database_path = app_data.join("scylla.sqlite3");
            let connection = rusqlite::Connection::open(database_path)?;
            projects::initialize(&connection)?;
            workspace::initialize(&connection)?;
            app.manage(AppState { database: Mutex::new(connection) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_health,
            projects::list_projects,
            projects::create_project,
            projects::list_messages,
            projects::add_message,
            workspace::list_conversations,
            workspace::create_conversation,
            workspace::list_characters,
            workspace::create_character,
            workspace::update_message,
            workspace::delete_message,
            editing::list_conversation_messages,
            editing::add_conversation_message
        ])
        .run(tauri::generate_context!())
        .expect("error while running SCYLLA");
}
