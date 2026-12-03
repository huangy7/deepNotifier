use std::path::PathBuf;
use std::process::Command;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ConfigFormat {
    Json,
    Toml,
    Yaml,
}

#[derive(Debug, Clone)]
pub struct CliMeta {
    pub id: &'static str,
    pub name: &'static str,
    pub _vendor: &'static str,
    pub stop_event: Option<&'static str>,
    pub notification_event: Option<&'static str>,
    /// Prompt event used only to cache the latest user instruction.
    pub prompt_event: Option<&'static str>,
    /// SessionStart event used by CLIs that expose a title only at startup.
    pub title_event: Option<&'static str>,
    /// Kiro exposes USER_PROMPT in the environment instead of the JSON event.
    pub prompt_from_env: bool,
    pub pretool_event: Option<&'static str>,
    pub posttool_event: Option<&'static str>,
    pub config_paths: &'static [&'static str],
    pub config_format: ConfigFormat,
    pub plugin_create_dirs: &'static [&'static str],
    pub approval_timeout_supported: bool,
    pub binary_names: &'static [&'static str],
    pub sentinel_paths: &'static [&'static str],
}

pub fn all_cli_metas() -> Vec<CliMeta> {
    vec![
        CliMeta {
            id: "claude",
            name: "Claude Code",
            _vendor: "Anthropic",
            stop_event: Some("Stop"),
            notification_event: Some("Notification"),
            prompt_event: Some("UserPromptSubmit"),
            title_event: Some("SessionStart"),
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.claude/settings.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["claude", "claude.exe"],
            sentinel_paths: &["~/.claude/settings.json"],
        },
        CliMeta {
            id: "codex",
            name: "Codex",
            _vendor: "OpenAI",
            stop_event: Some("Stop"),
            notification_event: None,
            prompt_event: Some("UserPromptSubmit"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.codex/config.toml"],
            config_format: ConfigFormat::Toml,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["codex", "codex.exe"],
            sentinel_paths: &["~/.codex/"],
        },
        CliMeta {
            id: "opencode",
            name: "OpenCode",
            _vendor: "SST",
            stop_event: Some("session.idle"),
            notification_event: Some("tui.toast.show"),
            prompt_event: None, // handled natively by the OpenCode plugin
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("tool.execute.before"),
            posttool_event: Some("tool.execute.after"),
            config_paths: &["opencode.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[".opencode/plugins/deepnotifier"],
            approval_timeout_supported: true,
            binary_names: &["opencode", "opencode.exe"],
            sentinel_paths: &["~/.config/opencode/"],
        },
        CliMeta {
            id: "gemini",
            name: "Gemini CLI",
            _vendor: "Google",
            stop_event: Some("AfterAgent"),
            notification_event: Some("Notification"),
            prompt_event: Some("BeforeAgent"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("BeforeTool"),
            posttool_event: Some("AfterTool"),
            config_paths: &["~/.gemini/settings.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["gemini", "gemini.exe"],
            sentinel_paths: &["~/.gemini/settings.json"],
        },
        CliMeta {
            id: "antigravity",
            name: "Antigravity",
            _vendor: "Google",
            stop_event: Some("Stop"),
            notification_event: None,
            prompt_event: Some("PreInvocation"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.gemini/config/hooks.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["agy", "agy.exe", "antigravity", "antigravity.exe"],
            sentinel_paths: &[
                "~/.gemini/config/hooks.json",
                "~/.gemini/antigravity/",
                "~/.gemini/antigravity-cli/",
                "~/.gemini/antigravity-ide/",
            ],
        },
        CliMeta {
            id: "kiro",
            name: "Kiro",
            _vendor: "Amazon",
            stop_event: Some("stop"),
            notification_event: None,
            prompt_event: Some("userPromptSubmit"),
            title_event: None,
            prompt_from_env: true,
            pretool_event: Some("preToolUse"),
            posttool_event: Some("postToolUse"),
            config_paths: &["kiro.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["kiro", "kiro.exe"],
            sentinel_paths: &["~/.kiro/"],
        },
        CliMeta {
            id: "codebuddy",
            name: "CodeBuddy",
            _vendor: "Tencent",
            stop_event: Some("Stop"),
            notification_event: Some("Notification"),
            prompt_event: Some("UserPromptSubmit"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.codebuddy/settings.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["codebuddy", "codebuddy.exe", "cbc"],
            sentinel_paths: &["~/.codebuddy/"],
        },
        CliMeta {
            id: "workbuddy",
            name: "WorkBuddy",
            _vendor: "Tencent",
            stop_event: Some("Stop"),
            notification_event: Some("Notification"),
            prompt_event: Some("UserPromptSubmit"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &[
                "~/.workbuddy-ai/settings.json",
                "~/.workbuddy/settings.json",
            ],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &[],
            sentinel_paths: &[
                "~/.workbuddy-ai/settings.json",
                "~/.workbuddy/settings.json",
            ],
        },
        CliMeta {
            id: "qoder",
            name: "Qoder",
            _vendor: "QoderAI",
            stop_event: Some("Stop"),
            notification_event: Some("Notification"),
            prompt_event: Some("UserPromptSubmit"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.qoder/settings.json"],
            config_format: ConfigFormat::Json,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["qoder", "qoder.exe"],
            sentinel_paths: &["~/.qoder/"],
        },
        CliMeta {
            id: "kimi",
            name: "Kimi Code",
            _vendor: "Moonshot AI",
            // Kimi Code hooks are [[hooks]] array tables in config.toml.
            // TurnStarted reliably carries prompt text; some Kimi versions send
            // an empty prompt for interactive UserPromptSubmit events.
            stop_event: Some("Stop"),
            notification_event: Some("Notification"),
            prompt_event: Some("TurnStarted"),
            title_event: Some("SessionStart"),
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.kimi-code/config.toml", "~/.kimi/config.toml"],
            config_format: ConfigFormat::Toml,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            binary_names: &["kimi", "kimi.exe", "kimi-cli"],
            sentinel_paths: &["~/.kimi/", "~/.kimi-code/"],
        },
        CliMeta {
            id: "deepseek",
            name: "DeepSeek",
            _vendor: "DeepSeek",
            // DeepSeek Harness (dsh) reads no static hook config; hooks run
            // through the bundled @deepseek-ai/dsh-hooks-claude-code bridge
            // plugin, mounted in ~/.dsh/cordis.patch.yml with a configPath
            // pointing at a Claude Code format hooks.json. The bridge has no
            // Notification event, so only Stop/PreToolUse/PostToolUse are wired.
            stop_event: Some("Stop"),
            notification_event: None,
            prompt_event: Some("UserPromptSubmit"),
            title_event: None,
            prompt_from_env: false,
            pretool_event: Some("PreToolUse"),
            posttool_event: Some("PostToolUse"),
            config_paths: &["~/.dsh/cordis.patch.yml"],
            config_format: ConfigFormat::Yaml,
            plugin_create_dirs: &[],
            approval_timeout_supported: true,
            // Note: Debian/Ubuntu ship an unrelated `dsh` (dancer's shell),
            // so the binary probe can false-positive there; the ~/.dsh/
            // sentinel is the reliable signal.
            binary_names: &["dsh", "dsh.exe", "dsh-tui", "dsh-tui.exe"],
            sentinel_paths: &["~/.dsh/"],
        },
    ]
}

/// Check if a CLI tool appears to be installed.
/// Checks both the binary on PATH and sentinel config paths.
pub fn check_cli_installed(meta: &CliMeta, project_dir: &std::path::Path) -> bool {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));

    #[cfg(desktop)]
    if meta.id == "workbuddy"
        && (crate::hook::workbuddy::settings_path(&home).exists()
            || crate::hook::workbuddy::desktop_installed(&home))
    {
        return true;
    }

    #[cfg(desktop)]
    if meta.id == "antigravity" && crate::hook::antigravity::desktop_installed(&home) {
        return true;
    }

    // Check binaries on PATH
    for bin in meta.binary_names {
        let mut cmd = if cfg!(windows) {
            Command::new("where")
        } else {
            Command::new("which")
        };
        cmd.arg(bin);
        // `where`/`which` are console-subsystem executables: without
        // CREATE_NO_WINDOW every probe flashes a black console window when
        // the app runs as a GUI-subsystem process.
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
        if let Ok(out) = cmd.output() {
            if out.status.success() {
                return true;
            }
        }
    }

    // Check sentinel config paths
    for path in meta.sentinel_paths {
        let resolved = if let Some(rest) = path.strip_prefix("~/") {
            home.join(rest)
        } else if path.starts_with('~') {
            home.join(&path[1..])
        } else {
            project_dir.join(path)
        };
        if resolved.exists() {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gemini_and_antigravity_detection_do_not_share_sentinels() {
        let metas = all_cli_metas();
        let gemini = metas.iter().find(|meta| meta.id == "gemini").unwrap();
        let antigravity = metas.iter().find(|meta| meta.id == "antigravity").unwrap();
        assert_eq!(gemini.sentinel_paths, &["~/.gemini/settings.json"]);
        assert!(antigravity
            .sentinel_paths
            .iter()
            .all(|path| path.starts_with("~/.gemini/config/")
                || path.starts_with("~/.gemini/antigravity")));
        for path in gemini.sentinel_paths {
            assert!(!antigravity.sentinel_paths.contains(path));
        }
    }
}
