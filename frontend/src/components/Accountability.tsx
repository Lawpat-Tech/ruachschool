"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Avatar } from "./Avatar";
import { Modal } from "./ui";
import { WhatsAppButton, waLink } from "./WhatsApp";
import { useAuth } from "@/lib/auth";

export type Member = {
  id: number; name: string; avatar_url?: string | null; occupation?: string | null; church?: string | null; city?: string | null; country?: string | null;
  bio?: string | null; matric_no?: string | null; phone?: string | null; email?: string | null; is_leader: boolean;
  photos: { id: number; url: string; caption?: string | null }[];
};
export type AG = {
  id: number; number: number; name: string; leader_id: number | null; leader_since: string | null; next_rotation: string | null;
  group?: { id: number; name: string; number?: number | null } | null; members: Member[];
  history: { name: string; started_on: string; ended_on: string | null }[];
};

export const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

export function MemberProfile({ m, onClose, intro = "" }: { m: Member; onClose: () => void; intro?: string }) {
  const [view, setView] = useState<string | null>(null);
  return (
    <Modal title="Profile" onClose={onClose}>
      <div className="text-center">
        <Avatar name={m.name} url={m.avatar_url} size={112} className="mx-auto ring-4 ring-purple-light" />
        <h3 className="mt-3 font-display text-2xl font-bold uppercase text-wine">{m.name}</h3>
        {m.is_leader && <span className="badge mt-1 bg-gold text-ink">Accountability leader</span>}
        <p className="mt-1 text-sm text-muted">{[m.city, m.country].filter(Boolean).join(", ")}</p>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-sand p-3"><dt className="text-xs uppercase tracking-widest text-muted">Occupation</dt><dd className="font-semibold">{m.occupation || "—"}</dd></div>
        <div className="rounded-xl bg-sand p-3"><dt className="text-xs uppercase tracking-widest text-muted">Church / ministry</dt><dd className="font-semibold">{m.church || "—"}</dd></div>
      </dl>
      {m.bio && <p className="mt-4 text-sm">{m.bio}</p>}
      {m.photos.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {m.photos.map((p) => <button key={p.id} onClick={() => setView(p.url)} className="aspect-square overflow-hidden rounded-lg"><img src={p.url} alt="" className="h-full w-full object-cover" /></button>)}
        </div>
      )}
      {(m.phone || m.email) && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {m.phone && <a href={`tel:${m.phone}`} className="btn-primary">📞 Call</a>}
          {m.phone && <a href={waLink(m.phone, intro)} target="_blank" rel="noreferrer" className="btn-ghost">💬 WhatsApp</a>}
          {m.email && <a href={`mailto:${m.email}`} className="btn-ghost">✉️ Email</a>}
        </div>
      )}
      {view && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" onClick={() => setView(null)}><img src={view} alt="" className="max-h-full max-w-full rounded-xl" /></div>}
    </Modal>
  );
}

/** Student dashboard card: my accountability group, leader first. */
export function MyAccountability({ ag }: { ag: AG | null }) {
  const [open, setOpen] = useState<Member | null>(null);
  const { user } = useAuth();
  if (!ag) return (
    <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-flame">Accountability group</p>
      <p className="mt-2 text-sm text-muted">Once you are in a group, you&apos;ll be placed in an accountability group of about 5 people.</p></div>
  );
  const leader = ag.members.find((m) => m.is_leader);
  // Prefilled WhatsApp introduction; the student carries on typing after it.
  const intro = (m: Member) => `Hello ${m.name.split(" ")[0]}, I am ${user?.name ?? ""}, your accountability partner in ${ag.name}${ag.group?.name ? ` (${ag.group.name})` : ""} at Ruach School. `;
  const others = ag.members.filter((m) => m.id !== user?.id);
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">{ag.group?.name} · accountability</p>
      <h2 className="mt-1 font-display text-2xl font-bold uppercase text-wine">{ag.name}</h2>
      {leader && (
        <button onClick={() => setOpen(leader)} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-gold-light to-gold/60 p-3 text-left">
          <Avatar name={leader.name} url={leader.avatar_url} size={52} className="ring-2 ring-white" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-widest text-ink/70">Accountability leader</span>
            <span className="block font-semibold">{leader.name}</span>
            <span className="block truncate text-xs text-ink/70">{[leader.occupation, leader.church].filter(Boolean).join(" · ")}</span>
          </span>
        </button>
      )}
      <p className="mt-2 text-xs text-muted">Leading since {fmt(ag.leader_since)} · next change about {fmt(ag.next_rotation)}. Leaders change every 4 weeks.</p>
      <ul className="mt-4 space-y-2">
        {ag.members.filter((m) => !m.is_leader).map((m) => (
          <li key={m.id}><button onClick={() => setOpen(m)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-sand">
            <Avatar name={m.name} url={m.avatar_url} size={38} />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{m.name}</span>
              <span className="block truncate text-xs text-muted">{[m.occupation, m.church].filter(Boolean).join(" · ") || "View profile"}</span></span>
            <span className="text-muted">›</span>
          </button></li>
        ))}
      </ul>
      {others.some((m) => m.phone) && (
        <div className="mt-4 border-t border-black/5 pt-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Message your partners</p>
          <ul className="mt-2 space-y-2">
            {others.filter((m) => m.phone).map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{m.name}{m.is_leader ? " ★" : ""}<span className="block text-xs text-muted">{m.phone}</span></span>
                <a href={`tel:${m.phone}`} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wine" aria-label={`Call ${m.name}`}>Call</a>
                <WhatsAppButton phone={m.phone} text={intro(m)} />
              </li>))}
          </ul>
        </div>
      )}
      <p className="mt-3 rounded-xl bg-purple-light/60 p-3 text-xs">Reach out to one another, connect and pray together this week.</p>
      {open && <MemberProfile m={open} intro={open.id === user?.id ? "" : intro(open)} onClose={() => setOpen(null)} />}
    </div>
  );
}
