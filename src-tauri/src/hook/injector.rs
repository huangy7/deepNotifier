use std::fs;
use std::path::{Path, PathBuf};

use crate::config::schema::CliToolConfig;
use crate::hook::cli_configs::{CliMeta, ConfigFormat};
use crate::hook::command_gen::{
    generate_antigravity_command, generate_webhook_command, GeneratedCommand,
};
use crate::hook::dsh_plugin::{dsh_home, DSH_BRIDGE_PLUGIN};

const INJECT_MARKER: &str = "deepNotifier";

/// Ownership marker for the deepNotifier entry in `cordis.patch.yml`: the
/// bridge's configPath points at a file under `~/.deepnotifier/`, which only
/// our installer writes.
const DSH_OWNERSHIP_MARKER: &str = "deepnotifier";

/// Claude Code format hooks.json that the dsh bridge plugin is pointed at.
/// Owned outright by deepNotifier, so installs rewrite it wholesale.
fn deepseek_hooks_json_path(home_dir: &Path) -> PathBuf {
    home_dir
        .join(".deepnotifier")
        .join("hooks")
        .join("deepseek.json")
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct HookInstallResult {
    pub cli_id: String,
    pub success: bool,
    pub message: String,
    pub config_path: String,
    pub events_injected: Vec<String>,
}

/// Resolve config path placeholders (~ and relative paths)
fn resolve_config_path(template: &str, project_dir: &Path, home_dir: &Path) -> PathBuf {
    if let Some(rest) = template.strip_prefix("~/") {
        home_dir.join(rest)
    } else if template.starts_with('~') {
        home_dir.join(&template[1..])
    } else {
        project_dir.join(template)
    }
}

/// Check current OS is Windows
fn is_windows() -> bool {
    std::env::consts::OS == "windows"
}

fn generate_command(
    meta: &CliMeta,
    port: u16,
    event_type: &str,
    approval_timeout_secs: u32,
) -> GeneratedCommand {
    if meta.id == "antigravity" {
        generate_antigravity_command(port, event_type, approval_timeout_secs)
    } else {
        generate_webhook_command(port, meta.id, meta.name, event_type, approval_timeout_secs)
    }
}

/// Pick the right command for current platform
fn pick_command(cmd: &GeneratedCommand) -> &str {
    if is_windows() {
        &cmd.windows
    } else {
        &cmd.unix
    }
}

pub fn install_hooks(
    meta: &CliMeta,
    _tool: &CliToolConfig,
    port: u16,
    project_dir: &Path,
    approval_timeout_enabled: bool,
    approval_timeout_secs: u32,
) -> HookInstallResult {
    let home_dir = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    let mut events_injected: Vec<String> = Vec::new();

    // Find the first existing config path, or the first path (to create)
    let mut chosen_template: Option<&str> = None;
    let mut chosen_path: Option<PathBuf> = None;

    if meta.id == "deepseek" {
        // dsh's config root follows $DSH_HOME rather than plain ~
        chosen_template = Some(meta.config_paths[0]);
        chosen_path = Some(dsh_home(&home_dir).join("cordis.patch.yml"));
    } else if meta.id == "workbuddy" {
        chosen_template = Some(meta.config_paths[0]);
        chosen_path = Some(crate::hook::workbuddy::settings_path(&home_dir));
    } else {
        for template in meta.config_paths {
            let resolved = resolve_config_path(template, project_dir, &home_dir);
            if resolved.exists() {
                chosen_template = Some(template);
                chosen_path = Some(resolved);
                break;
            }
            if chosen_path.is_none() {
                chosen_template = Some(template);
                chosen_path = Some(resolved);
            }
        }
    }

    let (template, config_path) = match (chosen_template, chosen_path) {
        (Some(t), Some(p)) => (t, p),
        _ => {
            return HookInstallResult {
                cli_id: meta.id.to_string(),
                success: false,
                message: "No config path defined".into(),
                config_path: String::new(),
                events_injected: vec![],
            }
        }
    };

    // Create parent directories
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent).ok();
    }

    // Create plugin directories if needed
    for plugin_dir in meta.plugin_create_dirs {
        let resolved = resolve_config_path(plugin_dir, project_dir, &home_dir);
        fs::create_dir_all(&resolved).ok();
    }

    // Backup existing config
    if config_path.exists() {
        let bak_path = config_path.with_extension(
            config_path
                .extension()
                .map(|e| format!("{}.bak", e.to_string_lossy()))
                .unwrap_or_else(|| "bak".into()),
        );
        fs::copy(&config_path, &bak_path).ok();
    }

    // Generate commands for each event type
    let mut stop_cmd: Option<String> = None;
    let mut notif_cmd: Option<String> = None;
    let mut context_cmd: Option<String> = None;
    let mut title_cmd: Option<String> = None;
    let mut pretool_cmd: Option<String> = None;
    let mut posttool_cmd: Option<String> = None;

    if let Some(prompt_event) = meta.prompt_event {
        let kind = if meta.prompt_from_env {
            "prompt_from_env"
        } else {
            "session_context"
        };
        let cmd = generate_command(meta, port, kind, approval_timeout_secs);
        context_cmd = Some(pick_command(&cmd).to_string());
        events_injected.push(prompt_event.to_string());
    }

    if let Some(title_event) = meta.title_event {
        let cmd = generate_command(meta, port, "session_context", approval_timeout_secs);
        title_cmd = Some(pick_command(&cmd).to_string());
        events_injected.push(title_event.to_string());
    }

    if let Some(stop_event) = meta.stop_event {
        let cmd = generate_command(meta, port, "stop", approval_timeout_secs);
        stop_cmd = Some(pick_command(&cmd).to_string());
        events_injected.push(stop_event.to_string());
    }

    if let Some(notif_event) = meta.notification_event {
        let cmd = generate_command(meta, port, "notification", approval_timeout_secs);
        notif_cmd = Some(pick_command(&cmd).to_string());
        events_injected.push(notif_event.to_string());
    }

    if meta.approval_timeout_supported && approval_timeout_enabled {
        if let Some(pretool_event) = meta.pretool_event {
            let cmd = generate_command(meta, port, "pretooluse", approval_timeout_secs);
            pretool_cmd = Some(pick_command(&cmd).to_string());
            events_injected.push(pretool_event.to_string());
        }
        if let Some(posttool_event) = meta.posttool_event {
            let cmd = generate_command(meta, port, "posttooluse", approval_timeout_secs);
            posttool_cmd = Some(pick_command(&cmd).to_string());
            events_injected.push(posttool_event.to_string());
        }
    }

    // Perform the injection based on config format and CLI type
    let result = match meta.config_format {
        ConfigFormat::Json => inject_json(
            meta.id,
            &config_path,
            port,
            stop_cmd.as_deref(),
            notif_cmd.as_deref(),
            context_cmd.as_deref(),
            title_cmd.as_deref(),
            pretool_cmd.as_deref(),
            posttool_cmd.as_deref(),
            meta,
        ),
        ConfigFormat::Toml => inject_toml(
            meta.id,
            &config_path,
            stop_cmd.as_deref(),
            notif_cmd.as_deref(),
            context_cmd.as_deref(),
            title_cmd.as_deref(),
            pretool_cmd.as_deref(),
            posttool_cmd.as_deref(),
            meta,
        ),
        ConfigFormat::Yaml => inject_yaml_dsh(
            &config_path,
            stop_cmd.as_deref(),
            context_cmd.as_deref(),
            pretool_cmd.as_deref(),
            posttool_cmd.as_deref(),
            meta,
            &home_dir,
        ),
    };

    match result {
        Ok(()) => HookInstallResult {
            cli_id: meta.id.to_string(),
            success: true,
            message: format!(
                "Injected {} events into {}",
                events_injected.len(),
                template
            ),
            config_path: config_path.to_string_lossy().to_string(),
            events_injected,
        },
        Err(e) => HookInstallResult {
            cli_id: meta.id.to_string(),
            success: false,
            message: e,
            config_path: config_path.to_string_lossy().to_string(),
            events_injected,
        },
    }
}

