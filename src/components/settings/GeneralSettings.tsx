import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import type { GeneralConfig, NotificationConfig } from "@/types";

interface Props {
  config: GeneralConfig;
  notificationConfig: NotificationConfig;
  onChange: (config: GeneralConfig) => void;
  onNotificationChange: (config: NotificationConfig) => void;
}

export function GeneralSettings({ config, notificationConfig, onChange, onNotificationChange }: Props) {
  const t = useI18n();
  const { isMobile } = usePlatform();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.general.language}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.general.languageDesc}</p>
        </div>
        <Select
          value={config.language}
          onChange={(e) => onChange({ ...config, language: e.target.value })}
          options={[
            { value: "en", label: "English" },
            { value: "zh", label: "中文" },
          ]}
          className="w-28"
        />
      </div>

      {!isMobile && (
        <>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.general.runOnStartup}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.general.runOnStartupDesc}</p>
        </div>
        <Toggle checked={config.run_on_startup} onChange={(v) => onChange({ ...config, run_on_startup: v })} />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.general.minimizeToTray}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.general.minimizeToTrayDesc}</p>
        </div>
        <Toggle checked={config.minimize_to_tray} onChange={(v) => onChange({ ...config, minimize_to_tray: v })} />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.general.closeToTray}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.general.closeToTrayDesc}</p>
        </div>
        <Toggle checked={config.close_to_tray} onChange={(v) => onChange({ ...config, close_to_tray: v })} />
      </div>
        </>
      )}

      <div className="flex items-center justify-between border-t border-border-subtle pt-4">
        <div>
          <p className="text-sm font-medium">{t.settings.notifications.maxHistory}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.notifications.maxHistoryDesc}</p>
        </div>
        <Input
          type="number"
          min={1}
          value={notificationConfig.max_history}
          onChange={(e) => onNotificationChange({
            ...notificationConfig,
            max_history: Math.max(1, Number(e.target.value) || 500),
          })}
          className="w-24"
        />
      </div>
    </div>
  );
}
