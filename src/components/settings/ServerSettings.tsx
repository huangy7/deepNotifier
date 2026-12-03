import { useState, useEffect, useCallback, useRef } from "react";
import { Save, Plug, Unplug, Trash2, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { ServerCodeSnippet } from "@/components/settings/ServerCodeSnippet";
import { useI18n } from "@/i18n";
import { useConfig } from "@/hooks/useConfig";
import { usePlatform } from "@/hooks/usePlatform";
import { api, onEvent } from "@/lib/tauri";
import { cn } from "@/lib/cn";
import {
  isPermissionGranted,
  requestPermission,
} from "@tauri-apps/plugin-notification";
import type { ServerAuthMethod, ServerConfig, ServerStatus } from "@/types";

interface Props {
  config: ServerConfig;
  onChange: (config: ServerConfig) => void;
}

const stateDot: Record<ServerStatus["state"], string> = {
  offline: "bg-border-strong",
  connecting: "bg-amber-400",
  online: "bg-cyan",
};

export function ServerSettings({ config, onChange }: Props) {
  const t = useI18n();
  const { isMobile } = usePlatform();
  const { reload } = useConfig();
  const [url, setUrl] = useState(config.server_url);
  const [authMethod, setAuthMethod] = useState<ServerAuthMethod>(config.auth_method);
  const [token, setToken] = useState(config.api_token);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const urlTouched = useRef(false);
  const tokenTouched = useRef(false);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmUnregister, setConfirmUnregister] = useState(false);

  const ensureNotifyPermission = useCallback(async () => {
    if (!isMobile) return;
    try {
      if (!(await isPermissionGranted())) {
        await requestPermission();
      }
    } catch {
      // plugin unavailable on this platform — ignore
    }
  }, [isMobile]);

  useEffect(() => {
    if (!urlTouched.current) setUrl(config.server_url);
    if (!tokenTouched.current) setToken(config.api_token);
    setAuthMethod(config.auth_method);
  }, [config.server_url, config.api_token, config.auth_method]);

  useEffect(() => {
    api.getMobileServerStatus().then(setStatus).catch(() => {});
    reload();
    const unlisten = onEvent<ServerStatus>("server-status", (s) => {
      setStatus(s);
      if (s.state === "online") ensureNotifyPermission();
    });
    return () => { unlisten.then((fn) => fn()).catch(() => {}); };
  }, [ensureNotifyPermission, reload]);

  const handleStartConnect = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const method = await api.mobileServerConnect(url.trim());
      if (method) {
        setAuthMethod(method);
        setAuthOpen(true);
      }
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleAuthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      await api.mobileServerRegister(
        url.trim(),
        authMethod,
        authMethod === "token" ? token.trim() : "",
        authMethod === "basic" ? username.trim() : "",
        authMethod === "basic" ? password : "",
      );
      await ensureNotifyPermission();
      await api.mobileServerConnect();
      await reload();
      urlTouched.current = false;
      tokenTouched.current = false;
      setPassword("");
      setAuthOpen(false);
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleConnect = async () => {
    if (!status) return;
    setBusy(true);
    setActionError(null);
    try {
      if (status.state === "online" || status.state === "connecting") {
        await api.mobileServerDisconnect();
      } else {
        await api.mobileServerConnect();
      }
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleUnregister = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await api.mobileServerUnregister();
      await reload();
      urlTouched.current = false;
      tokenTouched.current = false;
      setPassword("");
    } catch (e) {
      setActionError(String(e));
    } finally {
      setBusy(false);
      setConfirmUnregister(false);
    }
  };

  const state = status?.state ?? "offline";
  const deviceId = status?.device_id || config.device_id;
  const connected = state === "online" || state === "connecting";
  const connectedUsername = status?.username || config.username;
  const connectedDisplayName = status?.display_name || config.display_name;
  const credentialsReady = authMethod === "token"
    ? !!token.trim()
    : !!username.trim() && !!password;
  const stateLabel = {
    offline: t.settings.server.stateOffline,
    connecting: t.settings.server.stateConnecting,
    online: t.settings.server.stateOnline,
  }[state];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-stretch">
        <div>
          <p className="text-sm font-medium">{t.settings.server.serverUrl}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.server.serverUrlDesc}</p>
        </div>
        <Input
          value={url}
          onChange={(e) => {
            urlTouched.current = true;
            setUrl(e.target.value);
          }}
          placeholder={t.settings.server.serverUrlPlaceholder}
          className="w-64 max-w-[50%] font-mono text-xs max-sm:w-full max-sm:max-w-full"
        />
      </div>

      {isMobile && (
        <p className="rounded-md bg-accent-dim px-3 py-2 text-xs leading-5 text-text-secondary">
          {t.mobile.foregroundOnly}
        </p>
      )}

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.server.autoConnect}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.server.autoConnectDesc}</p>
        </div>
        <Toggle
          checked={config.auto_connect}
          onChange={(v) => onChange({ ...config, auto_connect: v })}
        />
      </div>

      <div className="border-t border-border-subtle pt-4 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className={cn("w-2 h-2 rounded-full", stateDot[state])} />
          <span className="text-sm font-medium">{stateLabel}</span>
          {status?.server_url && (
            <code className="text-[11px] font-mono text-text-muted bg-black/5 rounded-sm px-1.5 py-0.5 truncate">
              {status.server_url}
            </code>
          )}
        </div>
        {connectedUsername && (
          <p className="text-xs text-text-muted">
            {t.settings.server.username}: <span>{connectedUsername}</span>
          </p>
        )}
        {connectedDisplayName && (
          <p className="text-xs text-text-muted">
            {t.settings.server.displayName}: <span>{connectedDisplayName}</span>
          </p>
        )}
        <p className="text-xs text-text-muted">
          {t.settings.server.deviceId}:{" "}
          <span className="font-mono">{deviceId || t.settings.server.notRegistered}</span>
        </p>
        {(status?.last_error || (actionError && !authOpen)) && (
          <p className="text-xs text-red break-words">
            {status?.last_error ?? actionError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
        <Button
          size="sm"
          variant="primary"
          disabled={busy || !url.trim()}
          onClick={handleStartConnect}
        >
          <Save size={12} /> {t.settings.server.saveRegister}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !deviceId}
          onClick={handleToggleConnect}
        >
          {connected ? <Unplug size={12} /> : <Plug size={12} />}
          {connected ? t.settings.server.disconnect : t.settings.server.connect}
        </Button>
        {confirmUnregister ? (
          <>
            <span className="text-xs text-text-muted">
              {t.settings.server.unregisterConfirm}
            </span>
            <Button size="sm" variant="danger" disabled={busy} onClick={handleUnregister}>
              <AlertTriangle size={12} /> {t.settings.server.unregister}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-text-muted hover:text-text"
              onClick={() => setConfirmUnregister(false)}
            >
              {t.settings.poll.cancel}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className="text-text-muted hover:text-red"
            disabled={busy || !deviceId}
            onClick={() => setConfirmUnregister(true)}
          >
            <Trash2 size={12} /> {t.settings.server.unregister}
          </Button>
        )}
      </div>

      {!isMobile && (
        <div className="border-t border-border-subtle pt-4 space-y-3">
          <div>
            <p className="text-sm font-medium">{t.settings.server.demoTitle}</p>
            <p className="text-xs text-text-muted mt-0.5">{t.settings.server.demoDesc}</p>
          </div>
          <ServerCodeSnippet label={t.settings.server.demoExample} />
        </div>
      )}

      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center max-sm:items-end">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => { if (!busy) setAuthOpen(false); }}
          />
          <form
            onSubmit={handleAuthenticate}
            className="relative bg-bg-base border border-border-default rounded-lg shadow-lg w-[420px] max-w-[calc(100vw-32px)] p-5 space-y-4 max-sm:w-full max-sm:max-w-full max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div>
              <p className="text-sm font-semibold">
                {t.settings.server.authTitle} · {authMethod === "token" ? t.settings.server.authToken : t.settings.server.authBasic}
              </p>
              <p className="text-xs text-text-muted mt-1">{t.settings.server.authDesc}</p>
            </div>

            {authMethod === "token" ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">{t.settings.server.apiToken}</span>
                <Input
                  type="password"
                  autoComplete="off"
                  autoFocus
                  value={token}
                  onChange={(e) => {
                    tokenTouched.current = true;
                    setToken(e.target.value);
                  }}
                  placeholder={t.settings.server.apiTokenPlaceholder}
                />
              </label>
            ) : (
              <>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">{t.settings.server.username}</span>
                  <Input
                    autoComplete="username"
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.settings.server.usernamePlaceholder}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">{t.settings.server.password}</span>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.settings.server.passwordPlaceholder}
                  />
                </label>
              </>
            )}

            {actionError && <p className="text-xs text-red break-words">{actionError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setAuthOpen(false)}
              >
                {t.settings.poll.cancel}
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={busy || !credentialsReady}>
                {busy ? t.settings.server.authenticating : t.settings.server.authenticateConnect}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
