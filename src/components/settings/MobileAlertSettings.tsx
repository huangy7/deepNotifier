import { useCallback, useEffect, useState } from "react";
import { BellRing, CheckCircle2, Volume2 } from "lucide-react";
import {
  isPermissionGranted,
  requestPermission,
} from "@tauri-apps/plugin-notification";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { TtsSettings } from "@/components/settings/TtsSettings";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import type { NotificationConfig, TodoConfig } from "@/types";

interface Props {
  notificationConfig: NotificationConfig;
  todoConfig: TodoConfig;
  onNotificationChange: (config: NotificationConfig) => void;
  onTodoChange: (config: TodoConfig) => void;
}

export function MobileAlertSettings({
  notificationConfig,
  todoConfig,
  onNotificationChange,
  onTodoChange,
}: Props) {
  const t = useI18n();
  const { platform } = usePlatform();
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshPermission = useCallback(async () => {
    try {
      setGranted(await isPermissionGranted());
    } catch {
      setGranted(false);
    }
  }, []);

  useEffect(() => { void refreshPermission(); }, [refreshPermission]);

  const enableNotifications = async () => {
    setBusy(true);
    try {
      await requestPermission();
      await refreshPermission();
    } catch {
      setGranted(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-text-muted">{t.mobile.systemAlertsDesc}</p>

      <section className="rounded-md border border-border-subtle bg-bg-layer p-3">
        <div className="flex items-center gap-3">
          <BellRing size={18} className="shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t.mobile.notificationPermission}</p>
            <p className={`mt-0.5 text-xs ${granted ? "text-cyan" : "text-text-muted"}`}>
              {granted ? t.mobile.permissionGranted : t.mobile.permissionDenied}
            </p>
          </div>
          {!granted && (
            <Button size="sm" variant="primary" disabled={busy} onClick={enableNotifications}>
              {t.mobile.enableNotifications}
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs leading-5 text-text-muted">{t.mobile.permissionHint}</p>
      </section>

      <div className="flex items-center gap-3 border-b border-border-subtle pb-4 text-text-secondary">
        <Volume2 size={17} className="shrink-0" />
        <span className="text-xs">{t.mobile.soundVibration}</span>
        {granted && <CheckCircle2 size={16} className="ml-auto shrink-0 text-cyan" />}
      </div>

      {platform === "android" && (
        <TtsSettings config={notificationConfig} onChange={onNotificationChange} />
      )}

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{t.settings.notifications.autoAddTodo}</p>
          <p className="mt-0.5 text-xs leading-5 text-text-muted">
            {t.settings.notifications.autoAddTodoDesc}
          </p>
        </div>
        <Toggle
          ariaLabel={t.settings.notifications.autoAddTodo}
          checked={todoConfig.auto_add}
          onChange={(enabled) => onTodoChange({ ...todoConfig, auto_add: enabled })}
        />
      </div>
    </div>
  );
}
