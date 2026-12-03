use super::KokoroPackageStatus;
use futures_util::StreamExt;
use sherpa_onnx::{
    GenerationConfig, OfflineTts, OfflineTtsConfig, OfflineTtsKokoroModelConfig,
    OfflineTtsModelConfig,
};
use std::fs::File;
use std::io::{BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const PACKAGE_DIR: &str = "kokoro-int8-multi-lang-v1_0";
const PACKAGE_URL: &str =
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2";
const EXPECTED_DOWNLOAD_BYTES: u64 = 132_353_410;
const REQUIRED_FILES: &[&str] = &[
    "model.int8.onnx",
    "voices.bin",
    "tokens.txt",
    "lexicon-us-en.txt",
    "lexicon-zh.txt",
];

static ENGINE: OnceLock<Mutex<Option<OfflineTts>>> = OnceLock::new();
static DOWNLOAD_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
static DOWNLOAD_PROGRESS: OnceLock<Mutex<DownloadProgress>> = OnceLock::new();

#[derive(Debug, Clone, Default)]
struct DownloadProgress {
    downloading: bool,
    installing: bool,
    downloaded_bytes: u64,
    total_bytes: u64,
    error: Option<String>,
}

fn progress() -> &'static Mutex<DownloadProgress> {
    DOWNLOAD_PROGRESS.get_or_init(|| Mutex::new(DownloadProgress::default()))
}

pub fn package_dir(config_dir: &Path) -> PathBuf {
    config_dir.join("tts").join(PACKAGE_DIR)
}

pub fn is_installed(config_dir: &Path) -> bool {
    let dir = package_dir(config_dir);
    REQUIRED_FILES.iter().all(|name| {
        dir.join(name)
            .metadata()
            .map(|metadata| metadata.is_file() && metadata.len() > 0)
            .unwrap_or(false)
    })
}

pub fn status(config_dir: &Path) -> KokoroPackageStatus {
    let current = progress().lock().unwrap_or_else(|e| e.into_inner()).clone();
    KokoroPackageStatus {
        installed: is_installed(config_dir),
        downloading: current.downloading,
        installing: current.installing,
        downloaded_bytes: current.downloaded_bytes,
        total_bytes: if current.total_bytes == 0 {
            EXPECTED_DOWNLOAD_BYTES
        } else {
            current.total_bytes
        },
        error: current.error,
    }
}

fn update_progress(app: &AppHandle, config_dir: &Path, update: impl FnOnce(&mut DownloadProgress)) {
    {
        let mut current = progress().lock().unwrap_or_else(|e| e.into_inner());
        update(&mut current);
    }
    let _ = app.emit("tts-kokoro-status", status(config_dir));
}

pub async fn download(app: &AppHandle, config_dir: &Path) -> Result<KokoroPackageStatus, String> {
    if is_installed(config_dir) {
        return Ok(status(config_dir));
    }
    let _guard = DOWNLOAD_LOCK.lock().await;
    if is_installed(config_dir) {
        return Ok(status(config_dir));
    }

    update_progress(app, config_dir, |current| {
        *current = DownloadProgress {
            downloading: true,
            total_bytes: EXPECTED_DOWNLOAD_BYTES,
            ..Default::default()
        };
    });

    let result = download_inner(app, config_dir).await;
    match result {
        Ok(()) => {
            update_progress(app, config_dir, |current| {
                current.downloading = false;
                current.installing = false;
                current.error = None;
            });
            Ok(status(config_dir))
        }
        Err(error) => {
            update_progress(app, config_dir, |current| {
                current.downloading = false;
                current.installing = false;
                current.error = Some(error.clone());
            });
            Err(error)
        }
    }
}

async fn download_inner(app: &AppHandle, config_dir: &Path) -> Result<(), String> {
    let tts_dir = config_dir.join("tts");
    std::fs::create_dir_all(&tts_dir)
        .map_err(|e| format!("Failed to create TTS directory: {e}"))?;
    let archive = tts_dir.join(format!("{PACKAGE_DIR}.tar.bz2.part"));

    let response = reqwest::Client::new()
        .get(PACKAGE_URL)
        .send()
        .await
        .and_then(|response| response.error_for_status())
        .map_err(|e| format!("Failed to download Kokoro offline package: {e}"))?;
    let total_bytes = response.content_length().unwrap_or(EXPECTED_DOWNLOAD_BYTES);
    update_progress(app, config_dir, |current| {
        current.total_bytes = total_bytes;
    });

    let mut file =
        File::create(&archive).map_err(|e| format!("Failed to create download file: {e}"))?;
    let mut stream = response.bytes_stream();
    let mut downloaded = 0_u64;
    let mut last_update = Instant::now() - Duration::from_secs(1);
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| format!("Kokoro download was interrupted: {e}"))?;
        file.write_all(&chunk)
            .map_err(|e| format!("Failed to save Kokoro offline package: {e}"))?;
        downloaded += chunk.len() as u64;
        if last_update.elapsed() >= Duration::from_millis(300) {
            update_progress(app, config_dir, |current| {
                current.downloaded_bytes = downloaded;
            });
            last_update = Instant::now();
        }
    }
    file.sync_all()
        .map_err(|e| format!("Failed to save Kokoro offline package: {e}"))?;
    drop(file);
    update_progress(app, config_dir, |current| {
        current.downloaded_bytes = downloaded;
        current.downloading = false;
        current.installing = true;
    });

    let extract_archive = archive.clone();
    let extract_dir = tts_dir.clone();
    tauri::async_runtime::spawn_blocking(move || extract_package(&extract_archive, &extract_dir))
        .await
        .map_err(|e| format!("Kokoro installation task failed: {e}"))??;
    std::fs::remove_file(&archive).ok();
    Ok(())
}

