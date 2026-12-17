pub mod dispatcher;
pub mod embedded_sounds;
#[cfg(desktop)]
pub mod marquee;
#[cfg(desktop)]
pub mod sound;
#[cfg(desktop)]
pub mod toast;
#[cfg(desktop)]
pub mod tray;
#[cfg(any(desktop, mobile))]
pub mod tts;
#[cfg(all(desktop, target_os = "windows"))]
pub mod window_focus;

/// Window focusing is Windows-only; keep the API so shared callers compile.
#[cfg(not(target_os = "windows"))]
pub mod window_focus {
    #[derive(Debug, Clone, serde::Serialize)]
    pub struct FocusDiagnostic {
        pub pid: u32,
        pub direct_window_found: bool,
        pub parent_chain: Vec<u32>,
        pub window_found_via_parent: Option<u32>,
        pub success: bool,
    }

    pub fn capture_foreground_pid() -> Option<u32> {
        None
    }

    pub fn resolve_terminal_pid(pid: u32) -> u32 {
        pid
    }

    pub fn bring_pid_to_front(_pid: u32) {}

    pub fn diagnose_focus(pid: u32) -> FocusDiagnostic {
        FocusDiagnostic {
            pid,
            direct_window_found: false,
            parent_chain: Vec::new(),
            window_found_via_parent: None,
            success: false,
        }
    }
}
