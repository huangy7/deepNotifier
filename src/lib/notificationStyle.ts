import type { CSSProperties } from "react";
import type { NotificationFieldStyle } from "@/types";

export function notificationFieldStyle(style?: NotificationFieldStyle): CSSProperties | undefined {
  if (!style) return undefined;
  return {
    color: style.color,
    backgroundColor: style.background_color,
  };
}
