import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Server, Webhook } from "lucide-react";
import { cn } from "@/lib/cn";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import { WebhookSettings } from "@/components/settings/WebhookSettings";
import { ServerSettings } from "@/components/settings/ServerSettings";
import type { ServerConfig, WebhookConfig } from "@/types";

interface Props {
  webhookConfig: WebhookConfig;
  serverConfig: ServerConfig;
  onWebhookChange: (config: WebhookConfig) => void;
  onServerChange: (config: ServerConfig) => void;
}

type SubscriptionTab = "webhook" | "websocket";

export function SubscriptionSettings({
  webhookConfig,
  serverConfig,
  onWebhookChange,
  onServerChange,
}: Props) {
  const t = useI18n();
  const { isMobile } = usePlatform();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<SubscriptionTab>("webhook");

  useEffect(() => {
    if (searchParams.has("server")) setActiveTab("websocket");
  }, [searchParams]);

  const tabs = [
    { id: "webhook" as const, label: t.settings.subscription.localWebhook, icon: Webhook },
    { id: "websocket" as const, label: t.settings.subscription.remoteWebSocket, icon: Server },
  ];

  if (isMobile) {
    return (
      <div className="space-y-4">
        <p className="text-xs leading-5 text-text-muted">
          {t.settings.subscription.remoteWebSocketDesc}
        </p>
        <ServerSettings config={serverConfig} onChange={onServerChange} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-text-muted">{t.settings.subscription.description}</p>

      <div
        className="flex w-fit max-w-full flex-wrap gap-1 rounded-md bg-black/5 p-1"
        role="tablist"
        aria-label={t.settings.sections.subscription}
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

      <p className="text-xs text-text-muted">
        {activeTab === "webhook"
          ? t.settings.subscription.localWebhookDesc
          : t.settings.subscription.remoteWebSocketDesc}
      </p>

      <div role="tabpanel" className="min-w-0 pt-2">
        {activeTab === "webhook" ? (
          <WebhookSettings config={webhookConfig} onChange={onWebhookChange} />
        ) : (
          <ServerSettings config={serverConfig} onChange={onServerChange} />
        )}
      </div>
    </div>
  );
}
