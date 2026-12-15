import { useEffect, useRef, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { CheckCircle2, Download, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { usePlatform } from "@/hooks/usePlatform";
import { useI18n } from "@/i18n";

type Phase = "idle" | "checking" | "available" | "downloading" | "installing" | "installed";

function megabytes(bytes: number) {
  return (bytes / 1_000_000).toFixed(1);
}

export function UpdateChecker() {
  const t = useI18n().settings.help;
  const { isMobile } = usePlatform();
  const [phase, setPhase] = useState<Phase>("idle");
  const [update, setUpdate] = useState<Update | null>(null);
  const updateRef = useRef<Update | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [downloaded, setDownloaded] = useState(0);
  const [total, setTotal] = useState(0);

  const busy = phase === "checking" || phase === "downloading" || phase === "installing";
  const progress = total > 0 ? Math.min(100, (downloaded / total) * 100) : 0;

  useEffect(() => {
    return () => {
      void updateRef.current?.close().catch(() => {});
    };
  }, []);

  if (isMobile) return null;

  const closeUpdate = async () => {
    const current = updateRef.current;
    updateRef.current = null;
    setUpdate(null);
    if (current) await current.close().catch(() => {});
  };

  const checkForUpdates = async () => {
    setPhase("checking");
    setMessage("");
    setError("");
    await closeUpdate();
    try {
      const result = await check({ timeout: 15_000 });
      if (!result) {
        setPhase("idle");
        setMessage(t.upToDate);
        return;
      }
      updateRef.current = result;
      setUpdate(result);
      setDownloaded(0);
      setTotal(0);
      setPhase("available");
      setDialogOpen(true);
    } catch (cause) {
      setPhase("idle");
      setError(String(cause));
    }
  };

  const closeDialog = () => {
    if (busy) return;
    setDialogOpen(false);
    void closeUpdate();
    setPhase("idle");
  };

  const downloadAndInstall = async () => {
    if (!update) return;
    setPhase("downloading");
    setError("");
    setDownloaded(0);
    setTotal(0);
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          setTotal(event.data.contentLength ?? 0);
        } else if (event.event === "Progress") {
          setDownloaded((value) => value + event.data.chunkLength);
        } else if (event.event === "Finished") {
          setPhase("installing");
        }
      });
      setPhase("installed");
    } catch (cause) {
      setPhase("available");
      setError(String(cause));
    }
  };

  return (
    <>
      <section className="rounded-md border border-border-subtle bg-white p-4">
        <div className="flex items-center gap-3">
          <RefreshCw size={19} className="shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-text">{t.checkUpdates}</h3>
            <p className="mt-1 text-xs leading-5 text-text-muted">{t.checkUpdatesDesc}</p>
          </div>
          <Button size="sm" variant="secondary" disabled={busy} onClick={checkForUpdates}>
            {phase === "checking" && <LoaderCircle size={12} className="animate-spin" />}
            {phase === "checking" ? t.checking : t.checkNow}
          </Button>
        </div>
        {message && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700">
            <CheckCircle2 size={13} /> {message}
          </p>
        )}
        {error && !dialogOpen && <p className="mt-3 break-words text-xs text-red">{t.checkFailed}: {error}</p>}
      </section>

      {dialogOpen && update && (
        <Dialog title={t.updateAvailable} onClose={closeDialog} closeDisabled={busy}>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium">deepNotifier {update.version}</p>
              <p className="mt-1 text-xs text-text-muted">
                {t.version} {update.currentVersion} → {update.version}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">{t.releaseNotes}</p>
              <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-bg-layer p-3 text-xs leading-5 text-text-secondary">
                {update.body?.trim() || t.noReleaseNotes}
              </p>
            </div>

            {(phase === "downloading" || phase === "installing") && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2">
                    <LoaderCircle size={13} className="animate-spin text-accent" />
                    {phase === "installing" ? t.installing : t.downloading}
                  </span>
                  {total > 0 && <span className="font-mono text-text-muted">{progress.toFixed(0)}%</span>}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${phase === "installing" ? 100 : progress}%` }}
                  />
                </div>
                {total > 0 && (
                  <p className="text-right text-[11px] font-mono text-text-muted">
                    {megabytes(downloaded)} / {megabytes(total)} MB
                  </p>
                )}
              </div>
            )}

            {phase === "installed" && <p className="text-xs text-emerald-700">{t.installReady}</p>}
            {error && <p className="break-words text-xs text-red">{t.updateFailed}: {error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              {phase === "installed" ? (
                <Button size="sm" variant="primary" onClick={() => void relaunch()}>
                  {t.restartNow}
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={closeDialog}>
                    {t.later}
                  </Button>
                  <Button size="sm" variant="primary" disabled={busy} onClick={downloadAndInstall}>
                    <Download size={12} /> {error ? t.retry : t.downloadInstall}
                  </Button>
                </>
              )}
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
