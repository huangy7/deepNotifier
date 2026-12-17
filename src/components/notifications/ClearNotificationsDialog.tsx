import { useState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/i18n";

type CleanupMode = "7" | "30" | "90" | "custom" | "all";

interface ClearNotificationsDialogProps {
  onClose: () => void;
  onClearAll: () => Promise<number>;
  onClearBefore: (days: number) => Promise<number>;
  onCleared: (count: number) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function ClearNotificationsDialog({
  onClose,
  onClearAll,
  onClearBefore,
  onCleared,
}: ClearNotificationsDialogProps) {
  const t = useI18n();
  const [mode, setMode] = useState<CleanupMode>("30");
  const [customDays, setCustomDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = mode === "custom" ? Number(customDays) : mode === "all" ? null : Number(mode);
  const validDays = days !== null && Number.isInteger(days) && days >= 1 && days <= 3650;
  const cutoff = validDays ? new Date(Date.now() - days * DAY_MS) : null;
  const formattedCutoff = cutoff?.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const summary = mode === "all"
    ? t.history.clearAllHint
    : validDays && formattedCutoff
      ? t.history.clearBeforeHint.replace("{time}", formattedCutoff)
      : t.history.invalidDays;

  const handleConfirm = async () => {
    if (busy || (mode !== "all" && !validDays)) return;
    setBusy(true);
    setError(null);
    try {
      const deleted = mode === "all" ? await onClearAll() : await onClearBefore(days!);
      onCleared(deleted);
    } catch (cause) {
      setError(`${t.history.clearFailed}: ${String(cause)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={t.history.clearNotifications} onClose={onClose} closeDisabled={busy}>
      <div className="space-y-4">
        <div>
          <label htmlFor="notification-cleanup-range" className="text-xs font-medium text-text-secondary">
            {t.history.clearRange}
          </label>
          <Select
            id="notification-cleanup-range"
            value={mode}
            disabled={busy}
            onChange={(event) => setMode(event.target.value as CleanupMode)}
            options={[
              ...(["7", "30", "90"] as CleanupMode[]).map((value) => ({
                value,
                label: t.history.clearDaysBefore.replace("{days}", value),
              })),
              { value: "custom", label: t.history.customDays },
              { value: "all", label: t.history.clearAll },
            ]}
            className="mt-1.5 w-full"
          />
        </div>

        {mode === "custom" && (
          <div>
            <label htmlFor="notification-cleanup-days" className="text-xs font-medium text-text-secondary">
              {t.history.customDaysLabel}
            </label>
            <Input
              id="notification-cleanup-days"
              type="number"
              min={1}
              max={3650}
              step={1}
              value={customDays}
              disabled={busy}
              onChange={(event) => setCustomDays(event.target.value)}
              className="mt-1.5"
            />
          </div>
        )}

        <div className="rounded-md bg-bg-layer p-3 text-xs leading-5 text-text-secondary">
          <p>{summary}</p>
          <p className="mt-1 text-text-muted">{t.history.irreversible}</p>
        </div>

        {error && <p className="break-words text-xs text-red">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>
            {t.settings.poll.cancel}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy || (mode !== "all" && !validDays)}
            onClick={() => void handleConfirm()}
          >
            {busy ? <LoaderCircle size={12} className="animate-spin" /> : <Trash2 size={12} />}
            {busy ? t.history.clearing : mode === "all" ? t.history.clearAll : t.history.confirmClear}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
