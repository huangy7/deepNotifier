import type { CSSProperties } from "react";
import type { NotificationEvent, NotificationFieldStyle } from "@/types";

export function notificationTags(event: Pick<NotificationEvent, "tag" | "tags">): string[] {
  const seen = new Set<string>();
  return [event.tag, ...(event.tags ?? [])]
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter((tag) => {
      if (!tag || seen.has(tag)) return false;
      seen.add(tag);
      return true;
    });
}

export function notificationFieldStyle(style?: NotificationFieldStyle): CSSProperties | undefined {
  if (!style) return undefined;
  return {
    color: style.color,
    backgroundColor: style.background_color,
  };
}
