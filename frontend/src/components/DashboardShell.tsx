"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { homeFor, useAuth } from "@/lib/auth";
import { Logo } from "./SiteHeader";
import NotificationBell from "./NotificationBell";
import { Spinner } from "./ui";
import { MobileTabs, MobileTop, type MobileConfig } from "./mobile/AppShell";

export type NavItem = { href: string; label: string; perm?: string; feature?: string; icon?: string; sub?: string };

/** On phones, areas that pass `mobile` get the app layout: a purple top bar and bottom tabs.
 *  Computers keep the sidebar layout. */
export default function DashboardShell({ title, nav, guard, mobile, children }: {
  title: string; nav: NavItem[]; guard: (can: (p: string) => boolean, hasRole: (...r: string[]) => boolean) => boolean; mobile?: MobileConfig; children: React.ReactNode;
}) {
  const { user, loading, logout, can, hasRole, on } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const allowed = !!user && guard(can, hasRole);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [loading, user, router, path]);

  if (loading || !user) return <div className="p-10"><Spinner /></div>;
  if (!allowed) return <div className="mx-auto max-w-md p-10 text-center"><h1 className="text-3xl text-wine">Access denied</h1><p className="mt-2 text-muted">Your account doesn&apos;t have access to this area.</p><Link href={user ? homeFor(user) : "/"} className="btn-primary mt-6">Go to my dashboard</Link></div>;

  const items = nav.filter((n) => (!n.perm || can(n.perm)) && (!n.feature || on(n.feature)));
  const app = !!mobile;
  return (
    <div className={`min-h-screen md:flex ${app ? "max-md:bg-[#f5f2fd]" : ""}`}>
      {app && <MobileTop config={mobile} nav={items} />}
      <aside className={`${app ? "hidden" : open ? "block" : "hidden"} w-full shrink-0 bg-wine-dark text-cream md:block md:w-64 md:min-h-screen`}>
        <div className="p-5"><Logo light /><p className="mt-2 text-xs uppercase tracking-widest text-gold">{title}</p></div>
        <nav className="flex flex-col px-3 pb-6">
          {items.map((n) => {
            const active = path === n.href || (n.href.split("/").length > 2 && path.startsWith(n.href));
            return <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`rounded-lg px-3 py-2 text-sm ${active ? "bg-cream/15 font-semibold text-cream" : "text-cream/75 hover:bg-cream/10"}`}>{n.label}</Link>;
          })}
        </nav>
      </aside>
      <div className="flex-1">
        <header className={`${app ? "hidden md:flex" : "flex"} items-center justify-between border-b border-ink/5 bg-white px-5 py-3`}>
          <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          <div className="text-sm"><span className="font-semibold">{user.name}</span> <span className="text-muted">· {user.status === "fellow" ? "Ruach Fellow" : user.roles.join(", ").replace(/_/g, " ").replace("pastor", "Ruach pastor")}</span></div>
          <div className="flex items-center gap-4 text-sm">
            <SwitchArea />
            <NotificationBell />
            <button onClick={async () => { await logout(); router.push("/"); }} className="text-wine hover:underline">Sign out</button>
          </div>
        </header>
        <main className={`mx-auto max-w-6xl md:p-8 ${app ? "app-main px-4 pb-28 pt-4" : "p-5"}`}>{children}</main>
      </div>
      {app && <MobileTabs config={mobile} />}
    </div>
  );
}

export function useAreas() {
  const { can, hasRole } = useAuth();
  return [
    { href: "/admin", label: "Admin", show: can("dashboard.admin") },
    { href: "/pastor", label: "Pastor", show: can("students.view_assigned") || can("students.view_all") },
    { href: "/junior", label: "Junior", show: hasRole("junior_minister") },
    { href: "/dashboard", label: "Student", show: hasRole("student") },
  ].filter((a) => a.show);
}

function SwitchArea() {
  const { can, hasRole } = useAuth();
  const areas = [
    { href: "/admin", label: "Admin", show: can("dashboard.admin") },
    { href: "/pastor", label: "Pastor", show: can("students.view_assigned") || can("students.view_all") },
    { href: "/junior", label: "Junior", show: hasRole("junior_minister") },
    { href: "/dashboard", label: "Student", show: hasRole("student") },
  ].filter((a) => a.show);
  if (areas.length < 2) return null;
  return <span className="hidden gap-3 sm:flex">{areas.map((a) => <Link key={a.href} href={a.href} className="text-muted hover:text-wine">{a.label}</Link>)}</span>;
}
