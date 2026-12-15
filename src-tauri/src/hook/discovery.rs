use crate::config::schema::{CliReminderState, HookStatus};
use crate::hook::cli_configs::{all_cli_metas, check_cli_installed};
use crate::hook::injector::HookInstallResult;
use crate::state::AppState;
use chrono::{DateTime, Duration, Utc};
use std::collections::HashMap;
use tauri::{AppHandle, Emitter, Manager, State};

const START_DELAY_SECS: u64 = 10;
const SCAN_INTERVAL_SECS: u64 = 3600;
const SNOOZE_DAYS: i64 = 7;
static SCAN_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub fn start(app: AppHandle, state: AppState) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(START_DELAY_SECS)).await;
        loop {
            if let Err(error) = scan(&app, &state, true).await {
                tracing::warn!("CLI discovery scan failed: {error}");
            }
            tokio::time::sleep(std::time::Duration::from_secs(SCAN_INTERVAL_SECS)).await;
        }
    });
}

pub async fn scan(app: &AppHandle, state: &AppState, notify: bool) -> Result<(), String> {
    let _guard = SCAN_LOCK.lock().await;
    let cwd = std::env::current_dir().unwrap_or_else(|_| state.config_dir.clone());
    let installed = tauri::async_runtime::spawn_blocking(move || {
        all_cli_metas()
            .iter()
            .map(|meta| (meta.id.to_string(), check_cli_installed(meta, &cwd)))
            .collect::<HashMap<_, _>>()
    })
    .await
    .map_err(|e| e.to_string())?;
    *state.cli_installed_cache.write().await = installed.clone();

    if !notify {
        return Ok(());
    }

    let now = Utc::now();
    let mut candidates = Vec::new();
    let mut changed = false;
    let (language, opacity) = {
        let mut config = state.config.write().await;
        for meta in all_cli_metas() {
            let is_installed = installed.get(meta.id).copied().unwrap_or(false);
            let hook_installed = config
                .hook
                .cli_tools
                .iter()
                .find(|tool| tool.id == meta.id)
                .map(|tool| matches!(tool.install_status, HookStatus::Installed))
                .unwrap_or(false);
            let reminder = config
                .hook
                .reminder_states
                .entry(meta.id.into())
                .or_default();
            if !is_installed {
                if reminder.notified || reminder.snoozed_until.is_some() {
                    reminder.notified = false;
                    reminder.snoozed_until = None;
                    changed = true;
                }
                continue;
            }
            if hook_installed || !should_remind(reminder, now) {
                continue;
            }
            reminder.notified = true;
            reminder.snoozed_until = None;
            changed = true;
            candidates.push((meta.id.to_string(), meta.name.to_string()));
        }
        if changed {
            crate::config::persistence::save(&state.config_dir, &config);
        }
        (config.general.language.clone(), config.marquee.opacity)
    };

    if !candidates.is_empty() {
        let chinese = language == "zh";
        let title = if chinese {
            "发现可接入的 Agent".to_string()
        } else {
            "Agent Hook available".to_string()
        };
        let names = candidates
            .iter()
            .map(|(_, name)| name.as_str())
            .collect::<Vec<_>>()
            .join(", ");
        let body = if chinese {
            format!("检测到 {names}。安装 Agent Hook 后可接收任务和审批提醒。")
        } else {
            format!("Detected {names}. Install the Agent Hook to receive task and approval alerts.")
        };
        crate::notifier::toast::enqueue_cli_hook(
            app,
            &title,
            &body,
            candidates.into_iter().map(|(id, _)| id).collect(),
            opacity,
            &language,
        );
    }
    Ok(())
}

fn should_remind(state: &CliReminderState, now: DateTime<Utc>) -> bool {
    if state.never_remind {
        return false;
    }
    if let Some(until) = state.snoozed_until {
        if until > now {
            return false;
        }
        return true;
    }
    !state.notified
}

pub fn open_settings(app: &AppHandle, cli_ids: Vec<String>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit("open-cli-hook-settings", cli_ids);
}

#[tauri::command]
pub async fn cli_hook_reminder_action(
    app: AppHandle,
    state: State<'_, AppState>,
    action: String,
    cli_ids: Vec<String>,
) -> Result<Vec<HookInstallResult>, String> {
    if cli_ids.is_empty() {
        return Err("No CLI selected".into());
    }

    match action.as_str() {
        "later" | "never" => {
            let mut config = state.config.write().await;
            for id in &cli_ids {
                let reminder = config.hook.reminder_states.entry(id.clone()).or_default();
                reminder.notified = true;
                if action == "never" {
                    reminder.never_remind = true;
                    reminder.snoozed_until = None;
                } else {
                    reminder.snoozed_until = Some(Utc::now() + Duration::days(SNOOZE_DAYS));
                }
            }
            crate::config::persistence::save(&state.config_dir, &config);
            Ok(Vec::new())
        }
        "install" => {
            let results = crate::commands::hook_cmds::install_hooks(
                app.clone(),
                state.clone(),
                Some(cli_ids.clone()),
            )
            .await?;
            if results.iter().all(|result| result.success) {
                open_settings(&app, cli_ids);
            }
            Ok(results)
        }
        _ => Err(format!("Unknown CLI reminder action: {action}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reminder_is_once_unless_snoozed() {
        let now = Utc::now();
        let mut state = CliReminderState::default();
        assert!(should_remind(&state, now));
        state.notified = true;
        assert!(!should_remind(&state, now));
        state.snoozed_until = Some(now + Duration::days(7));
        assert!(!should_remind(&state, now));
        assert!(should_remind(&state, now + Duration::days(8)));
    }

    #[test]
    fn never_remind_overrides_snooze_expiry() {
        let now = Utc::now();
        let state = CliReminderState {
            notified: true,
            never_remind: true,
            snoozed_until: Some(now - Duration::days(1)),
        };
        assert!(!should_remind(&state, now));
    }
}