pub fn uninstall_hooks(meta: &CliMeta, project_dir: &Path) -> HookInstallResult {
    let home_dir = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));

    if meta.id == "workbuddy" {
        return uninstall_workbuddy_hooks(meta, &home_dir);
    }

    // Find the config file
    let mut config_path: Option<PathBuf> = None;
    let mut _template_used: Option<&str> = None;

    if meta.id == "deepseek" {
        // dsh's config root follows $DSH_HOME rather than plain ~
        let p = dsh_home(&home_dir).join("cordis.patch.yml");
        if p.exists() {
            config_path = Some(p);
            _template_used = Some(meta.config_paths[0]);
        }
    } else {
        for template in meta.config_paths {
            let resolved = resolve_config_path(template, project_dir, &home_dir);
            if resolved.exists() {
                config_path = Some(resolved);
                _template_used = Some(template);
                break;
            }
        }
    }

    let config_path = match config_path {
        Some(p) => p,
        None => {
            return HookInstallResult {
                cli_id: meta.id.to_string(),
                success: false,
                message: "Config file not found".into(),
                config_path: String::new(),
                events_injected: vec![],
            }
        }
    };

    // Restore from backup if available
    let bak_path = config_path.with_extension(
        config_path
            .extension()
            .map(|e| format!("{}.bak", e.to_string_lossy()))
            .unwrap_or_else(|| "bak".into()),
    );

    if bak_path.exists() && meta.id != "antigravity" {
        if fs::copy(&bak_path, &config_path).is_ok() {
            let _ = fs::remove_file(&bak_path);
            return HookInstallResult {
                cli_id: meta.id.to_string(),
                success: true,
                message: "Restored from backup".into(),
                config_path: config_path.to_string_lossy().to_string(),
                events_injected: vec![],
            };
        }
    }

    // If no backup, try to remove injected entries from the file
    let result = match meta.config_format {
        ConfigFormat::Json => remove_json_hooks(meta.id, &config_path, meta),
        ConfigFormat::Toml => remove_toml_hooks(meta.id, &config_path),
        ConfigFormat::Yaml => remove_yaml_dsh(&config_path, &home_dir),
    };

    match result {
        Ok(removed) => HookInstallResult {
            cli_id: meta.id.to_string(),
            success: true,
            message: format!("Removed {} hook entries", removed),
            config_path: config_path.to_string_lossy().to_string(),
            events_injected: vec![],
        },
        Err(e) => HookInstallResult {
            cli_id: meta.id.to_string(),
            success: false,
            message: e,
            config_path: config_path.to_string_lossy().to_string(),
            events_injected: vec![],
        },
    }
}

fn uninstall_workbuddy_hooks(meta: &CliMeta, home_dir: &Path) -> HookInstallResult {
    let paths: Vec<PathBuf> = crate::hook::workbuddy::settings_candidates(home_dir)
        .into_iter()
        .filter(|path| path.exists())
        .collect();
    let Some(primary_path) = paths.first() else {
        return HookInstallResult {
            cli_id: "workbuddy".into(),
            success: false,
            message: "Config file not found".into(),
            config_path: String::new(),
            events_injected: vec![],
        };
    };

    let mut removed = 0;
    let mut errors = Vec::new();
    for path in &paths {
        match remove_json_hooks(meta.id, path, meta) {
            Ok(count) => removed += count,
            Err(error) => errors.push(format!("{}: {}", path.display(), error)),
        }
    }

    HookInstallResult {
        cli_id: "workbuddy".into(),
        success: errors.is_empty(),
        message: if errors.is_empty() {
            format!("Removed {} hook entries", removed)
        } else {
            errors.join("; ")
        },
        config_path: primary_path.to_string_lossy().to_string(),
        events_injected: vec![],
    }
}

// ---- JSON injection ----

fn is_owned_command(command: &str) -> bool {
    let command = command.to_ascii_lowercase();
    command.contains("/hook/cli")
        || command.contains("x-deepnotifier-")
        || command.contains("#deepnotifier")
        || command.contains(".deepnotifier/approval")
        || command.contains(".deepnotifier\\approval")
}

fn is_owned_json_entry(value: &serde_json::Value) -> bool {
    if value.get(INJECT_MARKER).is_some() {
        return true;
    }
    if value.as_str().is_some_and(is_owned_command) {
        return true;
    }
    if value
        .get("command")
        .and_then(|v| v.as_str())
        .is_some_and(is_owned_command)
    {
        return true;
    }
    value
        .get("hooks")
        .and_then(|v| v.as_array())
        .is_some_and(|hooks| hooks.iter().any(is_owned_json_entry))
}

