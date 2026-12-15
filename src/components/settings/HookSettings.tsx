import { useState, useEffect } from "react";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/cn";
import { api, onEvent } from "@/lib/tauri";
import { Bell, RefreshCw, Terminal, TriangleAlert } from "lucide-react";
import { CLI_ICON_MAP } from "./cliIcons";
import { CliAlertSettings } from "./CliAlertSettings";
import type { HookConfig, CliToolConfig, HookInstallResult, HookStatus, NotificationConfig } from "@/types";

interface Props {
  config: HookConfig;
  notification: NotificationConfig;
  highlightCliIds: string;
  onChange: (config: HookConfig) => void;
  onOpenNotificationAlerts: () => void;
}

const CLI_VENDORS: Record<string, string> = {
  claude: "Anthropic",
  codex: "OpenAI",
  opencode: "SST",
  gemini: "Google",
  antigravity: "Google",
  kiro: "Amazon",
  codebuddy: "Tencent",
  workbuddy: "Tencent",
  qoder: "QoderAI",
  kimi: "Moonshot AI",
  deepseek: "DeepSeek",
};

export function HookSettings({ config, notification, highlightCliIds, onChange, onOpenNotificationAlerts }: Props) {
  const t = useI18n();
  const highlighted = highlightCliIds.split(",").filter(Boolean);
  const [results, setResults] = useState<HookInstallResult[] | null>(null);
  const [restartAction, setRestartAction] = useState<{ cliId: string; operation: "install" | "uninstall" } | null>(null);
  // Which action is running: "all" | "uninstall-all" | "install:<id>" | "uninstall:<id>"
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [cliStatuses, setCliStatuses] = useState<Record<string, boolean>>({});
  const [hookStatuses, setHookStatuses] = useState<Record<string, HookStatus>>({});
  const [activeTab, setActiveTab] = useState<"access" | "alerts">("access");

  // Live step updates from the backend (dsh bridge install runs pnpm/npx
  // subprocesses that can take minutes).
  useEffect(() => {
    const unlisten = onEvent<{ cli_id: string; message: string }>(
      "hook-install-progress",
      (e) => setProgress(e.message),
    );
    return () => { unlisten.then((fn) => fn()); };
  }, []);

  const refreshCliStatus = async () => {
    setRefreshing(true);
    try {
      const statuses = await api.checkCliStatus();
      const cliMap: Record<string, boolean> = {};
      const hookMap: Record<string, HookStatus> = {};
      for (const s of statuses) {
        cliMap[s.cli_id] = s.cli_installed;
        hookMap[s.cli_id] = s.hook_installed;
      }
      setCliStatuses(cliMap);
      setHookStatuses(hookMap);
    } catch { /* ignore */ } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    refreshCliStatus();
  }, [config.enabled]);

  useEffect(() => {
    const first = highlighted[0];
    if (!first) return;
    setActiveTab("access");
    const frame = requestAnimationFrame(() => {
      document.getElementById(`cli-hook-${first}`)?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightCliIds]);

  const patchTool = (id: string, partial: Partial<CliToolConfig>) => {
    onChange({
      ...config,
      cli_tools: config.cli_tools.map((t) =>
        t.id === id ? { ...t, ...partial } : t,
      ),
    });
  };

  const handleInstall = async () => {
    if (!window.confirm(t.settings.hook.installAllConfirm)) return;
    setBusy("all");
    setResults(null);
    setRestartAction(null);
    setProgress(null);
    try {
      const selectedIds = config.cli_tools.filter((tool) => tool.enabled).map((tool) => tool.id);
      const res = await api.installHooks(selectedIds);
      setResults(res);
      const restart = res.find((r) => r.success && (r.cli_id === "deepseek" || r.cli_id === "workbuddy" || r.cli_id === "antigravity"));
      if (restart) setRestartAction({ cliId: restart.cli_id, operation: "install" });
      const updated = await api.getConfig();
      onChange({ ...updated.hook });
      refreshCliStatus();
    } catch (e) {
      setResults([{ cli_id: "", success: false, message: String(e), config_path: "", events_injected: [] }]);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const handleInstallOne = async (id: string) => {
    patchTool(id, { enabled: true });
    setBusy(`install:${id}`);
    setResults(null);
    setRestartAction(null);
    setProgress(null);
    try {
      const res = await api.installHooks([id]);
      setResults(res);
      const restart = res.find((r) => r.success && (r.cli_id === "deepseek" || r.cli_id === "workbuddy" || r.cli_id === "antigravity"));
      if (restart) setRestartAction({ cliId: restart.cli_id, operation: "install" });
      const updated = await api.getConfig();
      onChange({ ...updated.hook });
      refreshCliStatus();
    } catch (e) {
      setResults([{ cli_id: id, success: false, message: String(e), config_path: "", events_injected: [] }]);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const handleUninstall = async (cliIds?: string[]) => {
    setBusy(cliIds?.length === 1 ? `uninstall:${cliIds[0]}` : "uninstall-all");
    setResults(null);
    setRestartAction(null);
    setProgress(null);
    try {
      const res = await api.uninstallHooks(cliIds);
      setResults(res);
      const restart = res.find((r) => r.success && (r.cli_id === "deepseek" || r.cli_id === "workbuddy" || r.cli_id === "antigravity"));
      if (restart) setRestartAction({ cliId: restart.cli_id, operation: "uninstall" });
      const updated = await api.getConfig();
      onChange({ ...updated.hook });
      refreshCliStatus();
    } catch (e) {
      setResults([{ cli_id: "", success: false, message: String(e), config_path: "", events_injected: [] }]);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Master Enable */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-text">{t.settings.hook.enable}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.hook.enableDesc}</p>
        </div>
        <Toggle
          checked={config.enabled}
          ariaLabel={t.settings.hook.enable}
          onChange={(v) => onChange({ ...config, enabled: v })}
        />
      </div>

      <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-md bg-black/5 p-1" role="tablist">
        {[
          { id: "access" as const, label: t.settings.hook.accessTab, icon: Terminal },
          { id: "alerts" as const, label: t.settings.hook.alertsTab, icon: Bell },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={cn(
              "flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs transition-colors",
              activeTab === id ? "bg-white text-text shadow-sm" : "text-text-secondary hover:text-text",
            )}
          >
            <Icon size={13} className={activeTab === id ? "text-accent" : "text-text-muted"} />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "alerts" ? (
        <CliAlertSettings
          config={config}
          notification={notification}
          onChange={onChange}
          onOpenNotificationAlerts={onOpenNotificationAlerts}
        />
      ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-base font-medium text-text">
                {t.settings.hook.cliTools}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleInstall}
                  disabled={busy !== null || !config.cli_tools.some((tool) => tool.enabled)}
                  className="px-3 py-1.5 text-xs bg-accent text-white rounded-sm hover:bg-accent/90 disabled:opacity-50"
                >
                  {busy === "all" ? t.settings.hook.installing : t.settings.hook.installAll}
                </button>
                <button
                  onClick={() => { if (window.confirm(t.settings.hook.uninstallAllConfirm)) handleUninstall(); }}
                  disabled={busy !== null}
                  className="px-3 py-1.5 text-xs border border-red/15 text-red rounded-sm hover:bg-red/5 disabled:opacity-50"
                >
                  {busy === "uninstall-all" ? t.settings.hook.uninstalling : t.settings.hook.uninstallAll}
                </button>
                <button
                  onClick={refreshCliStatus}
                  disabled={refreshing}
                  title={t.settings.hook.refresh}
                  aria-label={t.settings.hook.refresh}
                  className="p-1.5 text-text-muted hover:text-text rounded-sm hover:bg-bg-overlay disabled:opacity-50"
                >
                  <RefreshCw size={13} className={refreshing ? "animate-spin" : undefined} />
                </button>
              </div>
            </div>

            {refreshing && (
              <div
                className="flex items-center gap-2 rounded-sm border border-accent/30 bg-accent-dim px-2.5 py-1.5 text-xs text-text-secondary"
                role="status"
                aria-live="polite"
              >
                <RefreshCw size={13} className="shrink-0 animate-spin text-accent" />
                <span>{t.settings.hook.refreshingStatus}</span>
              </div>
            )}

            {/* Live progress while an install/uninstall is running */}
            {busy !== null && (
              <div className="flex items-center gap-2 text-xs text-text-secondary px-2.5 py-1.5 rounded-sm border border-accent/30 bg-accent-dim">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-50" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
                </span>
                <span className="truncate">
                  {progress ?? (busy.startsWith("uninstall") ? t.settings.hook.uninstalling : t.settings.hook.installing)}
                </span>
              </div>
            )}

            {restartAction && (
              <div className="flex items-start gap-2 text-xs px-2.5 py-2 rounded-sm border border-amber-200 bg-amber-50 text-amber-800" role="status">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <p>
                  {restartAction.cliId === "antigravity"
                    ? restartAction.operation === "install"
                      ? t.settings.hook.antigravityRestartAfterInstall
                      : t.settings.hook.antigravityRestartAfterUninstall
                    : restartAction.cliId === "workbuddy"
                      ? restartAction.operation === "install"
                        ? t.settings.hook.workbuddyRestartAfterInstall
                        : t.settings.hook.workbuddyRestartAfterUninstall
                      : restartAction.operation === "install"
                        ? t.settings.hook.dshRestartAfterInstall
                        : t.settings.hook.dshRestartAfterUninstall}
                </p>
              </div>
            )}

            {/* Install Results */}
            {results && (
              <div className="space-y-1">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className={cn(
                      "text-xs px-2.5 py-1.5 rounded-sm border",
                      r.success ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800",
                    )}
                  >
                    <span className="font-medium">{r.cli_id}</span>: {r.message}
                    {r.events_injected.length > 0 && (
                      <span className="text-text-muted"> — {r.events_injected.join(", ")}</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {config.cli_tools.map((tool) => {
              const cliInstalled = cliStatuses[tool.id] === true;
              const hookStatus = hookStatuses[tool.id] ?? tool.install_status;
              const hookInstalled = hookStatus === "Installed";
              const hasError = typeof hookStatus === "object";
              return (
                <div
                  key={tool.id}
                  id={`cli-hook-${tool.id}`}
                  className={cn(
                    "border rounded-sm bg-white/60 hover:bg-white transition-colors",
                    highlighted.includes(tool.id)
                      ? "border-accent ring-2 ring-accent/20 bg-accent-dim"
                      : "border-border-subtle",
                  )}
                >
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label={tool.name}
                      checked={tool.enabled}
                      disabled={busy !== null}
                      onChange={(event) => patchTool(tool.id, { enabled: event.target.checked })}
                      className="h-3.5 w-3.5 shrink-0 accent-accent"
                    />
                    <span className="flex-shrink-0">
                      {(() => {
                        const Icon = CLI_ICON_MAP[tool.id];
                        return Icon ? <Icon size={20} /> : <Terminal size={16} />;
                      })()}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{tool.name}</p>
                      <p className="text-[10px] text-text-muted truncate">
                        {CLI_VENDORS[tool.id] || tool.id}
                      </p>
                    </div>
                    <span className="flex items-center gap-2 text-[10px] whitespace-nowrap">
                      <span className={cn(
                        "px-1.5 py-0.5 rounded-sm",
                        cliInstalled ? "text-green-600 bg-green-50" : "text-text-muted/50 bg-gray-50",
                      )}>
                        {cliInstalled ? t.settings.hook.cliInstalled : t.settings.hook.cliNotInstalled}
                      </span>
                      <span className={cn(
                        "px-1.5 py-0.5 rounded-sm",
                        hookInstalled ? "text-green-600 bg-green-50"
                          : hasError ? "text-red-500 bg-red-50"
                            : "text-text-muted/50 bg-gray-50",
                      )}>
                        {hookInstalled ? t.settings.hook.hookInstalled
                          : hasError ? t.settings.hook.hookError : t.settings.hook.hookNotInstalled}
                      </span>
                    </span>
                    <button
                      onClick={() => hookInstalled ? handleUninstall([tool.id]) : handleInstallOne(tool.id)}
                      disabled={busy !== null || (!hookInstalled && !cliInstalled)}
                      className={cn(
                        "min-w-14 px-2.5 py-1 text-xs rounded-sm disabled:opacity-40",
                        hookInstalled
                          ? "border border-red/15 text-red hover:bg-red/5"
                          : "bg-accent text-white hover:bg-accent/90",
                      )}
                    >
                      {busy === `install:${tool.id}` ? t.settings.hook.installing
                        : busy === `uninstall:${tool.id}` ? t.settings.hook.uninstalling
                          : hookInstalled ? t.settings.hook.uninstall
                            : hasError ? t.settings.hook.retry : t.settings.hook.install}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
      )}
    </div>
  );
}
