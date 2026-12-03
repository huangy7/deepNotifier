use std::path::{Path, PathBuf};

pub fn desktop_installed(_home_dir: &Path) -> bool {
    #[cfg(windows)]
    {
        let suffixes = [
            "Programs/antigravity/Antigravity.exe",
            "Programs/Antigravity IDE/Antigravity IDE.exe",
            "Programs/Antigravity IDE/Antigravity.exe",
            "agy/bin/agy.exe",
        ];
        for variable in ["LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"] {
            if let Some(root) = std::env::var_os(variable) {
                let root = PathBuf::from(root);
                if suffixes.iter().any(|suffix| root.join(suffix).is_file()) {
                    return true;
                }
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        for app in ["Antigravity.app", "Antigravity IDE.app"] {
            if Path::new("/Applications").join(app).exists()
                || _home_dir.join("Applications").join(app).exists()
            {
                return true;
            }
        }
        if _home_dir.join(".local/bin/agy").is_file() {
            return true;
        }
    }

    #[cfg(target_os = "linux")]
    if _home_dir.join(".local/bin/agy").is_file() {
        return true;
    }

    false
}
