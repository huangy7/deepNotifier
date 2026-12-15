import { Outlet } from "react-router-dom";
import { TitleBar } from "./TitleBar";
import { Sidebar } from "./Sidebar";
import { WindowResizeHandles } from "./WindowResizeHandles";
import { usePlatform } from "@/hooks/usePlatform";
import { cn } from "@/lib/cn";

export function MainLayout() {
  const { isMobile } = usePlatform();

  return (
    <div
      className={cn("relative flex h-full flex-col bg-bg-layer", !isMobile && "border border-black/20")}
      style={{ borderTopColor: isMobile ? undefined : "#003b8c" }}
    >
      {!isMobile && (
        <>
          <span aria-hidden className="pointer-events-none absolute -left-px -top-px z-10 h-[37px] w-px bg-[#003b8c]" />
          <span aria-hidden className="pointer-events-none absolute -right-px -top-px z-10 h-[37px] w-px bg-[#003b8c]" />
        </>
      )}
      {!isMobile && <TitleBar />}
      {!isMobile && <WindowResizeHandles />}
      <div className={cn("flex flex-1 overflow-hidden", isMobile && "flex-col")}>
        {!isMobile && <Sidebar />}
        <main
          className="min-h-0 flex-1 overflow-auto bg-bg-layer"
          style={{ paddingTop: isMobile ? "env(safe-area-inset-top)" : undefined }}
        >
          <Outlet />
        </main>
        {isMobile && <Sidebar />}
      </div>
    </div>
  );
}
