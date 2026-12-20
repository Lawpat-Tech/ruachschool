"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, type User } from "@/lib/auth";
import NotificationBell from "../NotificationBell";
import type { NavItem } from "../DashboardShell";
import { Icon } from "./Icons";

export type Tab = { href: string; label: string; icon: string; title?: string; sub?: string; also?: string[]; feature?: string };
export type MobileConfig = {
  home: string;
  tabs: Tab[];
  /** Title and subtitle on the home tab. */
  homeTitle: (u: User) => { title: string; sub?: string };
  /** Extra titles for pages that are not in the sidebar. */
  titles?: Record<string, { title: string; sub?: string }>;
};

const matches = (path: string, href: string, home: string) =>
  href === home ? path === home : path === href || path.startsWith(href + "/");

function useTabs(config: MobileConfig) {
  const { on } = useAuth();
  return config.tabs.filter((t) => !t.feature || on(t.feature));
}

/** The tab a page belongs to (also for pages opened from that tab). */
function activeTab(path: string, config: MobileConfig, tabs: Tab[]) {
  return tabs.find((t) => matches(path, t.href, config.home) || t.also?.some((a) => path === a || path.startsWith(a + "/")))
    ?? tabs.find((t) => t.href.endsWith("/more")); // pages opened from More
}

export function MobileTop({ config, nav }: { config: MobileConfig; nav: NavItem[] }) {
  const { user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const tabs = useTabs(config);
  if (!user) return null;

  const isRoot = tabs.some((t) => t.href === path);
  let title = "", sub: string | undefined;
  if (path === config.home) ({ title, sub } = config.homeTitle(user));
  else {
    const tab = tabs.find((t) => t.href === path);
    const extra = Object.entries(config.titles ?? {}).filter(([h]) => path === h || path.startsWith(h + "/")).sort((a, b) => b[0].length - a[0].length)[0];
    const item = [...nav].filter((n) => n.href !== config.home && (path === n.href || path.startsWith(n.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
    if (tab) { title = tab.title ?? tab.label; sub = tab.sub; }
    else if (extra) ({ title, sub } = extra[1]);
    else if (item) { title = item.label; sub = item.sub; }
    else title = activeTab(path, config, tabs)?.label ?? "";
  }

  function back() {
    if (window.history.length > 1) router.back();
    else router.push(config.home);
  }

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-br from-wine to-wine-dark pt-[env(safe-area-inset-top)] text-white shadow-md md:hidden">
      <div className="flex h-16 items-center gap-3 px-4">
        {isRoot
          ? <img src="/brand/logo.png" alt="" className="h-10 w-10 shrink-0 rounded-full bg-white/90 p-0.5" />
          : <button onClick={back} aria-label="Back" className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10"><Icon name="back" /></button>}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-bold uppercase leading-tight tracking-wide">{title}</p>
          {sub && <p className="truncate text-xs text-white/80">{sub}</p>}
        </div>
        <div className="[&>div>button]:hover:bg-white/10"><NotificationBell /></div>
      </div>
    </header>
  );
}

export function MobileTabs({ config }: { config: MobileConfig }) {
  const path = usePathname();
  const tabs = useTabs(config);
  const current = activeTab(path, config, tabs);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/5 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgba(23,17,43,0.06)] md:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const on = current?.href === t.href;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className="flex flex-col items-center gap-1 pb-2 pt-2.5">
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${on ? "bg-purple-light text-wine-dark" : "text-ink/70"}`}><Icon name={t.icon} size={22} /></span>
                <span className={`text-[11px] ${on ? "font-bold text-wine-dark" : "font-medium text-ink/70"}`}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Greeting by the time of day, for the student home tab. */
export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
