"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useAreas, type NavItem } from "../DashboardShell";
import { Icon } from "./Icons";

/** The More tab: every page that is not a bottom tab, as app-style tiles. */
export function MorePage({ nav, skip, extra = [], children }: { nav: NavItem[]; skip: string[]; extra?: NavItem[]; children?: React.ReactNode }) {
  const { can, on, logout } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const areas = useAreas().filter((a) => !path.startsWith(a.href));
  const items = [...extra, ...nav].filter((n) => !skip.includes(n.href) && (!n.perm || can(n.perm)) && (!n.feature || on(n.feature)));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {items.map((n) => (
          <Link key={n.href} href={n.href} className="flex min-h-[8.5rem] flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5 active:bg-sand">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-light text-wine"><Icon name={n.icon ?? "grid"} /></span>
            <span className="mt-auto pt-3 font-bold leading-tight">{n.label}</span>
            {n.sub && <span className="mt-0.5 text-xs leading-snug text-muted">{n.sub}</span>}
          </Link>
        ))}
      </div>
      {children}
      {areas.length > 0 && (
        <div className="rounded-2xl bg-white p-2 shadow-sm ring-1 ring-ink/5">
          {areas.map((a) => (
            <Link key={a.href} href={a.href} className="flex items-center gap-3 rounded-xl px-3 py-3 font-semibold active:bg-sand">
              <Icon name="swap" className="text-wine" />Switch to {a.label}<Icon name="chevron" size={18} className="ml-auto text-muted" />
            </Link>
          ))}
        </div>
      )}
      <button onClick={async () => { await logout(); router.push("/"); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white font-semibold text-red-700">
        <Icon name="logout" size={20} />Sign out</button>
    </div>
  );
}
