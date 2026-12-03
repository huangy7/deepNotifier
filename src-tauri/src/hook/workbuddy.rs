use std::ffi::OsStr;
use std::path::{Path, PathBuf};

fn expand_home(path: PathBuf, home_dir: &Path) -> PathBuf {
    let text = path.to_string_lossy();
    if let Some(rest) = text.strip_prefix("~/").or_else(|| text.strip_prefix("~\\")) {
        home_dir.join(rest)
    } else {
        path
    }
}

fn settings_path_with_override(home_dir: &Path, override_dir: Option<&OsStr>) -> PathBuf {
    if let Some(dir) = override_dir.filter(|value| !value.is_empty()) {
        return expand_home(PathBuf::from(dir), home_dir).join("settings.json");
    }

    let current_dir = home_dir.join(".workbuddy-ai");
    if current_dir.join("settings.json").exists() || current_dir.exists() {
        return current_dir.join("settings.json");
    }

    let legacy_settings = home_dir.join(".workbuddy").join("settings.json");
    if legacy_settings.exists() {
        return legacy_settings;
    }

    current_dir.join("settings.json")
}

pub fn settings_path(home_dir: &Path) -> PathBuf {
    settings_path_with_override(
        home_dir,
        std::env::var_os("WORKBUDDY_CONFIG_DIR").as_deref(),
    )
}

pub fn settings_candidates(home_dir: &Path) -> Vec<PathBuf> {
    let mut paths = vec![settings_path(home_dir)];
    for path in [
        home_dir.join(".workbuddy-ai").join("settings.json"),
        home_dir.join(".workbuddy").join("settings.json"),
    ] {
        if !paths.contains(&path) {
            paths.push(path);
        }
    }
    paths
}

pub fn desktop_installed(home_dir: &Path) -> bool {
    if let Some(install_dir) = std::env::var_os("WORKBUDDY_INSTALL_DIR") {
        let install_dir = expand_home(PathBuf::from(install_dir), home_dir);
        if install_dir.is_file()
            || install_dir.join("WorkBuddy.exe").is_file()
            || install_dir.join("WorkBuddy").is_file()
            || install_dir.join("WorkBuddy.app").exists()
        {
            return true;
        }
    }

    #[cfg(windows)]
    {
        for (variable, suffix) in [
            ("LOCALAPPDATA", "Programs/WorkBuddy/WorkBuddy.exe"),
            ("ProgramFiles", "WorkBuddy/WorkBuddy.exe"),
            ("ProgramFiles(x86)", "WorkBuddy/WorkBuddy.exe"),
        ] {
            if let Some(root) = std::env::var_os(variable) {
                if PathBuf::from(root).join(suffix).is_file() {
                    return true;
                }
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if std::path::Path::new("/Applications/WorkBuddy.app").exists()
            || home_dir.join("Applications/WorkBuddy.app").exists()
        {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_dir(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("dn-workbuddy-{name}-{}", std::process::id()))
    }

    #[test]
    fn current_config_is_preferred_over_legacy() {
        let home = test_dir("current");
        std::fs::create_dir_all(home.join(".workbuddy-ai")).unwrap();
        std::fs::create_dir_all(home.join(".workbuddy")).unwrap();
        std::fs::write(home.join(".workbuddy/settings.json"), "{}").unwrap();

        assert_eq!(
            settings_path_with_override(&home, None),
            home.join(".workbuddy-ai/settings.json")
        );
        std::fs::remove_dir_all(home).ok();
    }

    #[test]
    fn legacy_requires_settings_not_only_toolchain_directory() {
        let home = test_dir("legacy");
        std::fs::create_dir_all(home.join(".workbuddy")).unwrap();
        assert_eq!(
            settings_path_with_override(&home, None),
            home.join(".workbuddy-ai/settings.json")
        );

        std::fs::write(home.join(".workbuddy/settings.json"), "{}").unwrap();
        assert_eq!(
            settings_path_with_override(&home, None),
            home.join(".workbuddy/settings.json")
        );
        std::fs::remove_dir_all(home).ok();
    }

    #[test]
    fn explicit_config_dir_wins_and_expands_home() {
        let home = test_dir("override");
        assert_eq!(
            settings_path_with_override(&home, Some(OsStr::new("~/custom-workbuddy"))),
            home.join("custom-workbuddy/settings.json")
        );
        assert_eq!(
            settings_path_with_override(&home, Some(OsStr::new(""))),
            home.join(".workbuddy-ai/settings.json")
        );
        std::fs::remove_dir_all(home).ok();
    }
}
