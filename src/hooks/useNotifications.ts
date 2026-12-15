import { useState, useEffect, useCallback } from "react";
import { api, onEvent } from "@/lib/tauri";
import type { NotificationDeviceState, NotificationEvent } from "@/types";

export function useNotifications(limit = 100) {
  const [notifications, setNotifications] = useState<NotificationEvent[]>([]);

  const refresh = useCallback(async () => {
    const items = await api.getNotifications(limit);
    setNotifications(items);
  }, [limit]);

  const clear = useCallback(async () => {
    await api.clearNotifications();
    setNotifications([]);
  }, []);

  useEffect(() => {
    refresh();
    const unlisten = onEvent<NotificationEvent>("notification", (event) => {
      setNotifications((prev) => [event, ...prev].slice(0, limit));
    });
    const unlistenState = onEvent<{
      event_id: string;
      device_state: NotificationDeviceState;
    }>("notification-device-state", ({ event_id, device_state }) => {
      setNotifications((prev) => prev.map((event) =>
        event.id === event_id ? { ...event, device_state } : event,
      ));
    });
    return () => {
      unlisten.then((fn) => fn());
      unlistenState.then((fn) => fn());
    };
  }, [refresh, limit]);

  return { notifications, refresh, clear };
}