fn remove_owned_json_hooks(root: &mut serde_json::Value) -> usize {
    let Some(hooks) = root.get_mut("hooks").and_then(|v| v.as_object_mut()) else {
        return 0;
    };
    let mut removed = 0;
    for value in hooks.values_mut() {
        if let Some(entries) = value.as_array_mut() {
            let before = entries.len();
            entries.retain(|entry| !is_owned_json_entry(entry));
            removed += before - entries.len();
        }
    }
    removed
}

fn inject_json(
    cli_id: &str,
    config_path: &Path,
    port: u16,
    stop_cmd: Option<&str>,
    notif_cmd: Option<&str>,
    context_cmd: Option<&str>,
    title_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    let content = if config_path.exists() {
        fs::read_to_string(config_path).map_err(|e| format!("Failed to read config: {}", e))?
    } else {
        String::from("{}")
    };

    let mut root: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse JSON config: {}", e))?;
    if meta.id == "workbuddy"
        && root
            .get("disableAllHooks")
            .and_then(serde_json::Value::as_bool)
            == Some(true)
    {
        return Err(
            "WorkBuddy hooks are disabled by disableAllHooks. Enable Hooks in WorkBuddy settings and try again."
                .into(),
        );
    }
    remove_owned_json_hooks(&mut root);

    // OpenCode uses a native plugin instead of command-hook configuration.
    if !meta.plugin_create_dirs.is_empty() {
        return inject_json_plugin(
            config_path,
            port,
            stop_cmd,
            notif_cmd,
            pretool_cmd,
            posttool_cmd,
            meta,
        );
    }

    // For Qoder: hooks are in "hooks" key, use Claude Code format
    // For Gemini CLI: hooks are in "hooks" key but use "command" format
    // For Kiro: hooks are at top level, use Claude Code format
    match cli_id {
        "antigravity" => inject_json_antigravity(
            &mut root,
            stop_cmd,
            context_cmd,
            pretool_cmd,
            posttool_cmd,
            meta,
        )?,
        "gemini" => inject_json_gemini(
            &mut root,
            stop_cmd,
            notif_cmd,
            context_cmd,
            pretool_cmd,
            posttool_cmd,
            meta,
        )?,
        _ => inject_json_standard(
            &mut root,
            stop_cmd,
            notif_cmd,
            context_cmd,
            title_cmd,
            pretool_cmd,
            posttool_cmd,
            meta,
        )?,
    }

    let new_content = serde_json::to_string_pretty(&root)
        .map_err(|e| format!("Failed to serialize JSON: {}", e))?;
    fs::write(config_path, new_content).map_err(|e| format!("Failed to write config: {}", e))?;

    Ok(())
}

fn inject_json_antigravity(
    root: &mut serde_json::Value,
    stop_cmd: Option<&str>,
    context_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    let mut definition = serde_json::Map::new();
    definition.insert("enabled".into(), serde_json::Value::Bool(true));
    for (event, command, tool_event) in [
        (meta.prompt_event, context_cmd, false),
        (meta.stop_event, stop_cmd, false),
        (meta.pretool_event, pretool_cmd, true),
        (meta.posttool_event, posttool_cmd, true),
    ] {
        let (Some(event), Some(command)) = (event, command) else {
            continue;
        };
        let command = serde_json::json!({
            "type": "command",
            "command": command,
        });
        let handler = if tool_event {
            serde_json::json!({ "matcher": "", "hooks": [command] })
        } else {
            command
        };
        definition.insert(event.into(), serde_json::Value::Array(vec![handler]));
    }
    root.as_object_mut()
        .ok_or("Config root is not an object")?
        .insert("deepnotifier".into(), serde_json::Value::Object(definition));
    Ok(())
}

fn remove_antigravity_hooks(root: &mut serde_json::Value) -> usize {
    let Some(root) = root.as_object_mut() else {
        return 0;
    };
    let Some(definition) = root.remove("deepnotifier") else {
        return 0;
    };
    definition
        .as_object()
        .map(|definition| {
            [
                "SessionStart",
                "PreInvocation",
                "PostInvocation",
                "PreToolUse",
                "PostToolUse",
                "Stop",
            ]
            .iter()
            .filter(|event| definition.contains_key(**event))
            .count()
        })
        .unwrap_or(1)
}

/// Standard format (Claude Code, Qoder, Kiro):
/// hooks: { EventName: [ { matcher: "", hooks: [ { type: "command", command: "..." } ] } ] }
fn inject_json_standard(
    root: &mut serde_json::Value,
    stop_cmd: Option<&str>,
    notif_cmd: Option<&str>,
    context_cmd: Option<&str>,
    title_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    let hooks = root
        .as_object_mut()
        .ok_or("Config root is not an object")?
        .entry("hooks")
        .or_insert_with(|| serde_json::Value::Object(serde_json::Map::new()));

    let hooks_obj = hooks.as_object_mut().ok_or("hooks is not an object")?;

    inject_standard_event(hooks_obj, meta.prompt_event, context_cmd);
    inject_standard_event(hooks_obj, meta.title_event, title_cmd);
    inject_standard_event(hooks_obj, meta.stop_event, stop_cmd);
    inject_standard_event(hooks_obj, meta.notification_event, notif_cmd);
    inject_standard_event(hooks_obj, meta.pretool_event, pretool_cmd);
    inject_standard_event(hooks_obj, meta.posttool_event, posttool_cmd);

    Ok(())
}

fn inject_standard_event(
    hooks_obj: &mut serde_json::Map<String, serde_json::Value>,
    event_name: Option<&str>,
    command: Option<&str>,
) {
    let event_name = match event_name {
        Some(e) => e,
        None => return,
    };
    let command = match command {
        Some(c) => c,
        None => return,
    };

    // Create the hook entry
    let entry = serde_json::json!({
        "matcher": "",
        "hooks": [{
            "type": "command",
            "command": command,
            INJECT_MARKER: true
        }],
        INJECT_MARKER: true
    });

    let arr = hooks_obj
        .entry(event_name)
        .or_insert_with(|| serde_json::Value::Array(Vec::new()));

    if let Some(arr) = arr.as_array_mut() {
        // Remove existing deepNotifier entries for this event
        arr.retain(|v| !is_owned_json_entry(v));
        arr.push(entry);
    }
}

