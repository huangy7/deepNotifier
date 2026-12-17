import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import { api, onEvent } from "@/lib/tauri";
import { ConfigProvider, useConfig } from "@/hooks/useConfig";
import { usePushTokenBridge } from "@/hooks/usePushTokenBridge";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MainLayout } from "@/components/layout/MainLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { usePlatform } from "@/hooks/usePlatform";
import type { ServerAuthChallenge } from "@/types";

const PomodoroPage = lazy(() =>
  import("@/pages/PomodoroPage").then((module) => ({ default: module.PomodoroPage })),
);
const TodoPage = lazy(() =>
  import("@/pages/TodoPage").then((module) => ({ default: module.TodoPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);

function PageFallback() {
  return <div className="h-full bg-bg-layer" />;
}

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

  useEffect(() => {
    if (loading || isMobile) return;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        api.mainWindowReady().catch(() => {});
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [isMobile, loading]);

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
          <Route
            path="pomodoro"
            element={
              <Suspense fallback={<PageFallback />}>
                {isMobile ? <TodoPage /> : <PomodoroPage />}
              </Suspense>
            }
          />
          <Route
            path="settings"
            element={
              <Suspense fallback={<PageFallback />}>
                <SettingsPage />
              </Suspense>
            }
          />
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
