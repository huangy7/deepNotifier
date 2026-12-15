use serde::Deserialize;

#[derive(Deserialize)]
struct LanguageConfig {
    general: GeneralLanguageConfig,
}

#[derive(Deserialize)]
struct GeneralLanguageConfig {
    language: String,
}

fn is_chinese() -> bool {
    dirs::config_dir()
        .map(|dir| dir.join("com.deepnotifier.app").join("config.toml"))
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|content| toml::from_str::<LanguageConfig>(&content).ok())
        .is_some_and(|config| config.general.language == "zh")
}

fn remove_all_hooks() -> Vec<(String, String)> {
    let project_dir = std::env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
    let mut failures = Vec::new();

    for meta in super::cli_configs::all_cli_metas() {
        let result = super::injector::uninstall_hooks(&meta, &project_dir);
        if !result.success {
            if result.message != "Config file not found" {
                failures.push((meta.name.to_string(), result.message));
            }
            continue;
        }

        if meta.id == "deepseek" {
            if !super::dsh_plugin::is_dsh_running() {
                failures.push((
                    meta.name.to_string(),
                    "DeepSeek Harness is not running; the bridge package was not removed".into(),
                ));
                continue;
            }
            let home = dirs::home_dir().unwrap_or_default();
            let outcome = super::dsh_plugin::uninstall_bridge(&home, &|_| {});
            if !outcome.all_succeeded() {
                failures.push((meta.name.to_string(), outcome.summary("remove")));
            }
        }
    }

    failures
}

#[cfg(target_os = "windows")]
fn message_box(
    text: &str,
    warning: bool,
) -> windows::Win32::UI::WindowsAndMessaging::MESSAGEBOX_RESULT {
    use windows::core::PCWSTR;
    use windows::Win32::UI::WindowsAndMessaging::{
        MessageBoxW, MB_DEFBUTTON2, MB_ICONQUESTION, MB_ICONWARNING, MB_OK, MB_YESNO,
    };

    let text: Vec<u16> = text.encode_utf16().chain(Some(0)).collect();
    let title: Vec<u16> = "deepNotifier".encode_utf16().chain(Some(0)).collect();
    let style = if warning {
        MB_OK | MB_ICONWARNING
    } else {
        MB_YESNO | MB_ICONQUESTION | MB_DEFBUTTON2
    };
    unsafe { MessageBoxW(None, PCWSTR(text.as_ptr()), PCWSTR(title.as_ptr()), style) }
}

#[cfg(target_os = "windows")]
fn confirm_removal() -> bool {
    use windows::Win32::UI::WindowsAndMessaging::IDYES;

    let chinese = is_chinese();
    let text = if chinese {
        "是否同时移除 deepNotifier 安装的 Agent Hook？\n\n选择“是”：清理各 CLI 配置和插件中由 deepNotifier 注入的内容。\n选择“否”：保留这些 Hook；卸载后它们可能继续尝试连接 deepNotifier。\n\nCLI 自身和其他自定义 Hook 不会被删除。"
    } else {
        "Remove the Agent Hooks installed by deepNotifier?\n\nYes: remove deepNotifier-owned entries from your CLI configurations and plugins.\nNo: keep the Hooks, which may continue trying to contact deepNotifier after it is uninstalled.\n\nYour CLI applications and other custom Hooks will not be deleted."
    };
    message_box(text, false) == IDYES
}

#[cfg(not(target_os = "windows"))]
fn confirm_removal() -> bool {
    false
}

#[cfg(target_os = "windows")]
fn warn_failures(failures: &[(String, String)]) {
    let chinese = is_chinese();
    let names = failures
        .iter()
        .map(|(name, _)| name.as_str())
        .collect::<Vec<_>>()
        .join(", ");
    let text = if chinese {
        format!("以下 Agent Hook 未能完全移除：\n{names}\n\ndeepNotifier 将继续卸载。请在对应 CLI 中检查配置，并手动移除 deepNotifier 条目。")
    } else {
        format!("These Agent Hooks could not be fully removed:\n{names}\n\ndeepNotifier will continue uninstalling. Check the corresponding CLI configuration and remove the deepNotifier entries manually.")
    };
    message_box(&text, true);
}

#[cfg(not(target_os = "windows"))]
fn warn_failures(_failures: &[(String, String)]) {}

pub fn run_cli(prompt: bool) -> i32 {
    if prompt && !confirm_removal() {
        return 0;
    }

    let failures = remove_all_hooks();
    for (name, error) in &failures {
        eprintln!("Failed to remove {name} Hook: {error}");
    }
    if prompt {
        if !failures.is_empty() {
            warn_failures(&failures);
        }
        0
    } else {
        failures.len().min(255) as i32
    }
}
