import { useState, useEffect, useCallback } from "react";
import { api, onEvent } from "@/lib/tauri";
import { useConfig } from "@/hooks/useConfig";

export function useDnd() {
  const { config, reload } = useConfig();
  const [effectiveDnd, setEffectiveDnd] = useState(false);

  const refresh = useCallback(async () => {
    setEffectiveDnd(await api.getDndStatus());
  }, []);

  useEffect(() => {
    void refresh().catch(() => {});
    const timer = window.setInterval(() => void refresh().catch(() => {}), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh, config.dnd]);

  useEffect(() => {
    const unlisten = onEvent<boolean>("dnd-changed", (active) => {
      setEffectiveDnd(active);
      void reload();
    });
    return () => { unlisten.then((fn) => fn()); };
  }, [reload]);

  const toggle = useCallback(async () => {
    setEffectiveDnd(await api.toggleDnd());
    await reload();
  }, [reload]);

  return {
    effectiveDnd,
    scheduledDnd: effectiveDnd && !config.dnd.enabled,
    toggle,
  };
}
