import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  ExternalLink,
  LoaderCircle,
  Play,
  Presentation,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import { api } from "@/lib/tauri";
import { cn } from "@/lib/cn";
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

const EVENT_KINDS: EventKind[] = ["stop", "notification", "posttooluse"];
const CHANNELS: Channel[] = ["popup", "sound", "marquee"];
const MATRIX_GRID = "grid grid-cols-[minmax(0,1fr)_56px_56px_56px_112px] items-center gap-2";

export function CliAlertSettings({
  config,
  notification,
  onChange,
  onOpenNotificationAlerts,
}: Props) {
  const t = useI18n();
  const { isMobile } = usePlatform();
  const [sounds, setSounds] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState<EventKind | null>(null);
  const [previewSent, setPreviewSent] = useState<EventKind | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [timeoutInput, setTimeoutInput] = useState(String(config.approval_timeout_secs));
  const [soundEditor, setSoundEditor] = useState<EventKind | null>(null);
  const [expanded, setExpanded] = useState<EventKind | null>(null);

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
  const eventDisabled = (kind: EventKind) =>
    kind === "posttooluse" && !config.approval_timeout_enabled;
  const hasActiveChannel = (kind: EventKind) =>
    config.enabled &&
    !eventDisabled(kind) &&
    CHANNELS.some((channel) => channelEnabled(kind, channel) && globalEnabled(channel));

  const eventMeta = (kind: EventKind) => {
    if (kind === "stop") {
      return {
        title: t.settings.hook.stopEvent,
        eventName: "Stop",
        description: t.settings.hook.stopEventDesc,
        supportNote: undefined,
      };
    }
    if (kind === "notification") {
      return {
        title: t.settings.hook.notificationEvent,
        eventName: "Notification",
        description: t.settings.hook.notificationEventDesc,
        supportNote: t.settings.hook.notificationSupport,
      };
    }
    return {
      title: t.settings.hook.approvalTimeoutSetting,
      eventName: "PreToolUse / PostToolUse",
      description: t.settings.hook.approvalTimeoutDesc,
      supportNote: undefined,
    };
  };

  const channelMeta = (channel: Channel) => {
    if (channel === "popup") return { label: t.settings.hook.popup, icon: Bell };
    if (channel === "sound") return { label: t.settings.hook.sound, icon: Volume2 };
    return { label: t.settings.hook.marquee, icon: Presentation };
  };

  const previewTitle = () => {
    const parts = ["Claude Code"];
    if (config.show_project_name) parts.push(t.settings.hook.previewProject);
    if (config.show_prompt) parts.push(t.settings.hook.previewPrompt);
    return parts.join(" · ");
  };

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
      await api.previewCliAlert(kind, previewTitle(), body);
      setPreviewSent(kind);
      window.setTimeout(() => setPreviewSent((current) => current === kind ? null : current), 2500);
    } catch (error) {
      setPreviewError(`${t.settings.hook.previewFailed}: ${String(error)}`);
    } finally {
      setPreviewing(null);
    }
  };

  const previewButton = (kind: EventKind, iconOnly = false) => {
    const active = hasActiveChannel(kind);
    const label = previewing === kind
      ? t.settings.hook.previewing
      : previewSent === kind
        ? t.settings.hook.previewSent
        : t.settings.hook.testAlert;
    return (
      <Button
        size="sm"
        variant="ghost"
        onClick={() => sendPreview(kind)}
        disabled={previewing !== null || !active}
        title={!active ? t.settings.hook.noActiveChannels : label}
        aria-label={`${eventMeta(kind).title} · ${t.settings.hook.testAlert}`}
        className={iconOnly ? "w-8 px-0" : "whitespace-nowrap px-2"}
      >
        {previewing === kind ? (
          <LoaderCircle size={12} className="animate-spin" />
        ) : previewSent === kind ? (
          <Check size={12} className="text-emerald-700" />
        ) : (
          <Play size={11} />
        )}
        {!iconOnly && label}
      </Button>
    );
  };

  const soundButton = (kind: EventKind) => {
    const enabled = channelEnabled(kind, "sound") && !eventDisabled(kind);
    return (
      <Button
        size="sm"
        variant="ghost"
        disabled={!enabled}
        onClick={() => setSoundEditor(kind)}
        title={t.settings.hook.soundFile}
        aria-label={`${eventMeta(kind).title} · ${t.settings.hook.soundFile}`}
        className="w-8 px-0"
      >
        <Volume2 size={12} />
      </Button>
    );
  };

  const channelToggle = (kind: EventKind, channel: Channel) => {
    const checked = channelEnabled(kind, channel);
    const ariaLabel = `${eventMeta(kind).title} · ${channelMeta(channel).label}`;
    return (
      <Toggle
        checked={checked}
        disabled={eventDisabled(kind)}
        ariaLabel={ariaLabel}
        onChange={(value) => patch({ [CHANNEL_KEYS[kind][channel]]: value })}
      />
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

  const timeoutControl = () => (
    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-text-muted">
      <span>{t.settings.hook.approvalTimeoutAfter}</span>
      <Input
        id="cli-approval-timeout"
        aria-label={t.settings.hook.approvalTimeoutAfter}
        type="number"
        min={5}
        max={3600}
        step={5}
        value={timeoutInput}
        disabled={!config.approval_timeout_enabled}
        onChange={(event) => setTimeoutInput(event.target.value)}
        onBlur={commitTimeout}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
        className="h-7 w-20 px-2 text-xs"
      />
      <span>{t.settings.hook.secondsUnit}</span>
    </div>
  );

  const matrixRow = (kind: EventKind) => {
    const meta = eventMeta(kind);
    return (
      <div key={kind} className={`${MATRIX_GRID} px-3 py-2.5`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-sm font-medium text-text">{meta.title}</h3>
            <span className="font-mono text-[10px] text-text-muted">{meta.eventName}</span>
            {meta.supportNote && (
              <CircleAlert size={12} className="text-text-muted" aria-label={meta.supportNote}>
                <title>{meta.supportNote}</title>
              </CircleAlert>
            )}
            {kind === "posttooluse" && (
              <Toggle
                checked={config.approval_timeout_enabled}
                ariaLabel={t.settings.hook.approvalTimeoutEnable}
                onChange={(value) => patch({ approval_timeout_enabled: value })}
              />
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-4 text-text-muted">{meta.description}</p>
          {kind === "posttooluse" && timeoutControl()}
        </div>
        {CHANNELS.map((channel) => (
          <div key={channel} className="flex justify-center">
            {channelToggle(kind, channel)}
          </div>
        ))}
        <div className="flex items-center justify-end gap-0.5">
          {soundButton(kind)}
          {previewButton(kind)}
        </div>
      </div>
    );
  };

  const mobileCard = (kind: EventKind) => {
    const meta = eventMeta(kind);
    const isExpanded = expanded === kind;
    return (
      <section key={kind} className="rounded-md border border-border-subtle bg-white/60">
        <div className="flex items-center gap-1.5 px-3 py-2.5">
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            aria-expanded={isExpanded}
            onClick={() => setExpanded(isExpanded ? null : kind)}
          >
            <span className="flex items-center gap-2">
              <span className="text-sm font-medium text-text">{meta.title}</span>
              {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </span>
            <span className="mt-1 flex flex-wrap gap-2 text-[11px]">
              {CHANNELS.map((channel) => {
                const active = channelEnabled(kind, channel) && globalEnabled(channel) && !eventDisabled(kind);
                return (
                  <span key={channel} className={active ? "text-accent" : "text-text-muted"}>
                    {channelMeta(channel).label}
                  </span>
                );
              })}
            </span>
          </button>
          {kind === "posttooluse" && (
            <Toggle
              checked={config.approval_timeout_enabled}
              ariaLabel={t.settings.hook.approvalTimeoutEnable}
              onChange={(value) => patch({ approval_timeout_enabled: value })}
            />
          )}
          {previewButton(kind, true)}
        </div>
        {isExpanded && (
          <div className="space-y-3 border-t border-border-subtle px-3 py-3">
            <div>
              <p className="font-mono text-[10px] text-text-muted">{meta.eventName}</p>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">{meta.description}</p>
              {meta.supportNote && (
                <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{meta.supportNote}</p>
              )}
            </div>
            {kind === "posttooluse" && timeoutControl()}
            <div className="space-y-2">
              {CHANNELS.map((channel) => {
                const { label, icon: Icon } = channelMeta(channel);
                return (
                  <div key={channel} className="flex min-h-8 items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm text-text-secondary">
                      <Icon size={13} className="text-text-muted" />
                      {label}
                      {!globalEnabled(channel) && (
                        <span className="text-[10px] text-amber-700">{t.settings.hook.globalOff}</span>
                      )}
                    </span>
                    {channelToggle(kind, channel)}
                  </div>
                );
              })}
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={!channelEnabled(kind, "sound") || eventDisabled(kind)}
              onClick={() => setSoundEditor(kind)}
            >
              <Volume2 size={12} /> {t.settings.hook.soundFile}
            </Button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-3">
      <div className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-3 py-2 text-xs leading-relaxed",
        config.enabled ? "bg-black/[0.025] text-text-muted" : "bg-amber-50 text-amber-800",
      )}>
        <span>{t.settings.hook.alertsApplyAll}</span>
        <span>{config.enabled ? t.settings.hook.globalMasterHint : t.settings.hook.masterDisabledHint}</span>
        <button
          type="button"
          onClick={onOpenNotificationAlerts}
          className="ml-auto inline-flex items-center gap-1 text-accent hover:underline"
        >
          {t.settings.hook.openGlobalAlerts}
          <ExternalLink size={11} />
        </button>
      </div>

      <div>
        <h3 className="text-sm font-medium text-text">{t.settings.hook.eventNotifications}</h3>
        <p className="mt-0.5 text-xs text-text-muted">{t.settings.hook.eventNotificationsDesc}</p>
      </div>

      {previewError && <p role="alert" className="text-xs text-red-600">{previewError}</p>}

      {isMobile ? (
        <div className="space-y-2">{EVENT_KINDS.map(mobileCard)}</div>
      ) : (
        <section className="overflow-x-auto rounded-md border border-border-subtle bg-white/60">
          <div className="min-w-[560px]">
            <div className={`${MATRIX_GRID} border-b border-border-subtle px-3 py-2 text-[11px] font-medium text-text-muted`}>
              <span>{t.settings.hook.events}</span>
              {CHANNELS.map((channel) => (
                <div key={channel} className="text-center">
                  <span>{channelMeta(channel).label}</span>
                  {!globalEnabled(channel) && (
                    <button
                      type="button"
                      onClick={onOpenNotificationAlerts}
                      className="ml-0.5 text-[9px] font-normal text-amber-700 hover:underline"
                    >
                      {t.settings.hook.globalOff}
                    </button>
                  )}
                </div>
              ))}
              <span className="text-left">{t.settings.hook.testAlert}</span>
            </div>
            <div className="divide-y divide-border-subtle">
              {EVENT_KINDS.map(matrixRow)}
            </div>
          </div>
        </section>
      )}

      <section className="rounded-md border border-border-subtle bg-white/60 px-3 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-text">{t.settings.hook.customContent}</h3>
            <p className="mt-0.5 text-[11px] text-text-muted">{t.settings.hook.customContentDesc}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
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
              <div key={key} className="flex items-center gap-2">
                <span className="text-xs text-text-secondary">{label}</span>
                <Toggle checked={checked} ariaLabel={label} onChange={(value) => patch({ [key]: value })} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2.5 rounded-sm bg-black/[0.025] px-2.5 py-2">
          <p className="text-[10px] text-text-muted">{t.settings.hook.contentPreview}</p>
          <p className="mt-0.5 break-words text-xs font-medium leading-relaxed text-text-secondary">{previewTitle()}</p>
        </div>
      </section>

      <div className="flex items-start gap-2 text-[11px] leading-relaxed text-text-muted">
        <CircleAlert size={13} className="mt-0.5 shrink-0" />
        <p>{t.settings.hook.testHint}</p>
      </div>

      {soundEditor && (
        <Dialog
          title={`${eventMeta(soundEditor).title} · ${t.settings.hook.soundFile}`}
          onClose={() => setSoundEditor(null)}
        >
          {(() => {
            const soundFile = String(config[SOUND_KEYS[soundEditor]]);
            return (
              <div className="flex items-center gap-2">
                <Select
                  value={soundFile}
                  aria-label={t.settings.hook.soundFile}
                  onChange={(event) => patch({ [SOUND_KEYS[soundEditor]]: event.target.value })}
                  options={[
                    ...sounds.map((sound) => ({ value: sound, label: sound })),
                    ...(!sounds.includes(soundFile) ? [{ value: soundFile, label: soundFile }] : []),
                  ]}
                  className="min-w-0 flex-1 font-mono text-[11px]"
                />
                <Button size="sm" variant="secondary" onClick={() => api.previewSound(soundFile)}>
                  <Volume2 size={12} /> {t.settings.hook.previewSound}
                </Button>
              </div>
            );
          })()}
        </Dialog>
      )}
    </div>
  );
}
