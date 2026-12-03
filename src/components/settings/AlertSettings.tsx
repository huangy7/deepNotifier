import { useState } from "react";
import { Bell, Presentation, Volume2 } from "lucide-react";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/cn";
import { Toggle } from "@/components/ui/Toggle";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { MarqueeSettings } from "@/components/settings/MarqueeSettings";
import type { MarqueeConfig, NotificationConfig } from "@/types";

interface Props {
  config: NotificationConfig;
  marqueeConfig: MarqueeConfig;
  onChange: (config: NotificationConfig) => void;
  onMarqueeChange: (config: MarqueeConfig) => void;
}

type AlertTab = "popup" | "sound" | "marquee";

export function AlertSettings({
  config,
  marqueeConfig,
  onChange,
  onMarqueeChange,
}: Props) {
  const t = useI18n();
  const [activeTab, setActiveTab] = useState<AlertTab>("popup");
  const tabs = [
    { id: "popup" as const, label: t.settings.notifications.popupTab, icon: Bell },
    { id: "sound" as const, label: t.settings.notifications.soundTab, icon: Volume2 },
    { id: "marquee" as const, label: t.settings.notifications.marquee, icon: Presentation },
  ];

  return (
    <div className="space-y-4">
      <div
        className="flex w-fit max-w-full flex-wrap gap-1 rounded-md bg-black/5 p-1"
        role="tablist"
        aria-label={t.settings.sections.notifications}
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={cn(
              "flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs transition-colors",
              activeTab === id
                ? "bg-white text-text shadow-sm"
                : "text-text-secondary hover:text-text",
            )}
          >
            <Icon size={13} className={activeTab === id ? "text-accent" : "text-text-muted"} />
            {label}
          </button>
        ))}
      </div>

      <p className="text-xs text-text-muted leading-relaxed border-l-2 border-accent/40 pl-2.5">
        {t.settings.notifications.cliHookHint}
      </p>

      <div role="tabpanel" className="min-w-0 pt-2">
        {activeTab !== "marquee" ? (
          <NotificationSettings config={config} onChange={onChange} view={activeTab} />
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4">
              <div>
                <p className="text-sm font-medium">{t.settings.notifications.marquee}</p>
                <p className="text-xs text-text-muted mt-0.5">
                  {t.settings.notifications.marqueeDesc}
                </p>
              </div>
              <Toggle
                checked={config.marquee_enabled}
                onChange={(enabled) => onChange({ ...config, marquee_enabled: enabled })}
              />
            </div>
            <MarqueeSettings config={marqueeConfig} onChange={onMarqueeChange} />
          </div>
        )}
      </div>
    </div>
  );
}
