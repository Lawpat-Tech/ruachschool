"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Avatar } from "./Avatar";

type N = {
  id: string; read: boolean; created_at: string; kind: string; text: string; excerpt?: string | null;
  actor?: { id: number; name: string; avatar_url?: string | null } | null; community_id?: number; post_id?: number; comment_id?: number | null; message_id?: number; ref_id?: number;
};

const ago = (d: string) => {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

/** Bell with unread count; checks every 20 seconds while the tab is visible. */
export default function NotificationBell() {
  const path = usePathname();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<N[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const area = path.startsWith("/admin") ? "/admin" : path.startsWith("/pastor") ? "/pastor" : "/dashboard";

  const poll = useCallback(async () => {
    if (document.hidden) return;
    try { setUnread((await api<{ unread: number }>("/notifications/unread")).unread); } catch {}
  }, []);
  useEffect(() => { poll(); const t = setInterval(poll, 20000); return () => clearInterval(t); }, [poll]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close);
  }, []);

  async function toggle() {
    const next = !open; setOpen(next);
    if (next) { const r = await api<{ data: N[]; unread: number }>("/notifications"); setItems(r.data); setUnread(r.unread); }
  }

  async function go(n: N) {
    if (!n.read) { const r = await api<{ unread: number }>("/notifications/read", { method: "POST", json: { ids: [n.id] } }); setUnread(r.unread); }
    setOpen(false);
    if (n.post_id && n.community_id) router.push(`${area}/community/${n.community_id}?post=${n.post_id}`);
    else if (n.kind === "involvement") router.push("/dashboard#get-involved");
    else if (n.kind === "message" && n.message_id) router.push(`/dashboard/messages/${n.message_id}`);
    else if (n.kind === "quiz" && n.ref_id) router.push(`/dashboard/quizzes/${n.ref_id}`);
    else if (n.kind === "audio") router.push("/dashboard/audio");
    else if (n.kind === "covenant_poll") router.push("/dashboard#covenant");
    else if (n.kind === "reason_request") router.push("/dashboard#reasons");
    else if (n.kind === "referral") router.push(window.location.pathname.startsWith("/pastor") ? "/pastor/referrals" : "/dashboard/referrals");
    else if (n.kind === "absence_alert" && n.ref_id) router.push(`/pastor/students/${n.ref_id}`);
    else if (n.kind === "accountability") router.push("/dashboard#accountability");
  }

  async function readAll() {
    const r = await api<{ unread: number }>("/notifications/read", { method: "POST", json: {} });
    setUnread(r.unread); setItems((xs) => xs?.map((x) => ({ ...x, read: true })) ?? null);
  }

  return (
    <div ref={box} className="relative">
      <button onClick={toggle} aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`} className="relative rounded-full p-1.5 text-lg hover:bg-sand">
        🔔{unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-flame px-1 text-center text-[11px] font-bold leading-5 text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-ink/5 px-4 py-3">
            <p className="font-display text-lg font-bold uppercase text-wine">Notifications</p>
            {unread > 0 && <button onClick={readAll} className="text-xs font-semibold text-wine hover:underline">Mark all read</button>}
          </div>
          <div className="max-h-[26rem] overflow-y-auto">
            {!items ? <p className="p-4 text-sm text-muted">Loading…</p> : !items.length ? <p className="p-6 text-center text-sm text-muted">Nothing yet. When someone likes, comments on or mentions you, you&apos;ll see it here.</p>
              : items.map((n) => (
                <button key={n.id} onClick={() => go(n)} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-sand ${n.read ? "" : "bg-purple-light/50"}`}>
                  {n.actor ? <Avatar name={n.actor.name} url={n.actor.avatar_url} size={36} /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-light">✨</span>}
                  <span className="min-w-0 flex-1 text-sm">
                    <span>{n.actor && <strong>{n.actor.name} </strong>}{n.text}</span>
                    {n.excerpt && <span className="block truncate text-muted">“{n.excerpt}”</span>}
                    <span className="block text-xs text-muted">{ago(n.created_at)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-flame" />}
                </button>
              ))}
          </div>
          <Link href={`${area}/community`} onClick={() => setOpen(false)} className="block border-t border-ink/5 px-4 py-2.5 text-center text-sm font-semibold text-wine hover:bg-sand">Go to community</Link>
        </div>
      )}
    </div>
  );
}
