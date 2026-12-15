import { useEffect } from "react";
import { api, onEvent } from "@/lib/tauri";
import { usePlatform } from "@/hooks/usePlatform";

/**
 * Bridges native push-token refreshes and explicit notification interactions
 * to the backend. Mobile only; a no-op elsewhere.
 */
export function usePushTokenBridge() {
  const { isMobile } = usePlatform();

  useEffect(() => {
    if (!isMobile) return;
    const unlisten = onEvent<{ token: string; provider?: string }>("push-token", (e) => {
      if (e.token) api.mobilePushTokenUpdate(e.token, e.provider).catch(() => {});
    });
    const unlistenFeedback = onEvent<{
      event_id: string;
      action: "opened" | "closed";
      server_url?: string;
      occurred_at?: string;
    }>("notification-feedback", (e) => {
      if (e.event_id) {
        api
          .mobileNotificationFeedback(e.event_id, e.action, e.server_url, e.occurred_at)
          .catch(() => {});
      }
    });
    api
      .getPendingNotificationFeedback()
      .then(({ items }) => {
        for (const item of items) {
          if (item.event_id) {
            api
              .mobileNotificationFeedback(
                item.event_id,
                item.action,
                item.server_url,
                item.occurred_at,
              )
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
    return () => {
      unlisten.then((fn) => fn()).catch(() => {});
      unlistenFeedback.then((fn) => fn()).catch(() => {});
    };
  }, [isMobile]);
}
