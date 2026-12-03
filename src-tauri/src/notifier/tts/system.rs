use std::io::Write;
use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};

const CREATE_NO_WINDOW: u32 = 0x08000000;

pub fn speak(text: &str, volume: f32) -> Result<(), String> {
    let volume = (volume.clamp(0.0, 1.0) * 100.0).round() as u32;
    let script = format!(
        "Add-Type -AssemblyName System.Speech; \
         $tts = New-Object System.Speech.Synthesis.SpeechSynthesizer; \
         $tts.Volume = {volume}; \
         $text = [Console]::In.ReadToEnd(); \
         $tts.Speak($text); \
         $tts.Dispose()"
    );

    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", &script])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Failed to start Windows system TTS: {e}"))?;

    child
        .stdin
        .take()
        .ok_or("Failed to open Windows system TTS input")?
        .write_all(text.as_bytes())
        .map_err(|e| format!("Failed to send text to Windows system TTS: {e}"))?;

    let output = child
        .wait_with_output()
        .map_err(|e| format!("Windows system TTS failed: {e}"))?;
    if output.status.success() {
        Ok(())
    } else {
        Err(format!(
            "Windows system TTS failed: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ))
    }
}
