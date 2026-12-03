import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, WifiOff } from "lucide-react";
import appIconUrl from "../../../src-tauri/icons/128x128.png";
import { useI18n } from "@/i18n";
import { api } from "@/lib/tauri";
import type { AppInfo } from "@/types";

const UserGuide = lazy(() =>
  import("@/components/settings/UserGuide").then((module) => ({ default: module.UserGuide })),
);

export function HelpAbout() {
  const t = useI18n();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    api.getAppInfo().then((value) => {
      if (active) setInfo(value);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    containerRef.current?.closest(".overflow-auto")?.scrollTo({ top: 0 });
  }, [manualOpen]);

  if (manualOpen) {
    return (
      <div ref={containerRef}>
        <Suspense fallback={<div className="p-4 text-xs text-text-muted">Loading...</div>}>
          <UserGuide onBack={() => setManualOpen(false)} />
        </Suspense>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-5">
      <section className="flex items-center gap-4 rounded-md border border-border-subtle bg-bg-layer/60 p-4">
        <img
          src={appIconUrl}
          alt="deepNotifier"
          className="h-12 w-12 shrink-0 object-contain"
          draggable={false}
        />
        <div>
          <h3 className="text-base font-semibold tracking-tight text-text">deepNotifier</h3>
          <p className="mt-1 text-xs text-text-secondary">
            {t.settings.help.version} <span className="font-mono">{info?.version ?? "—"}</span>
          </p>
        </div>
      </section>

      <button
        type="button"
        className="flex w-full items-center gap-3 rounded-md border border-border-subtle bg-white p-4 text-left transition-colors hover:border-accent/40 hover:bg-accent-dim/30"
        onClick={() => setManualOpen(true)}
      >
        <BookOpen size={19} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-text">{t.settings.help.manualTitle}</span>
          <span className="mt-1 block text-xs leading-5 text-text-muted">{t.settings.help.manualDesc}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 max-sm:hidden">
          <WifiOff size={11} />
          {t.settings.help.offline}
        </span>
        <ChevronRight size={16} className="shrink-0 text-text-muted" />
      </button>
    </div>
  );
}
