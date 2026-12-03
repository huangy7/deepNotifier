import { useEffect, useState, type ReactNode } from "react";
import { Bell, CircleAlert, ExternalLink, Play, Presentation, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { api } from "@/lib/tauri";
import type { HookConfig, NotificationConfig } from "@/types";

interface Props {
  config: HookConfig;
  notification: NotificationConfig;
  onChange: (config: HookConfig) => void;
  onOpenNotificationAlerts: () => void;
}

type EventKind = "stop" | "notification" | "posttooluse";
type Channel = "popup" | "sound" | "marquee";

const CHANNEL_KEYS: Record<EventKind, Record<Channel, keyof HookConfig>> = {
  stop: {
    popup: "on_stop_popup",
    sound: "on_stop_sound",
    marquee: "on_stop_marquee",
  },
  notification: {
    popup: "on_notification_popup",
    sound: "on_notification_sound",
    marquee: "on_notification_marquee",
  },
  posttooluse: {
    popup: "approval_timeout_popup_enabled",
    sound: "approval_timeout_sound_enabled",
    marquee: "approval_timeout_marquee_enabled",
  },
};

const SOUND_KEYS: Record<EventKind, keyof HookConfig> = {
  stop: "stop_sound_file",
  notification: "notification_sound_file",
  posttooluse: "approval_timeout_sound_file",
};

function EventCard({
  title,
  eventName,
  description,
  supportNote,
  action,
  children,
  footer,
}: {
  title: string;
  eventName: string;
  description: string;
  supportNote?: string;
  action?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="rounded-md border border-border-subtle bg-white/60 px-3.5 py-3 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium text-text">{title}</h3>
            <span className="rounded-sm bg-black/5 px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
              {eventName}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">{description}</p>
          {supportNote && <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{supportNote}</p>}
        </div>
        {action}
      </div>
      {children}
      {footer}
    </section>
  );
}

export function CliAlertSettings({
  config,
  notification,
  onChange,
  onOpenNotificationAlerts,
}: Props) {
  const t = useI18n();
  const [sounds, setSounds] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState<EventKind | null>(null);
  const [previewSent, setPreviewSent] = useState<EventKind | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [timeoutInput, setTimeoutInput] = useState(String(config.approval_timeout_secs));

  useEffect(() => {
    api.listSounds().then(setSounds).catch(() => {});
  }, []);

  useEffect(() => {
    setTimeoutInput(String(config.approval_timeout_secs));
  }, [config.approval_timeout_secs]);

  const patch = (partial: Partial<HookConfig>) => onChange({ ...config, ...partial });
  const globalEnabled = (channel: Channel) => {
    if (channel === "popup") return notification.tray_enabled;
    if (channel === "sound") return notification.sound_enabled;
    return notification.marquee_enabled;
  };
  const channelEnabled = (kind: EventKind, channel: Channel) =>
    Boolean(config[CHANNEL_KEYS[kind][channel]]);
  const hasActiveChannel = (kind: EventKind) =>
    config.enabled &&
    (["popup", "sound", "marquee"] as Channel[]).some(
      (channel) => channelEnabled(kind, channel) && globalEnabled(channel),
    );

  const previewParts = ["Claude Code"];
  if (config.show_project_name) previewParts.push(t.settings.hook.previewProject);
  if (config.show_prompt) previewParts.push(t.settings.hook.previewPrompt);
  const previewTitle = previewParts.join(" · ");

  const sendPreview = async (kind: EventKind) => {
    setPreviewing(kind);
    setPreviewSent(null);
    setPreviewError(null);
    const body = kind === "stop"
      ? t.settings.hook.previewBodyStop
      : kind === "notification"
        ? t.settings.hook.previewBodyNotification
        : t.settings.hook.previewBodyApproval;
    try {
      await api.previewCliAlert(kind, previewTitle, body);
      setPreviewSent(kind);
      window.setTimeout(() => setPreviewSent((current) => current === kind ? null : current), 2500);
    } catch (error) {
      setPreviewError(`${t.settings.hook.previewFailed}: ${String(error)}`);
    } finally {
      setPreviewing(null);
    }
  };

  const previewFooter = (kind: EventKind) => (
    <div className="flex items-center justify-between border-t border-border-subtle pt-2.5">
      <p className="text-[11px] text-text-muted">
        {previewSent === kind ? t.settings.hook.previewSent : ""}
      </p>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => sendPreview(kind)}
        disabled={previewing !== null || !hasActiveChannel(kind)}
        title={!hasActiveChannel(kind) ? t.settings.hook.noActiveChannels : t.settings.hook.testAlert}
      >
        <Play size={11} />
        {previewing === kind ? t.settings.hook.previewing : t.settings.hook.testAlert}
      </Button>
    </div>
  );

  const renderChannels = (kind: EventKind) => {
    const title = kind === "stop"
      ? t.settings.hook.stopEvent
      : kind === "notification"
        ? t.settings.hook.notificationEvent
        : t.settings.hook.approvalTimeoutSetting;
    const metas = {
      popup: { label: t.settings.hook.popup, icon: Bell },
      sound: { label: t.settings.hook.sound, icon: Volume2 },
      marquee: { label: t.settings.hook.marquee, icon: Presentation },
    };
    const soundFile = String(config[SOUND_KEYS[kind]]);
    return (
      <div className="space-y-2 border-t border-border-subtle pt-2.5">
        {(["popup", "sound", "marquee"] as Channel[]).map((channel) => {
          const { label, icon: Icon } = metas[channel];
          const checked = channelEnabled(kind, channel);
          const ariaLabel = `${title} · ${label}`;
          return (
            <div key={channel}>
              <div className="flex min-h-7 items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => patch({ [CHANNEL_KEYS[kind][channel]]: !checked })}
                  className="flex items-center gap-2 text-left text-sm text-text-secondary hover:text-text"
                  aria-label={ariaLabel}
                >
                  <Icon size={13} className="text-text-muted" />
                  {label}
                </button>
                <div className="flex items-center gap-2">
                  {!globalEnabled(channel) && (
                    <span className="text-[10px] text-amber-700">{t.settings.hook.globalOff}</span>
                  )}
                  <Toggle
                    checked={checked}
                    ariaLabel={ariaLabel}
                    onChange={(value) => patch({ [CHANNEL_KEYS[kind][channel]]: value })}
                  />
                </div>
              </div>
              {channel === "sound" && checked && (
                <div className="ml-5 mt-1 flex flex-wrap items-center gap-2 rounded-sm bg-black/[0.025] px-2.5 py-2">
                  <span className="text-[11px] text-text-muted">{t.settings.hook.soundFile}</span>
                  <select
                    value={soundFile}
                    aria-label={`${ariaLabel} · ${t.settings.hook.soundFile}`}
                    onChange={(event) => patch({ [SOUND_KEYS[kind]]: event.target.value })}
                    className="h-7 min-w-0 flex-1 rounded-sm border border-border-subtle bg-white px-2 font-mono text-[11px] text-text-secondary"
                  >
                    {sounds.map((sound) => <option key={sound} value={sound}>{sound}</option>)}
                    {!sounds.includes(soundFile) && <option value={soundFile}>{soundFile}</option>}
                  </select>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => api.previewSound(soundFile)}
                    title={t.settings.hook.previewSound}
                    aria-label={t.settings.hook.previewSound}
                  >
                    <Volume2 size={12} />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const commitTimeout = () => {
    const parsed = Number(timeoutInput);
    const value = Number.isFinite(parsed) && timeoutInput.trim()
      ? Math.min(3600, Math.max(5, Math.round(parsed)))
      : config.approval_timeout_secs;
    setTimeoutInput(String(value));
    if (value !== config.approval_timeout_secs) patch({ approval_timeout_secs: value });
  };

  return (
    <div className="space-y-4">
      <div className="border-l-2 border-accent/40 pl-3 text-xs leading-relaxed text-text-muted">
        <p>{t.settings.hook.alertsApplyAll}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span>{config.enabled ? t.settings.hook.globalMasterHint : t.settings.hook.masterDisabledHint}</span>
          <button
            type="button"
            onClick={onOpenNotificationAlerts}
            className="inline-flex items-center gap-1 text-accent hover:underline"
          >
            {t.settings.hook.openGlobalAlerts}
            <ExternalLink size={11} />
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-base font-medium text-text">{t.settings.hook.eventNotifications}</h3>
        <p className="mt-0.5 text-xs text-text-muted">{t.settings.hook.eventNotificationsDesc}</p>
      </div>

      {previewError && <p role="alert" className="text-xs text-red-600">{previewError}</p>}

      <EventCard
        title={t.settings.hook.stopEvent}
        eventName="Stop"
        description={t.settings.hook.stopEventDesc}
        footer={previewFooter("stop")}
      >
        {renderChannels("stop")}
      </EventCard>

      <EventCard
        title={t.settings.hook.notificationEvent}
        eventName="Notification"
        description={t.settings.hook.notificationEventDesc}
        supportNote={t.settings.hook.notificationSupport}
        footer={previewFooter("notification")}
      >
        {renderChannels("notification")}
      </EventCard>

      <EventCard
        title={t.settings.hook.approvalTimeoutSetting}
        eventName="PreToolUse / PostToolUse"
        description={t.settings.hook.approvalTimeoutDesc}
        action={
          <Toggle
            checked={config.approval_timeout_enabled}
            ariaLabel={t.settings.hook.approvalTimeoutEnable}
            onChange={(value) => patch({ approval_timeout_enabled: value })}
          />
        }
        footer={config.approval_timeout_enabled ? previewFooter("posttooluse") : undefined}
      >
        {config.approval_timeout_enabled && (
          <>
            <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-2.5">
              <label htmlFor="cli-approval-timeout" className="text-sm text-text-secondary">
                {t.settings.hook.approvalTimeoutAfter}
              </label>
              <div className="relative w-32">
                <Input
                  id="cli-approval-timeout"
                  type="number"
                  min={5}
                  max={3600}
                  step={5}
                  value={timeoutInput}
                  onChange={(event) => setTimeoutInput(event.target.value)}
                  onBlur={commitTimeout}
                  onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                  className="pr-10"
                />
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-text-muted">
                  {t.settings.hook.secondsUnit}
                </span>
              </div>
            </div>
            {renderChannels("posttooluse")}
          </>
        )}
      </EventCard>

      <section className="space-y-3 border-t border-border-subtle pt-4">
        <div>
          <h3 className="text-base font-medium text-text">{t.settings.hook.customContent}</h3>
          <p className="mt-0.5 text-xs text-text-muted">{t.settings.hook.customContentDesc}</p>
        </div>
        {[
          {
            label: t.settings.hook.showProjectName,
            checked: config.show_project_name,
            key: "show_project_name" as const,
          },
          {
            label: t.settings.hook.showPrompt,
            checked: config.show_prompt,
            key: "show_prompt" as const,
          },
        ].map(({ label, checked, key }) => (
          <div key={key} className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => patch({ [key]: !checked })}
              className="text-left text-sm text-text-secondary hover:text-text"
            >
              {label}
            </button>
            <Toggle checked={checked} ariaLabel={label} onChange={(value) => patch({ [key]: value })} />
          </div>
        ))}
        <div className="rounded-md border border-border-subtle bg-black/[0.025] px-3 py-2.5">
          <p className="text-[11px] text-text-muted">{t.settings.hook.contentPreview}</p>
          <p className="mt-1 break-words text-xs font-medium leading-relaxed text-text-secondary">{previewTitle}</p>
        </div>
      </section>

      <div className="flex items-start gap-2 text-[11px] leading-relaxed text-text-muted">
        <CircleAlert size={13} className="mt-0.5 shrink-0" />
        <p>{t.settings.hook.testHint}</p>
      </div>
    </div>
  );
}