/// Gemini CLI format: hooks: { EventName: [ { command: "..." } ] }
fn inject_json_gemini(
    root: &mut serde_json::Value,
    stop_cmd: Option<&str>,
    notif_cmd: Option<&str>,
    context_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    let hooks = root
        .as_object_mut()
        .ok_or("Config root is not an object")?
        .entry("hooks")
        .or_insert_with(|| serde_json::Value::Object(serde_json::Map::new()));

    let hooks_obj = hooks.as_object_mut().ok_or("hooks is not an object")?;

    inject_gemini_event(hooks_obj, meta.prompt_event, context_cmd);
    inject_gemini_event(hooks_obj, meta.stop_event, stop_cmd);
    inject_gemini_event(hooks_obj, meta.notification_event, notif_cmd);
    inject_gemini_event(hooks_obj, meta.pretool_event, pretool_cmd);
    inject_gemini_event(hooks_obj, meta.posttool_event, posttool_cmd);

    Ok(())
}

fn inject_gemini_event(
    hooks_obj: &mut serde_json::Map<String, serde_json::Value>,
    event_name: Option<&str>,
    command: Option<&str>,
) {
    // Gemini uses the same matcher group + hooks array shape as Claude.
    inject_standard_event(hooks_obj, event_name, command);
}

/// Write OpenCode's native dual-version plugin and its legacy manifest.
fn inject_json_plugin(
    _config_path: &Path,
    port: u16,
    stop_cmd: Option<&str>,
    notif_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    use std::fs;

    let mut hooks_obj = serde_json::Map::new();
    inject_standard_event(&mut hooks_obj, meta.stop_event, stop_cmd);
    inject_standard_event(&mut hooks_obj, meta.notification_event, notif_cmd);
    inject_standard_event(&mut hooks_obj, meta.pretool_event, pretool_cmd);
    inject_standard_event(&mut hooks_obj, meta.posttool_event, posttool_cmd);

    let plugin = serde_json::json!({
        "name": INJECT_MARKER,
        "description": format!("deepNotifier hook integration for {}", meta.name),
        "version": "1.0.0",
        "hooks": hooks_obj
    });

    let home = dirs::home_dir().unwrap_or_default();
    let project_dir = _config_path.parent().unwrap_or(Path::new("."));
    for dir in meta.plugin_create_dirs {
        let resolved = if let Some(rest) = dir.strip_prefix("~/") {
            home.join(rest)
        } else {
            project_dir.join(dir)
        };
        fs::create_dir_all(&resolved).ok();
        let plugin_file = resolved.join("plugin.json");
        let content = serde_json::to_string_pretty(&plugin)
            .map_err(|e| format!("Failed to serialize plugin JSON: {}", e))?;
        fs::write(&plugin_file, content).map_err(|e| format!("Failed to write plugin: {}", e))?;
        let source = include_str!("../../resources/deepnotifier-opencode-plugin.js")
            .replace("__DEEPNOTIFIER_PORT__", &port.to_string())
            .replace(
                "__DEEPNOTIFIER_APPROVAL_ENABLED__",
                if pretool_cmd.is_some() {
                    "true"
                } else {
                    "false"
                },
            );
        fs::write(resolved.join("index.js"), source)
            .map_err(|e| format!("Failed to write OpenCode plugin: {}", e))?;
    }

    Ok(())
}

// ---- TOML injection (Codex / Kimi) ----

fn is_owned_toml_entry(value: &toml::Value) -> bool {
    if value.as_str().is_some_and(is_owned_command) {
        return true;
    }
    if value
        .get("command")
        .and_then(|v| v.as_str())
        .is_some_and(is_owned_command)
    {
        return true;
    }
    value
        .get("hooks")
        .and_then(|v| v.as_array())
        .is_some_and(|hooks| hooks.iter().any(is_owned_toml_entry))
}

fn remove_owned_toml_hooks(root: &mut toml::Value) -> usize {
    let Some(hooks) = root.get_mut("hooks") else {
        return 0;
    };
    let mut removed = 0;
    if let Some(table) = hooks.as_table_mut() {
        for (_, value) in table.iter_mut() {
            if let Some(entries) = value.as_array_mut() {
                let before = entries.len();
                entries.retain(|entry| !is_owned_toml_entry(entry));
                removed += before - entries.len();
            }
        }
        table.retain(|_, value| !value.as_array().is_some_and(|entries| entries.is_empty()));
    }
    if let Some(entries) = hooks.as_array_mut() {
        let before = entries.len();
        entries.retain(|entry| !is_owned_toml_entry(entry));
        removed += before - entries.len();
    }
    removed
}

fn inject_toml(
    cli_id: &str,
    config_path: &Path,
    stop_cmd: Option<&str>,
    notif_cmd: Option<&str>,
    context_cmd: Option<&str>,
    title_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
) -> Result<(), String> {
    let content = if config_path.exists() {
        fs::read_to_string(config_path).map_err(|e| format!("Failed to read config: {}", e))?
    } else {
        String::new()
    };

    let mut root: toml::Value = if content.trim().is_empty() {
        toml::Value::Table(toml::Table::new())
    } else {
        toml::from_str(&content).map_err(|e| format!("Failed to parse TOML config: {}", e))?
    };
    remove_owned_toml_hooks(&mut root);

    match cli_id {
        // Kimi: `[[hooks]]` array of tables with event/command fields
        "kimi" => {
            let hooks_value = root
                .as_table_mut()
                .ok_or("TOML root is not a table")?
                .entry("hooks")
                .or_insert_with(|| toml::Value::Array(Vec::new()));
            let hooks = hooks_value.as_array_mut().ok_or("hooks is not an array")?;
            let events: [(&str, Option<&str>); 6] = [
                ("prompt", context_cmd),
                ("title", title_cmd),
                ("stop", stop_cmd),
                ("notification", notif_cmd),
                ("pretooluse", pretool_cmd),
                ("posttooluse", posttool_cmd),
            ];
            for (kind, cmd) in events {
                if let Some(cmd) = cmd {
                    let event = match kind {
                        "prompt" => meta.prompt_event.unwrap_or("UserPromptSubmit"),
                        "title" => meta.title_event.unwrap_or("SessionStart"),
                        "stop" => meta.stop_event.unwrap_or("Stop"),
                        "notification" => meta.notification_event.unwrap_or("Notification"),
                        "pretooluse" => meta.pretool_event.unwrap_or("PreToolUse"),
                        _ => meta.posttool_event.unwrap_or("PostToolUse"),
                    };
                    inject_toml_kimi_event(hooks, event, cmd);
                }
            }
        }
        // Codex: [[hooks.Stop]] groups containing [[hooks.Stop.hooks]] entries.
        _ => {
            let hooks = root
                .as_table_mut()
                .ok_or("TOML root is not a table")?
                .entry("hooks")
                .or_insert_with(|| toml::Value::Table(toml::Table::new()))
                .as_table_mut()
                .ok_or("hooks is not a table")?;
            let events = [
                (meta.prompt_event, context_cmd),
                (meta.title_event, title_cmd),
                (meta.stop_event, stop_cmd),
                (meta.notification_event, notif_cmd),
                (meta.pretool_event, pretool_cmd),
                (meta.posttool_event, posttool_cmd),
            ];
            for (event, cmd) in events {
                if let (Some(event), Some(cmd)) = (event, cmd) {
                    inject_toml_codex_event(hooks, event, cmd);
                }
            }
        }
    }

    let new_content =
        toml::to_string_pretty(&root).map_err(|e| format!("Failed to serialize TOML: {}", e))?;
    fs::write(config_path, new_content).map_err(|e| format!("Failed to write config: {}", e))?;

    Ok(())
}

