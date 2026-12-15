import { useEffect } from "react";
import {
  Github,
  Gitlab,
  Clock,
  Timer,
  Radio,
  Terminal,
  ArrowUpRight,
  AlertTriangle,
  Info,
  AlertCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";
import type { NotificationEvent, NotificationSource } from "@/types";

function getSourceLabel(source: NotificationSource) {
  if (source === "GitHub") return "GitHub";
  if (source === "GitLab") return "GitLab";
  if (source === "Bitbucket") return "Bitbucket";
  if (source === "Custom") return "Custom";
  if (source === "Timer") return "Timer";
  if (source === "Pomodoro") return "Pomodoro";
  if (source === "System") return "System";
  if (typeof source === "object" && "Poll" in source)
    return source.Poll.endpoint_name;
  if (typeof source === "object" && "Hook" in source)
    return source.Hook.cli_name;
  return "Unknown";
}

function SourceIcon({ source }: { source: NotificationSource }) {
  const cls = "shrink-0";
  if (source === "GitHub") return <Github size={14} className={cls} />;
  if (source === "GitLab") return <Gitlab size={14} className={cls} />;
  if (source === "Bitbucket") return <Radio size={14} className={cls} />;
  if (source === "Custom") return <Radio size={14} className={cls} />;
  if (source === "Timer") return <Clock size={14} className={cls} />;
  if (source === "Pomodoro") return <Timer size={14} className={cls} />;
  if (source === "System") return <Radio size={14} className={cls} />;
  if (typeof source === "object" && "Hook" in source) return <Terminal size={14} className={cls} />;
  return <Radio size={14} className={cls} />;
}

const severityStyles = {
  Info: {
    border: "border-l-[#00875A]",
    bg: "bg-cyan-dim",
    icon: "text-cyan",
  },
  Warning: {
    border: "border-l-[#FF8B00]",
    bg: "bg-orange-50",
    icon: "text-orange-600",
  },
  Critical: {
    border: "border-l-red",
    bg: "bg-red-dim",
    icon: "text-red",
  },
} as const;

function SeverityBadge({ severity }: { severity: NotificationEvent["severity"] }) {
  const t = useI18n();
  const icons = { Info: Info, Warning: AlertTriangle, Critical: AlertCircle };
  const Icon = icons[severity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[10px] font-medium",
        severityStyles[severity].icon,
      )}
    >
      <Icon size={10} />
      {t.notification[severity.toLowerCase() as keyof typeof t.notification] || severity}
    </span>
  );
}

function PopupStateBadge({ event }: { event: NotificationEvent }) {
  const t = useI18n();
  const state = event.device_state;
  if (!state?.popup_shown) return null;
  const viewed = Boolean(state.opened_at);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-medium",
        viewed ? "bg-cyan-dim text-cyan" : "bg-bg-layer text-text-muted",
      )}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {viewed ? t.notification.popupViewed : t.notification.popupUnclicked}
    </span>
  );
}

function formatTimestamp(ts: string) {
  const t = useI18n();
  const date = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return t.notification.justNow;
  if (diffMins < 60) return `${diffMins}${t.notification.mAgo}`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}${t.notification.hAgo}`;
  return date.toLocaleDateString();
}

export function NotificationItem({
  event,
  isNew,
  onOpen,
}: {
  event: NotificationEvent;
  isNew?: boolean;
  onOpen?: (event: NotificationEvent) => void;
}) {
  const s = severityStyles[event.severity];

  return (
    <div
      className={cn(
        "bg-white border border-border-subtle border-l-2 rounded-sm px-3 py-2.5 transition-all duration-300 group shadow-sm",
        s.border,
        s.bg,
        isNew && "animate-slide-up",
        onOpen && "cursor-pointer active:bg-bg-layer",
      )}
      onClick={onOpen ? () => onOpen(event) : undefined}
      onKeyDown={onOpen ? (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(event);
        }
      } : undefined}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
    >
      <div className="flex items-start gap-2.5">
        <div className={cn("mt-0.5", s.icon)}>
          <SourceIcon source={event.source} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-text truncate">
              {event.title}
            </span>
            <SeverityBadge severity={event.severity} />
            <PopupStateBadge event={event} />
          </div>
          <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">
            {event.body}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[10px] font-mono text-text-muted">
              {getSourceLabel(event.source)}
            </span>
            <span className="text-[10px] text-text-muted/70">
              {formatTimestamp(event.timestamp)}
            </span>
            {event.url && (
              <a
                href={event.url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto text-text-muted hover:text-accent transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <ArrowUpRight size={12} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationDetailDialog({
  event,
  onClose,
  isMobile = false,
}: {
  event: NotificationEvent;
  onClose: () => void;
  isMobile?: boolean;
}) {
  const t = useI18n();

  useEffect(() => {
    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      className={cn(
        "relative flex max-h-[85dvh] w-full flex-col bg-white p-5",
        isMobile
          ? "rounded-t-xl px-4 pb-6 pt-3"
          : "max-w-[560px] rounded-lg border border-border-subtle",
      )}
      style={isMobile ? { paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" } : undefined}
    >
      {isMobile && <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-border-default" />}
      <header className="shrink-0">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <SeverityBadge severity={event.severity} />
            <h2 className="mt-2 break-words text-lg font-semibold leading-7 text-text">
              {event.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.mobile.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted outline-none hover:bg-bg-layer focus-visible:ring-2 focus-visible:ring-accent active:bg-bg-layer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
          <span>{getSourceLabel(event.source)}</span>
          <time>{new Date(event.timestamp).toLocaleString()}</time>
        </div>
      </header>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-border-subtle pt-4">
        <p className="select-text whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary">
          {event.body || t.mobile.noBody}
        </p>
      </div>

      <footer className="mt-5 flex shrink-0 flex-wrap justify-end gap-2 border-t border-border-subtle pt-4">
        {event.url && (
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center justify-center gap-2 rounded-sm bg-accent px-4 text-sm font-medium text-white shadow-sm hover:bg-[#0065ff]"
          >
            {t.mobile.openLink}
            <ArrowUpRight size={15} />
          </a>
        )}
        <Button
          type="button"
          variant={event.url ? "secondary" : "primary"}
          onClick={onClose}
          className="min-w-20"
        >
          {t.mobile.close}
        </Button>
      </footer>
    </section>
  );
}

export function NotificationDetailSheet({
  event,
  onClose,
}: {
  event: NotificationEvent;
  onClose: () => void;
}) {
  const t = useI18n();
  const { isMobile } = usePlatform();

  return (
    <div className={cn(
      "fixed inset-0 z-50 flex justify-center",
      isMobile ? "items-end" : "items-center p-5",
    )}>
      <button
        type="button"
        aria-label={t.mobile.close}
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <NotificationDetailDialog event={event} onClose={onClose} isMobile={isMobile} />
    </div>
  );
}
