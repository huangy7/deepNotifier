import { useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import { api, onEvent } from "@/lib/tauri";
import { ConfigProvider, useConfig } from "@/hooks/useConfig";
import { usePushTokenBridge } from "@/hooks/usePushTokenBridge";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MainLayout } from "@/components/layout/MainLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { PomodoroPage } from "@/pages/PomodoroPage";
import { TodoPage } from "@/pages/TodoPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { usePlatform } from "@/hooks/usePlatform";
import type { ServerAuthChallenge } from "@/types";

function AppInner() {
  const { config, loading, reload } = useConfig();
  const { isMobile } = usePlatform();
  const navigate = useNavigate();
  usePushTokenBridge();

  useEffect(() => {
    api.getMobileServerStatus().then((items) => {
      const pending = items.find((item) => item.auth_challenge);
      if (pending) {
        navigate(`/settings?section=subscription&server=${encodeURIComponent(pending.server_id)}`);
      }
    }).catch(() => {});
    const unlisten = onEvent<string[]>("open-cli-hook-settings", (cliIds) => {
      reload();
      navigate(`/settings?section=hook&cli=${encodeURIComponent(cliIds.join(","))}`);
    });
    const unlistenAuth = onEvent<ServerAuthChallenge>("server-auth-required", (challenge) => {
      navigate(`/settings?section=subscription&server=${encodeURIComponent(challenge.server_id)}`);
    });
    const unlistenServerConfig = onEvent("server-config-changed", () => {
      reload();
    });
    return () => {
      unlisten.then((cleanup) => cleanup());
      unlistenAuth.then((cleanup) => cleanup());
      unlistenServerConfig.then((cleanup) => cleanup());
    };
  }, [navigate, reload]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-bg-base">
        <span className="text-sm text-text-muted">Loading...</span>
      </div>
    );
  }

  return (
    <I18nProvider language={config.general.language}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="pomodoro" element={isMobile ? <TodoPage /> : <PomodoroPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </I18nProvider>
  );
}

export default function App() {
  return (
    <ConfigProvider>
      <AppInner />
    </ConfigProvider>
  );
}