/// Insert or replace the deepNotifier hook for one event in Kimi's
/// `[[hooks]]` array-of-tables config without touching user-written hooks.
fn inject_toml_kimi_event(hooks: &mut Vec<toml::Value>, event: &str, command: &str) {
    hooks.retain(|v| {
        let same_event = v
            .get("event")
            .and_then(|e| e.as_str())
            .is_some_and(|e| e == event);
        !(is_owned_toml_entry(v) && same_event)
    });
    let mut entry = toml::Table::new();
    entry.insert("event".into(), toml::Value::String(event.into()));
    entry.insert("command".into(), toml::Value::String(command.into()));
    hooks.push(toml::Value::Table(entry));
}

fn inject_toml_codex_event(hooks: &mut toml::Table, event: &str, command: &str) {
    let groups = hooks
        .entry(event)
        .or_insert_with(|| toml::Value::Array(Vec::new()))
        .as_array_mut()
        .expect("Codex hook event must be an array");
    groups.retain(|group| !is_owned_toml_entry(group));
    let entry = toml::Value::Table(toml::Table::from_iter([
        ("type".into(), toml::Value::String("command".into())),
        ("command".into(), toml::Value::String(command.into())),
    ]));
    let group = toml::Value::Table(toml::Table::from_iter([(
        "hooks".into(),
        toml::Value::Array(vec![entry]),
    )]));
    groups.push(group);
}

// ---- Removal functions ----

fn remove_json_hooks(cli_id: &str, config_path: &Path, meta: &CliMeta) -> Result<usize, String> {
    let content =
        fs::read_to_string(config_path).map_err(|e| format!("Failed to read config: {}", e))?;
    let mut root: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse JSON config: {}", e))?;

    let mut removed = 0;

    // Also clean up plugin directories
    for plugin_dir in meta.plugin_create_dirs {
        let home = dirs::home_dir().unwrap_or_default();
        let project_dir = config_path.parent().unwrap_or(Path::new("."));
        let resolved = if let Some(rest) = plugin_dir.strip_prefix("~/") {
            home.join(rest)
        } else {
            project_dir.join(plugin_dir)
        };
        for name in ["plugin.json", "index.js"] {
            let plugin_file = resolved.join(name);
            if plugin_file.exists() {
                fs::remove_file(&plugin_file).ok();
                removed += 1;
            }
        }
    }

    if cli_id == "antigravity" {
        removed += remove_antigravity_hooks(&mut root);
    } else {
        removed += remove_owned_json_hooks(&mut root);
    }

    let new_content = serde_json::to_string_pretty(&root)
        .map_err(|e| format!("Failed to serialize JSON: {}", e))?;
    fs::write(config_path, new_content).map_err(|e| format!("Failed to write config: {}", e))?;

    Ok(removed)
}

fn remove_toml_hooks(_cli_id: &str, config_path: &Path) -> Result<usize, String> {
    let content =
        fs::read_to_string(config_path).map_err(|e| format!("Failed to read config: {}", e))?;
    let mut root: toml::Value =
        toml::from_str(&content).map_err(|e| format!("Failed to parse TOML: {}", e))?;

    let removed = remove_owned_toml_hooks(&mut root);

    let new_content =
        toml::to_string_pretty(&root).map_err(|e| format!("Failed to serialize TOML: {}", e))?;
    fs::write(config_path, new_content).map_err(|e| format!("Failed to write config: {}", e))?;

    Ok(removed)
}

// ---- YAML injection (DeepSeek Harness) ----

/// A cordis.patch.yml entry is ours when its bridge configPath points at the
/// deepNotifier-managed hooks.json. Matches both the current `insert` shape
/// and the legacy flat shape written by older versions (so uninstall still
/// cleans those up).
fn is_dsh_owned_entry(v: &serde_yaml::Value) -> bool {
    let is_owned_plugin = |p: &serde_yaml::Value| {
        p.get("config")
            .and_then(|c| c.get("configPath"))
            .and_then(|p| p.as_str())
            .is_some_and(|p| p.contains(DSH_OWNERSHIP_MARKER))
    };
    if is_owned_plugin(v) {
        return true;
    }
    v.get("insert")
        .and_then(|i| i.as_sequence())
        .is_some_and(|items| items.iter().any(is_owned_plugin))
    // Note: whole-entry removal is fine — our insert list only ever
    // contains the single bridge entry we wrote.
}

fn read_dsh_patch(config_path: &Path) -> Result<Vec<serde_yaml::Value>, String> {
    if !config_path.exists() {
        return Ok(Vec::new());
    }
    let content =
        fs::read_to_string(config_path).map_err(|e| format!("Failed to read config: {}", e))?;
    if content.trim().is_empty() {
        return Ok(Vec::new());
    }
    serde_yaml::from_str(&content).map_err(|e| {
        format!(
            "Failed to parse cordis.patch.yml (top level must be a list of plugin entries): {}",
            e
        )
    })
}

