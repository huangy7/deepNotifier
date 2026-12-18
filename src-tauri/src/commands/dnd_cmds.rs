use crate::config::persistence;
use crate::dnd::manager;
use crate::state::AppState;
use tauri::{Emitter, State};

#[tauri::command]
pub async fn toggle_dnd(app: tauri::AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let (manual_enabled, effective) = {
        let mut config = state.config.write().await;
        config.dnd.enabled = !config.dnd.enabled;
        persistence::save(&state.config_dir, &config);
        (config.dnd.enabled, manager::is_effective(&config.dnd))
    };

    tracing::info!("Manual DND toggled to {manual_enabled}; effective DND={effective}");
    let _ = app.emit("dnd-changed", effective);

    Ok(effective)
}

#[tauri::command]
pub async fn get_dnd_status(state: State<'_, AppState>) -> Result<bool, String> {
    let config = state.config.read().await;
    Ok(manager::is_effective(&config.dnd))
}
