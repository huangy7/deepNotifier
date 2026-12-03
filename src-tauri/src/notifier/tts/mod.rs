use crate::config::schema::TtsEngine;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
pub struct KokoroPackageStatus {
    pub installed: bool,
    pub downloading: bool,
    pub installing: bool,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub error: Option<String>,
}

#[cfg(any(windows, target_os = "android"))]
pub mod kokoro;
#[cfg(windows)]
mod system;
#[cfg(target_os = "android")]
mod system_android;

pub fn speak(title: &str, body: &str, engine: TtsEngine, config_dir: &Path, volume: f32) {
    let text = notification_text(title, body);
    if text.is_empty() {
        return;
    }
    let config_dir = config_dir.to_path_buf();
    std::thread::spawn(move || {
        if let Err(e) = speak_blocking(&text, engine, &config_dir, volume) {
            tracing::error!("TTS playback failed: {}", e);
        }
    });
}

pub fn speak_blocking(
    text: &str,
    engine: TtsEngine,
    config_dir: &Path,
    volume: f32,
) -> Result<(), String> {
    if text.trim().is_empty() {
        return Err("There is no text to speak".into());
    }

    #[cfg(any(windows, target_os = "android"))]
    {
        return match engine {
            TtsEngine::System => {
                #[cfg(windows)]
                {
                    system::speak(text, volume)
                }
                #[cfg(target_os = "android")]
                {
                    system_android::speak(text, volume)
                }
            }
            TtsEngine::Kokoro => kokoro::speak(text, config_dir, volume),
        };
    }

    #[cfg(not(any(windows, target_os = "android")))]
    {
        let _ = (engine, config_dir, volume);
        Err("TTS is currently supported on Windows and Android only".into())
    }
}

fn notification_text(title: &str, body: &str) -> String {
    let title = title.trim();
    let body = body.trim();
    match (title.is_empty(), body.is_empty()) {
        (true, true) => String::new(),
        (false, true) => title.to_string(),
        (true, false) => body.to_string(),
        (false, false) => format!("{}。{}", title, body),
    }
}

#[cfg(test)]
mod tests {
    use super::notification_text;

    #[test]
    fn notification_text_combines_title_and_body() {
        assert_eq!(
            notification_text(" 构建完成 ", " 测试通过 "),
            "构建完成。测试通过"
        );
        assert_eq!(notification_text("构建完成", ""), "构建完成");
        assert_eq!(notification_text("", "正文"), "正文");
        assert_eq!(notification_text(" ", "\n"), "");
    }
}