fn inject_yaml_dsh(
    config_path: &Path,
    stop_cmd: Option<&str>,
    context_cmd: Option<&str>,
    pretool_cmd: Option<&str>,
    posttool_cmd: Option<&str>,
    meta: &CliMeta,
    home_dir: &Path,
) -> Result<(), String> {
    // 1. Write the Claude Code format hooks.json we own outright.
    let hooks_json = deepseek_hooks_json_path(home_dir);
    let mut hooks_obj = serde_json::Map::new();
    inject_standard_event(&mut hooks_obj, meta.prompt_event, context_cmd);
    inject_standard_event(&mut hooks_obj, meta.stop_event, stop_cmd);
    inject_standard_event(&mut hooks_obj, meta.pretool_event, pretool_cmd);
    inject_standard_event(&mut hooks_obj, meta.posttool_event, posttool_cmd);
    let hooks_doc = serde_json::json!({ "hooks": hooks_obj });
    if let Some(parent) = hooks_json.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create hooks dir: {}", e))?;
    }
    let hooks_content = serde_json::to_string_pretty(&hooks_doc)
        .map_err(|e| format!("Failed to serialize hooks.json: {}", e))?;
    fs::write(&hooks_json, hooks_content)
        .map_err(|e| format!("Failed to write hooks.json: {}", e))?;

    // 2. Mount the bridge plugin in cordis.patch.yml, pointed at that file.
    //    dsh requires new plugins to be introduced via an `insert` list (a
    //    bare `- name:` row is a config patch and fails with "id is required
    //    for non-insert patches"). Forward slashes keep the path YAML/
    //    Windows safe.
    let mut entries = read_dsh_patch(config_path)?;
    entries.retain(|v| !is_dsh_owned_entry(v));

    let config_path_str = hooks_json.to_string_lossy().replace('\\', "/");
    let mut config = serde_yaml::Mapping::new();
    config.insert(
        serde_yaml::Value::String("configPath".into()),
        serde_yaml::Value::String(config_path_str),
    );
    let mut plugin = serde_yaml::Mapping::new();
    plugin.insert(
        serde_yaml::Value::String("id".into()),
        serde_yaml::Value::String("deepnotifier-hooks-bridge".into()),
    );
    plugin.insert(
        serde_yaml::Value::String("name".into()),
        serde_yaml::Value::String(DSH_BRIDGE_PLUGIN.into()),
    );
    plugin.insert(
        serde_yaml::Value::String("config".into()),
        serde_yaml::Value::Mapping(config),
    );
    let mut entry = serde_yaml::Mapping::new();
    entry.insert(
        serde_yaml::Value::String("insert".into()),
        serde_yaml::Value::Sequence(vec![serde_yaml::Value::Mapping(plugin)]),
    );
    entries.push(serde_yaml::Value::Mapping(entry));

    let out = serde_yaml::to_string(&entries)
        .map_err(|e| format!("Failed to serialize cordis.patch.yml: {}", e))?;
    fs::write(config_path, out).map_err(|e| format!("Failed to write cordis.patch.yml: {}", e))?;

    Ok(())
}

