import { Outlet } from "react-router-dom";
import { TitleBar } from "./TitleBar";
import { Sidebar } from "./Sidebar";
import { usePlatform } from "@/hooks/usePlatform";
import { cn } from "@/lib/cn";

export function MainLayout() {
  const { isMobile } = usePlatform();

  return (
    <div className="flex h-full flex-col bg-bg-layer">
      {!isMobile && <TitleBar />}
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
