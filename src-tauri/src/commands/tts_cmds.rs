use crate::notifier::tts::KokoroPackageStatus;
use crate::state::AppState;
use tauri::{AppHandle, State};

#[tauri::command]
pub async fn preview_tts(state: State<'_, AppState>, text: String) -> Result<(), String> {
    let config = state.config.read().await.notification.clone();
    let config_dir = state.config_dir.clone();
    tauri::async_runtime::spawn_blocking(move || {
        crate::notifier::tts::speak_blocking(
            &text,
            config.tts_engine,
            &config_dir,
            config.sound_volume,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_kokoro_package_status(
    state: State<'_, AppState>,
) -> Result<KokoroPackageStatus, String> {
    #[cfg(any(windows, target_os = "android"))]
    {
        return Ok(crate::notifier::tts::kokoro::status(&state.config_dir));
    }

    #[cfg(not(any(windows, target_os = "android")))]
    {
        let _ = state;
        Ok(KokoroPackageStatus {
            installed: false,
            downloading: false,
            installing: false,
            downloaded_bytes: 0,
            total_bytes: 0,
            error: None,
        })
    }
}

#[tauri::command]
pub async fn download_kokoro_package(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<KokoroPackageStatus, String> {
    #[cfg(any(windows, target_os = "android"))]
    {
        return crate::notifier::tts::kokoro::download(&app, &state.config_dir).await;
    }

    #[cfg(not(any(windows, target_os = "android")))]
    {
        let _ = (app, state);
        Err("Kokoro offline package is currently supported on Windows and Android only".into())
    }
}
