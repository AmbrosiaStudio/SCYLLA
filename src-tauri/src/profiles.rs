use rusqlite::{params,Connection,OptionalExtension};
use crate::AppState;
pub fn initialize(c:&Connection)->Result<(),rusqlite::Error>{c.execute_batch("CREATE TABLE IF NOT EXISTS x_profiles(project_id TEXT PRIMARY KEY NOT NULL REFERENCES projects(id) ON DELETE CASCADE,profile_json TEXT NOT NULL,updated_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS idx_x_profiles_updated ON x_profiles(updated_at);")}
#[tauri::command]
pub fn get_x_profile(state:tauri::State<'_,AppState>,project_id:String)->Result<Option<String>,String>{let c=state.database.lock().map_err(|_|"Database lock poisoned".to_string())?;c.query_row("SELECT profile_json FROM x_profiles WHERE project_id=?1",[project_id],|r|r.get(0)).optional().map_err(|e|e.to_string())}
#[tauri::command]
pub fn save_x_profile(state:tauri::State<'_,AppState>,project_id:String,profile_json:String)->Result<(),String>{
 if profile_json.len()>10*1024*1024{return Err("Profile data exceeds 10 MB.".into());}
 let v:serde_json::Value=serde_json::from_str(&profile_json).map_err(|_|"Invalid profile JSON.".to_string())?;
 let o=v.as_object().ok_or_else(||"Profile must be an object.".to_string())?;
 let name=o.get("displayName").and_then(|v|v.as_str()).unwrap_or("");let handle=o.get("handle").and_then(|v|v.as_str()).unwrap_or("");
 if name.chars().count()>80||handle.chars().count()>32{return Err("Profile name or handle is too long.".into());}
 let c=state.database.lock().map_err(|_|"Database lock poisoned".to_string())?;
 let exists:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM projects WHERE id=?1)",[&project_id],|r|r.get(0)).map_err(|e|e.to_string())?;
 if !exists{return Err("Project does not exist.".into());}
 c.execute("INSERT INTO x_profiles(project_id,profile_json,updated_at) VALUES(?1,?2,?3) ON CONFLICT(project_id) DO UPDATE SET profile_json=excluded.profile_json,updated_at=excluded.updated_at",params![project_id,profile_json,chrono::Utc::now().to_rfc3339()]).map_err(|e|e.to_string())?;Ok(())
}
#[cfg(test)]mod tests{use super::*;#[test]fn profile_json_round_trip(){let c=Connection::open_in_memory().unwrap();c.execute_batch("CREATE TABLE projects(id TEXT PRIMARY KEY);").unwrap();initialize(&c).unwrap();c.execute("INSERT INTO projects(id) VALUES('p1')",[]).unwrap();let data=r#"{"displayName":"Mira"}"#;c.execute("INSERT INTO x_profiles(project_id,profile_json,updated_at) VALUES('p1',?1,'now')",[data]).unwrap();let saved:String=c.query_row("SELECT profile_json FROM x_profiles WHERE project_id='p1'",[],|r|r.get(0)).unwrap();assert_eq!(saved,data);}}
