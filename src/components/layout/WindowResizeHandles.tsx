import type { CSSProperties, MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

const win = getCurrentWindow();

type ResizeDirection = "East" | "North" | "NorthEast" | "NorthWest" | "South" | "SouthEast" | "SouthWest" | "West";

const handles: { direction: ResizeDirection; style: CSSProperties }[] = [
  { direction: "North", style: { top: 0, left: 12, right: 12, height: 5, cursor: "n-resize" } },
  { direction: "South", style: { bottom: 0, left: 12, right: 12, height: 5, cursor: "s-resize" } },
  { direction: "West", style: { left: 0, top: 12, bottom: 12, width: 5, cursor: "w-resize" } },
  { direction: "East", style: { right: 0, top: 12, bottom: 12, width: 5, cursor: "e-resize" } },
  { direction: "NorthWest", style: { left: 0, top: 0, width: 12, height: 12, cursor: "nw-resize" } },
  { direction: "NorthEast", style: { right: 0, top: 0, width: 12, height: 12, cursor: "ne-resize" } },
  { direction: "SouthWest", style: { left: 0, bottom: 0, width: 12, height: 12, cursor: "sw-resize" } },
  { direction: "SouthEast", style: { right: 0, bottom: 0, width: 12, height: 12, cursor: "se-resize" } },
];

export function WindowResizeHandles() {
  const start = (event: MouseEvent, direction: ResizeDirection) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    void win.startResizeDragging(direction).catch(() => {});
  };

  return (
    <>
      {handles.map(({ direction, style }) => (
        <div
          key={direction}
          aria-hidden="true"
          onMouseDown={(event) => start(event, direction)}
          style={{ ...style, position: "fixed", zIndex: 1000 }}
        />
      ))}
    </>
  );
}