fn remove_yaml_dsh(config_path: &Path, home_dir: &Path) -> Result<usize, String> {
    let mut removed = 0;

    if config_path.exists() {
        let mut entries = read_dsh_patch(config_path)?;
        let before = entries.len();
        entries.retain(|v| !is_dsh_owned_entry(v));
        removed += before - entries.len();
        let out = serde_yaml::to_string(&entries)
            .map_err(|e| format!("Failed to serialize cordis.patch.yml: {}", e))?;
        fs::write(config_path, out)
            .map_err(|e| format!("Failed to write cordis.patch.yml: {}", e))?;
    }

    let hooks_json = deepseek_hooks_json_path(home_dir);
    if hooks_json.exists() {
        fs::remove_file(&hooks_json).ok();
        removed += 1;
    }

    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hook::cli_configs::all_cli_metas;

    fn kimi_meta() -> CliMeta {
        all_cli_metas()
            .into_iter()
            .find(|m| m.id == "kimi")
            .unwrap()
    }

    #[test]
    fn kimi_inject_reinstall_and_remove_roundtrip() {
        let dir = std::env::temp_dir().join(format!("dn-kimi-inject-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.toml");
        fs::write(&cfg, "default_model = \"k\"\nhooks = []\n").unwrap();

        let meta = kimi_meta();
        let install = |cfg: &Path| {
            inject_toml(
                "kimi",
                cfg,
                Some("node -e \"stop /hook/cli\""),
                Some("node -e \"notif /hook/cli\""),
                Some("node -e \"prompt /hook/cli\""),
                Some("node -e \"title /hook/cli\""),
                Some("node -e \"pre /hook/cli\""),
                Some("node -e \"post /hook/cli\""),
                &meta,
            )
            .unwrap()
        };
        install(&cfg);

        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        let hooks = root["hooks"].as_array().unwrap();
        assert_eq!(hooks.len(), 6);
        assert_eq!(root["default_model"].as_str().unwrap(), "k");
        let mut events: Vec<_> = hooks
            .iter()
            .map(|h| h["event"].as_str().unwrap().to_string())
            .collect();
        events.sort();
        assert_eq!(
            events,
            [
                "Notification",
                "PostToolUse",
                "PreToolUse",
                "SessionStart",
                "Stop",
                "TurnStarted",
            ]
        );

        install(&cfg);
        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(root["hooks"].as_array().unwrap().len(), 6);
        assert_eq!(remove_toml_hooks("kimi", &cfg).unwrap(), 6);
        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(root["hooks"].as_array().unwrap().len(), 0);
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn every_cli_has_a_prompt_capture_strategy() {
        for cli in all_cli_metas() {
            if cli.id != "opencode" {
                assert!(cli.prompt_event.is_some(), "{} has no prompt event", cli.id);
            }
        }
        assert_eq!(kimi_meta().title_event, Some("SessionStart"));
        assert_eq!(
            all_cli_metas()
                .into_iter()
                .find(|m| m.id == "gemini")
                .unwrap()
                .stop_event,
            Some("AfterAgent")
        );
    }

    #[test]
    fn codex_inject_uses_current_nested_groups() {
        let dir = std::env::temp_dir().join(format!("dn-codex-inject-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.toml");
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "codex")
            .unwrap();
        inject_toml(
            "codex",
            &cfg,
            Some("node -e \"stop /hook/cli\""),
            None,
            Some("node -e \"prompt /hook/cli\""),
            None,
            Some("node -e \"pre /hook/cli\""),
            Some("node -e \"post /hook/cli\""),
            &meta,
        )
        .unwrap();
        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        for event in ["Stop", "UserPromptSubmit", "PreToolUse", "PostToolUse"] {
            let groups = root["hooks"][event].as_array().unwrap();
            assert_eq!(groups.len(), 1);
            assert!(groups[0]["hooks"][0]["command"]
                .as_str()
                .unwrap()
                .contains("/hook/cli"));
        }
        assert_eq!(remove_toml_hooks("codex", &cfg).unwrap(), 4);
        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(root["hooks"].as_table().unwrap().len(), 0);
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn json_install_replaces_legacy_and_stale_owned_hooks() {
        let dir = std::env::temp_dir().join(format!("dn-json-upgrade-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("settings.json");
        fs::write(
            &cfg,
            r##"{
              "hooks": {
                "Stop": [
                  { "hooks": [{ "type": "command", "command": "echo user" }] },
                  { "hooks": [{ "type": "command", "command": "curl http://localhost:3927/hook/cli" }] }
                ],
                "OldEvent": ["#deepNotifier old command"]
              }
            }"##,
        )
        .unwrap();
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "claude")
            .unwrap();
        let install = || {
            inject_json(
                "claude",
                &cfg,
                3927,
                Some("node -e \"stop /hook/cli\""),
                Some("node -e \"notification /hook/cli\""),
                Some("node -e \"prompt /hook/cli\""),
                Some("node -e \"title /hook/cli\""),
                Some("node -e \"pre /hook/cli\""),
                Some("node -e \"post /hook/cli\""),
                &meta,
            )
            .unwrap()
        };
        install();
        install();

        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        let stop = root["hooks"]["Stop"].as_array().unwrap();
        assert_eq!(stop.len(), 2);
        assert_eq!(stop[0]["hooks"][0]["command"].as_str(), Some("echo user"));
        assert_eq!(
            stop.iter()
                .filter(|entry| is_owned_json_entry(entry))
                .count(),
            1
        );
        assert!(root["hooks"]["OldEvent"].as_array().unwrap().is_empty());
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn codex_install_removes_legacy_strings_and_stale_events() {
        let dir = std::env::temp_dir().join(format!("dn-codex-upgrade-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.toml");
        fs::write(
            &cfg,
            r##"[hooks]
Stop = ["#deepNotifier old command", "echo user"]
OldEvent = ["curl http://localhost:3927/hook/cli"]
"##,
        )
        .unwrap();
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "codex")
            .unwrap();
        let install = || {
            inject_toml(
                "codex",
                &cfg,
                Some("node -e \"stop /hook/cli\""),
                None,
                Some("node -e \"prompt /hook/cli\""),
                None,
                Some("node -e \"pre /hook/cli\""),
                Some("node -e \"post /hook/cli\""),
                &meta,
            )
            .unwrap()
        };
        install();
        install();

        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        let stop = root["hooks"]["Stop"].as_array().unwrap();
        assert_eq!(stop.len(), 2);
        assert_eq!(stop[0].as_str(), Some("echo user"));
        assert_eq!(
            stop.iter()
                .filter(|entry| is_owned_toml_entry(entry))
                .count(),
            1
        );
        assert!(root["hooks"].get("OldEvent").is_none());
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn kimi_install_removes_stale_rules_without_touching_user_hooks() {
        let dir = std::env::temp_dir().join(format!("dn-kimi-upgrade-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.toml");
        fs::write(
            &cfg,
            r#"[[hooks]]
event = "OldEvent"
command = "curl http://localhost:3927/hook/cli"

[[hooks]]
event = "Stop"
command = "node -e \"old /hook/cli\""

[[hooks]]
event = "Stop"
command = "echo user"
"#,
        )
        .unwrap();
        let meta = kimi_meta();
        inject_toml(
            "kimi",
            &cfg,
            Some("node -e \"stop /hook/cli\""),
            None,
            None,
            None,
            None,
            None,
            &meta,
        )
        .unwrap();

        let root: toml::Value = toml::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        let hooks = root["hooks"].as_array().unwrap();
        assert_eq!(hooks.len(), 2);
        assert_eq!(
            hooks
                .iter()
                .filter(|entry| is_owned_toml_entry(entry))
                .count(),
            1
        );
        assert!(hooks
            .iter()
            .any(|entry| entry["command"].as_str() == Some("echo user")));
        fs::remove_dir_all(&dir).ok();
    }

    fn deepseek_meta() -> CliMeta {
        all_cli_metas()
            .into_iter()
            .find(|m| m.id == "deepseek")
            .unwrap()
    }

    #[test]
    fn deepseek_inject_reinstall_and_remove_roundtrip() {
        let dir = std::env::temp_dir().join(format!("dn-dsh-inject-{}", std::process::id()));
        let home = dir.join("home");
        fs::create_dir_all(&home).unwrap();
        let patch = dir.join("cordis.patch.yml");
        // A pre-existing user entry must survive install and uninstall
        fs::write(&patch, "- name: other-plugin\n  config:\n    foo: 1\n").unwrap();

        let meta = deepseek_meta();
        let install = |patch: &Path, home: &Path| {
            inject_yaml_dsh(
                patch,
                Some("node -e \"stop /hook/cli\""),
                Some("node -e \"prompt /hook/cli\""),
                Some("node -e \"pre /hook/cli\""),
                Some("node -e \"post /hook/cli\""),
                &meta,
                home,
            )
            .unwrap()
        };
        install(&patch, &home);

        // cordis.patch.yml: user entry preserved + one owned bridge entry
        let entries = read_dsh_patch(&patch).unwrap();
        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0]["name"].as_str().unwrap(), "other-plugin");
        let owned: Vec<_> = entries.iter().filter(|v| is_dsh_owned_entry(v)).collect();
        assert_eq!(owned.len(), 1);
        assert_eq!(
            owned[0]["insert"][0]["name"].as_str().unwrap(),
            DSH_BRIDGE_PLUGIN
        );
        assert_eq!(
            owned[0]["insert"][0]["id"].as_str().unwrap(),
            "deepnotifier-hooks-bridge"
        );
        let config_path_str = owned[0]["insert"][0]["config"]["configPath"]
            .as_str()
            .unwrap();
        assert!(config_path_str.contains(DSH_OWNERSHIP_MARKER));
        assert!(!config_path_str.contains('\\'));

        // hooks.json includes prompt capture alongside completion/approval events.
        let hooks_json = deepseek_hooks_json_path(&home);
        let doc: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&hooks_json).unwrap()).unwrap();
        let hooks = doc["hooks"].as_object().unwrap();
        let mut events: Vec<_> = hooks.keys().cloned().collect();
        events.sort();
        assert_eq!(
            events,
            ["PostToolUse", "PreToolUse", "Stop", "UserPromptSubmit"]
        );
        for (_event, groups) in hooks {
            assert!(groups[0]["hooks"][0]["deepNotifier"].as_bool().unwrap());
        }

        // Re-install must not duplicate the patch entry
        install(&patch, &home);
        assert_eq!(read_dsh_patch(&patch).unwrap().len(), 2);

        // Removal strips the owned entry and the hooks.json
        let removed = remove_yaml_dsh(&patch, &home).unwrap();
        assert_eq!(removed, 2);
        let entries = read_dsh_patch(&patch).unwrap();
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0]["name"].as_str().unwrap(), "other-plugin");
        assert!(!hooks_json.exists());

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn antigravity_inject_reinstall_and_remove_roundtrip() {
        let dir =
            std::env::temp_dir().join(format!("dn-antigravity-inject-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("hooks.json");
        fs::write(
            &cfg,
            r#"{
              "user-hook": {
                "Stop": [{ "type": "command", "command": "echo user" }]
              }
            }"#,
        )
        .unwrap();
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "antigravity")
            .unwrap();
        inject_json(
            "antigravity",
            &cfg,
            3927,
            Some("stop /hook/cli"),
            None,
            Some("prompt /hook/cli"),
            None,
            Some("pre /hook/cli"),
            Some("post /hook/cli"),
            &meta,
        )
        .unwrap();

        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert!(root.get("hooks").is_none());
        assert_eq!(
            root["user-hook"]["Stop"][0]["command"].as_str(),
            Some("echo user")
        );
        let owned = &root["deepnotifier"];
        assert_eq!(owned["enabled"].as_bool(), Some(true));
        assert_eq!(
            owned["PreInvocation"][0]["command"].as_str(),
            Some("prompt /hook/cli")
        );
        assert_eq!(owned["Stop"][0]["command"].as_str(), Some("stop /hook/cli"));
        assert_eq!(
            owned["PreToolUse"][0]["hooks"][0]["command"].as_str(),
            Some("pre /hook/cli")
        );
        assert_eq!(
            owned["PostToolUse"][0]["hooks"][0]["command"].as_str(),
            Some("post /hook/cli")
        );

        inject_json(
            "antigravity",
            &cfg,
            3927,
            Some("new-stop /hook/cli"),
            None,
            Some("new-prompt /hook/cli"),
            None,
            None,
            None,
            &meta,
        )
        .unwrap();
        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(
            root["deepnotifier"]["Stop"][0]["command"].as_str(),
            Some("new-stop /hook/cli")
        );
        assert!(root["deepnotifier"].get("PreToolUse").is_none());
        assert!(root["deepnotifier"].get("PostToolUse").is_none());

        assert_eq!(remove_json_hooks("antigravity", &cfg, &meta).unwrap(), 2);
        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert!(root.get("deepnotifier").is_none());
        assert!(root.get("user-hook").is_some());
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn workbuddy_json_roundtrip_preserves_user_hooks_and_checks_disable_flag() {
        let dir = std::env::temp_dir().join(format!("dn-workbuddy-inject-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("settings.json");
        fs::write(
            &cfg,
            r#"{
              "model": "user-model",
              "hooks": {
                "Stop": [{ "hooks": [{ "type": "command", "command": "echo user" }] }]
              }
            }"#,
        )
        .unwrap();
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "workbuddy")
            .unwrap();
        let install = || {
            inject_json(
                "workbuddy",
                &cfg,
                3927,
                Some("stop /hook/cli"),
                Some("notification /hook/cli"),
                Some("prompt /hook/cli"),
                None,
                Some("pre /hook/cli"),
                Some("post /hook/cli"),
                &meta,
            )
            .unwrap()
        };
        install();
        install();

        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(root["model"].as_str(), Some("user-model"));
        assert_eq!(root["hooks"].as_object().unwrap().len(), 5);
        assert_eq!(root["hooks"]["Stop"].as_array().unwrap().len(), 2);
        assert_eq!(remove_json_hooks("workbuddy", &cfg, &meta).unwrap(), 5);
        let root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&cfg).unwrap()).unwrap();
        assert_eq!(root["hooks"]["Stop"].as_array().unwrap().len(), 1);
        assert_eq!(
            root["hooks"]["Stop"][0]["hooks"][0]["command"].as_str(),
            Some("echo user")
        );

        let mut root = root;
        root["disableAllHooks"] = serde_json::Value::Bool(true);
        fs::write(&cfg, serde_json::to_string_pretty(&root).unwrap()).unwrap();
        let error = inject_json(
            "workbuddy",
            &cfg,
            3927,
            Some("stop /hook/cli"),
            None,
            None,
            None,
            None,
            None,
            &meta,
        )
        .unwrap_err();
        assert!(error.contains("disableAllHooks"));
        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn opencode_writes_native_dual_version_plugin() {
        let dir = std::env::temp_dir().join(format!("dn-opencode-inject-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("opencode.json");
        fs::write(&cfg, "{}").unwrap();
        let meta = all_cli_metas()
            .into_iter()
            .find(|m| m.id == "opencode")
            .unwrap();
        inject_json(
            "opencode",
            &cfg,
            3927,
            Some("stop /hook/cli"),
            Some("notification /hook/cli"),
            None,
            None,
            Some("pre /hook/cli"),
            Some("post /hook/cli"),
            &meta,
        )
        .unwrap();
        let plugin = dir.join(".opencode/plugins/deepnotifier/index.js");
        let source = fs::read_to_string(&plugin).unwrap();
        assert!(source.contains("const PORT = 3927"));
        assert!(source.contains("const APPROVAL_ENABLED = true"));
        assert!(source.contains("ctx.session.hook(\"prompt\""));
        assert!(source.contains("server: DeepNotifier"));
        assert_eq!(remove_json_hooks("opencode", &cfg, &meta).unwrap(), 2);
        assert!(!plugin.exists());
        fs::remove_dir_all(&dir).ok();
    }
}
