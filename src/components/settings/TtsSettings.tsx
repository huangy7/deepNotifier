import { useEffect, useState } from "react";
import { CheckCircle2, Download, LoaderCircle, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import { cn } from "@/lib/cn";
import { api, onEvent } from "@/lib/tauri";
import type { KokoroPackageStatus, NotificationConfig, TtsEngine } from "@/types";

interface Props {
  config: NotificationConfig;
  onChange: (config: NotificationConfig) => void;
}

const initialStatus: KokoroPackageStatus = {
  installed: false,
  downloading: false,
  installing: false,
  downloaded_bytes: 0,
  total_bytes: 132_353_410,
  error: null,
};

function megabytes(bytes: number) {
  return (bytes / 1_000_000).toFixed(0);
}

export function TtsSettings({ config, onChange }: Props) {
  const t = useI18n();
  const { isMobile } = usePlatform();
  const labels = t.settings.notifications;
  const [status, setStatus] = useState<KokoroPackageStatus>(initialStatus);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const busy = status.downloading || status.installing;
  const progress = status.total_bytes > 0
    ? Math.min(100, (status.downloaded_bytes / status.total_bytes) * 100)
    : 0;

  useEffect(() => {
    api.getKokoroPackageStatus().then(setStatus).catch(() => {});
    const unlisten = onEvent<KokoroPackageStatus>("tts-kokoro-status", setStatus);
    return () => { unlisten.then((cleanup) => cleanup()); };
  }, []);

  const selectEngine = (engine: TtsEngine) => {
    setPreviewError("");
    if (engine === "kokoro" && !status.installed) {
      setDialogOpen(true);
      return;
    }
    onChange({ ...config, tts_engine: engine });
  };

  const download = async () => {
    try {
      const result = await api.downloadKokoroPackage();
      setStatus(result);
      if (result.installed) {
        onChange({ ...config, tts_engine: "kokoro" });
        setDialogOpen(false);
      }
    } catch (error) {
      setStatus((current) => ({
        ...current,
        downloading: false,
        installing: false,
        error: String(error),
      }));
    }
  };

  const preview = async () => {
    setPreviewing(true);
    setPreviewError("");
    try {
      await api.previewTts(labels.ttsPreviewText);
    } catch (error) {
      setPreviewError(String(error));
    } finally {
      setPreviewing(false);
    }
  };

  const packageState = status.installing
    ? labels.ttsPackageInstalling
    : status.downloading
      ? labels.ttsPackageDownloading
      : status.installed
        ? labels.ttsPackageInstalled
        : status.error
          ? labels.ttsPackageFailed
          : labels.ttsPackageNotInstalled;

  return (
    <>
      <div className="flex items-center justify-between border-t border-border-subtle pt-4">
        <div>
          <p className="text-sm font-medium">{labels.tts}</p>
          <p className="text-xs text-text-muted mt-0.5">{labels.ttsDesc}</p>
        </div>
        <Toggle
          checked={config.tts_enabled}
          onChange={(enabled) => onChange({ ...config, tts_enabled: enabled })}
        />
      </div>

      <div className={cn(
        "flex items-center justify-between",
        isMobile && "flex-col items-stretch gap-2",
      )}>
        <div>
          <p className="text-sm font-medium">{labels.ttsEngine}</p>
          <p className="text-xs text-text-muted mt-0.5">{labels.ttsEngineDesc}</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            aria-label={labels.ttsEngine}
            value={config.tts_engine}
            onChange={(event) => selectEngine(event.target.value as TtsEngine)}
            options={[
              { value: "system", label: isMobile ? labels.ttsSystemAndroid : labels.ttsSystem },
              { value: "kokoro", label: labels.ttsKokoro },
            ]}
            className={cn("w-48 text-xs", isMobile && "w-auto flex-1")}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={preview}
            disabled={previewing || (config.tts_engine === "kokoro" && !status.installed)}
            title={labels.ttsPreview}
          >
            {previewing ? <LoaderCircle size={12} className="animate-spin" /> : <Volume2 size={12} />}
          </Button>
        </div>
      </div>

      {previewError && <p className="text-xs text-red break-words">{previewError}</p>}

      <div className="rounded-md border border-border-subtle bg-black/[0.02] p-3 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              {status.installed ? (
                <CheckCircle2 size={14} className="text-green-600" />
              ) : busy ? (
                <LoaderCircle size={14} className="animate-spin text-accent" />
              ) : (
                <Download size={14} className="text-text-muted" />
              )}
              <span className="font-medium">{labels.ttsPackage}: {packageState}</span>
            </div>
            {!status.installed && !busy && (
              <Button size="sm" variant="secondary" onClick={() => setDialogOpen(true)}>
                <Download size={12} /> {labels.ttsDownload}
              </Button>
            )}
          </div>
          <p className="text-[11px] text-text-muted">Kokoro-82M · 中文 + English · INT8</p>
          {busy && (
            <div className="h-1.5 overflow-hidden rounded-full bg-black/10">
              <div className="h-full bg-accent transition-all" style={{ width: `${status.installing ? 100 : progress}%` }} />
            </div>
          )}
        {status.error && <p className="text-xs text-red break-words">{status.error}</p>}
      </div>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center max-sm:items-end">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => { if (!busy) setDialogOpen(false); }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="kokoro-download-title"
            className="relative bg-bg-base border border-border-default rounded-lg shadow-lg w-[440px] max-w-[calc(100vw-32px)] p-5 space-y-4 max-sm:w-full max-sm:max-w-full max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div>
              <p id="kokoro-download-title" className="text-sm font-semibold">{labels.ttsDownloadTitle}</p>
              <p className="text-xs text-text-muted mt-2 leading-5">{labels.ttsDownloadDesc}</p>
              <p className="text-xs text-text-muted mt-1 leading-5">{labels.ttsDownloadSource}</p>
            </div>

            {busy && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2">
                    <LoaderCircle size={13} className="animate-spin text-accent" />
                    {status.installing ? labels.ttsPackageInstalling : labels.ttsPackageDownloading}
                  </span>
                  <span className="font-mono text-text-muted">
                    {status.installing ? "100%" : `${progress.toFixed(0)}%`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${status.installing ? 100 : progress}%` }}
                  />
                </div>
                {!status.installing && (
                  <p className="text-[11px] font-mono text-text-muted text-right">
                    {megabytes(status.downloaded_bytes)} / {megabytes(status.total_bytes)} MB
                  </p>
                )}
              </div>
            )}

            {status.error && <p className="text-xs text-red break-words">{status.error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDialogOpen(false)}>
                {labels.ttsCancel}
              </Button>
              <Button size="sm" variant="primary" disabled={busy} onClick={download}>
                {busy ? <LoaderCircle size={12} className="animate-spin" /> : <Download size={12} />}
                {status.error ? labels.ttsRetry : labels.ttsConfirmDownload}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