fn extract_package(archive: &Path, tts_dir: &Path) -> Result<(), String> {
    let staging = tts_dir.join(".kokoro-installing");
    if staging.exists() {
        std::fs::remove_dir_all(&staging).map_err(|e| e.to_string())?;
    }
    std::fs::create_dir_all(&staging).map_err(|e| e.to_string())?;

    let result = (|| {
        let file =
            File::open(archive).map_err(|e| format!("Failed to open downloaded package: {e}"))?;
        let decoder = bzip2::read::BzDecoder::new(BufReader::new(file));
        let mut package = tar::Archive::new(decoder);
        package
            .unpack(&staging)
            .map_err(|e| format!("Failed to extract Kokoro offline package: {e}"))?;

        let extracted = staging.join(PACKAGE_DIR);
        for name in REQUIRED_FILES {
            let path = extracted.join(name);
            if !path
                .metadata()
                .map(|m| m.is_file() && m.len() > 0)
                .unwrap_or(false)
            {
                return Err(format!("Kokoro offline package is missing {name}"));
            }
        }

        let destination = tts_dir.join(PACKAGE_DIR);
        if destination.exists() {
            std::fs::remove_dir_all(&destination).map_err(|e| e.to_string())?;
        }
        std::fs::rename(&extracted, &destination)
            .map_err(|e| format!("Failed to finish Kokoro installation: {e}"))?;
        Ok(())
    })();

    std::fs::remove_dir_all(&staging).ok();
    result
}

pub fn speak(text: &str, config_dir: &Path, volume: f32) -> Result<(), String> {
    if !is_installed(config_dir) {
        return Err("Kokoro offline package is not installed".into());
    }
    let model_dir = package_dir(config_dir);
    let engine = ENGINE.get_or_init(|| Mutex::new(None));
    let mut engine = engine.lock().unwrap_or_else(|e| e.into_inner());
    if engine.is_none() {
        let path = |name: &str| model_dir.join(name).to_string_lossy().into_owned();
        let rule_fsts = ["date-zh.fst", "number-zh.fst"]
            .iter()
            .map(|name| path(name))
            .filter(|path| Path::new(path).exists())
            .collect::<Vec<_>>()
            .join(",");
        let config = OfflineTtsConfig {
            model: OfflineTtsModelConfig {
                kokoro: OfflineTtsKokoroModelConfig {
                    model: Some(path("model.int8.onnx")),
                    voices: Some(path("voices.bin")),
                    tokens: Some(path("tokens.txt")),
                    data_dir: Some(path("espeak-ng-data")),
                    lexicon: Some(format!(
                        "{},{}",
                        path("lexicon-us-en.txt"),
                        path("lexicon-zh.txt")
                    )),
                    ..Default::default()
                },
                num_threads: 2,
                debug: false,
                ..Default::default()
            },
            rule_fsts: (!rule_fsts.is_empty()).then_some(rule_fsts),
            ..Default::default()
        };
        *engine = Some(
            OfflineTts::create(&config)
                .ok_or("Failed to load Kokoro with the installed model files")?,
        );
    }

    let audio = engine
        .as_ref()
        .expect("Kokoro engine initialized")
        .generate_with_config(
            text,
            &GenerationConfig {
                sid: 47,
                speed: 1.0,
                ..Default::default()
            },
            None::<fn(&[f32], f32) -> bool>,
        )
        .ok_or("Kokoro speech synthesis failed")?;
    let samples = audio
        .samples()
        .iter()
        .map(|sample| (sample.clamp(-1.0, 1.0) * i16::MAX as f32) as i16)
        .collect::<Vec<_>>();
    let sample_rate = audio.sample_rate() as u32;
    drop(audio);
    drop(engine);
    play_samples(samples, sample_rate, volume)
}

fn play_samples(samples: Vec<i16>, sample_rate: u32, volume: f32) -> Result<(), String> {
    let (_stream, stream_handle) =
        rodio::OutputStream::try_default().map_err(|e| format!("No audio output: {e}"))?;
    let sink = rodio::Sink::try_new(&stream_handle)
        .map_err(|e| format!("Failed to create audio output: {e}"))?;
    sink.set_volume(volume.clamp(0.0, 1.0));
    sink.append(rodio::buffer::SamplesBuffer::new(1, sample_rate, samples));
    sink.sleep_until_end();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{is_installed, package_dir, REQUIRED_FILES};
    use std::path::Path;

    #[test]
    fn installation_requires_all_model_files() {
        let root = std::env::temp_dir().join(format!("deep-notifier-tts-{}", uuid::Uuid::new_v4()));
        let model_dir = package_dir(&root);
        std::fs::create_dir_all(&model_dir).expect("create model directory");
        assert!(!is_installed(&root));
        for name in REQUIRED_FILES {
            std::fs::write(model_dir.join(name), b"test").expect("write model fixture");
        }
        assert!(is_installed(&root));
        std::fs::write(model_dir.join("tokens.txt"), "").expect("empty model fixture");
        assert!(!is_installed(&root));
        std::fs::remove_dir_all(Path::new(&root)).ok();
    }
}
