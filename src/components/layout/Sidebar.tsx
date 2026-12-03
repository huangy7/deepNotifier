import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  Settings,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useI18n } from "@/i18n";
import { usePlatform } from "@/hooks/usePlatform";

export function Sidebar() {
  const t = useI18n();
  const { isMobile } = usePlatform();

  const navItems = [
    { to: "/", icon: LayoutDashboard, label: t.nav.dashboard },
    { to: "/pomodoro", icon: ClipboardList, label: t.nav.pomodoro },
    { to: "/settings", icon: Settings, label: t.nav.settings },
  ];

  if (isMobile) {
    return (
      <nav
        aria-label={t.app.title}
        className="grid shrink-0 grid-cols-3 border-t border-border-subtle bg-white px-2 pt-1"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1.5 text-[11px] font-medium",
                isActive ? "text-accent" : "text-text-muted",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    );
  }

  return (
    <aside className="flex w-40 shrink-0 flex-col border-r border-border-subtle bg-white">
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            title={label}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-accent-dim text-accent"
                  : "text-text-secondary hover:bg-bg-layer hover:text-text",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={16} />
                <span className="flex-1">{label}</span>
                {isActive && <ChevronRight size={12} />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border-subtle px-3 py-3">
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
          {t.app.systemOnline}
        </div>
      </div>
    </aside>
  );
}
