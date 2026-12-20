"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "../Avatar";
import { Spinner } from "../ui";
import { useApi } from "@/lib/hooks";
import { Icon } from "./Icons";
import { Label } from "./StudentHome";

type Group = { id: number; name: string; students_count: number; cohort?: { name: string } | null };
type Reg = { date: string; counts?: Record<string, number>; students?: { status: string | null }[] };
type Alerts = { weeks: number; students: { id: number; name: string; missed_in_a_row: number; last_attended: string | null; phone?: string | null }[] };
type Ranked = { threshold: number; students: { user_id: number; name: string; score: number | null; qualifies: boolean; matric_no?: string | null; avatar_url?: string | null }[] };

const short = (d: string | null | undefined) => (d ? new Date(d.slice(0, 10) + "T00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "");
const wa = (p: string) => `https://wa.me/${p.replace(/\D/g, "").replace(/^0/, "234")}`;

/** The pastor home on phones, laid out like the Ruach School app. */
export function PastorHome() {
  const groups = useApi<Group[]>("/pastor/groups");
  const reg = useApi<Reg>("/pastor/register");
  const reasons = useApi<{ missing: number }>("/pastor/reasons");
  const alerts = useApi<Alerts>("/pastor/alerts");
  const eng = useApi<Ranked>("/pastor/engagement");
  if (!groups.data || !eng.data) return <Spinner />;

  const g = groups.data[0];
  const ranked = eng.data.students;
  const scored = ranked.filter((e) => e.score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, e) => a + (e.score ?? 0), 0) / scored.length) : 0;
  const counts = reg.data?.counts ?? (reg.data?.students ?? []).reduce((o, s) => (s.status ? { ...o, [s.status]: (o[s.status] ?? 0) + 1 } : o), {} as Record<string, number>);
  const came = (counts.present ?? 0) + (counts.late ?? 0);
  const missing = reasons.data?.missing ?? 0;
  const atRisk = ranked.filter((e) => !e.qualifies);
  const alertList = alerts.data?.students ?? [];

  return (
    <div className="space-y-3.5">
      <section className="rounded-2xl bg-gradient-to-br from-wine to-wine-dark p-5 text-white shadow-sm">
        <Label className="text-gold">{[g?.name, g?.cohort?.name].filter(Boolean).join(" · ")}</Label>
        <div className="mt-3 grid grid-cols-3 text-center">
          <Big value={g?.students_count ?? ranked.length} label="students" />
          <Big value={came} label={`came ${short(reg.data?.date)}`} />
          <Big value={`${avg}%`} label="avg engagement" />
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        <Action href="/pastor/register" icon="register" title="Register" sub={short(reg.data?.date)} />
        <Action href="/pastor/reasons" icon="chat" title="Reasons" sub={`${missing} missing`} badge={missing || undefined} />
        <Action href="/pastor/camps" icon="camp" title="Camps" sub="Mark sessions" />
      </div>

      {alertList.length > 0 && (
        <section className="rounded-2xl border border-[#f3c3c3] bg-[#fff7f7] p-4">
          <Label className="text-[#b42318]">Needs a call</Label>
          <p className="mt-1 font-bold">{alertList.length} {alertList.length === 1 ? "student" : "students"} missed {alerts.data?.weeks ?? 4} or more in a row</p>
          <ul className="mt-1">
            {alertList.map((a) => (
              <li key={a.id} className="flex items-center gap-2 border-t border-[#f7d4d4] py-2.5 first:border-0">
                <Link href={`/pastor/students/${a.id}`} className="min-w-0 flex-1">
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-xs text-muted">missed {a.missed_in_a_row} in a row · last came {a.last_attended ? short(a.last_attended) : "never"}</p>
                </Link>
                {a.phone ? <>
                  <a href={`tel:${a.phone}`} aria-label={`Call ${a.name}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-light text-wine"><Icon name="phone" size={20} /></a>
                  <a href={wa(a.phone)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${a.name}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#16a34a] text-white"><Icon name="chat" size={20} /></a>
                </> : <span className="text-xs text-muted">No phone</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {atRisk.length > 0 && (
        <section className="rounded-2xl bg-white px-4 pb-1.5 pt-4 shadow-sm ring-1 ring-ink/5">
          <Label>Below the certificate mark</Label>
          <ul className="mt-1">
            {atRisk.slice(0, 5).map((e) => (
              <li key={e.user_id}>
                <Link href={`/pastor/students/${e.user_id}`} className="flex items-center gap-3 py-2.5">
                  <Avatar name={e.name} url={e.avatar_url} size={40} />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span>
                    <span className="block text-xs font-semibold text-[#c2410c]">{e.score ?? 0}% engagement</span></span>
                  <Icon name="chevron" size={18} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Big({ value, label }: { value: string | number; label: string }) {
  return <div className="min-w-0"><p className="font-display text-3xl font-bold leading-tight">{value}</p><p className="truncate text-xs text-white/80">{label}</p></div>;
}

function Action({ href, icon, title, sub, badge }: { href: string; icon: string; title: string; sub: string; badge?: number }) {
  return (
    <Link href={href} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-ink/5">
      <span className="flex items-center justify-between text-wine"><Icon name={icon} />{badge ? <span className="rounded-full bg-[#c2410c] px-2 py-0.5 text-xs font-bold text-white">{badge}</span> : null}</span>
      <span className="mt-2 block text-sm font-bold">{title}</span>
      <span className="block truncate text-xs text-muted">{sub}</span>
    </Link>
  );
}

/** My students on phones: ranked by engagement, with search. */
export function StudentList() {
  const { data } = useApi<Ranked>("/pastor/engagement");
  const [q, setQ] = useState("");
  if (!data) return <Spinner />;
  const rows = data.students.filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || s.matric_no?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student…" aria-label="Find a student" className="input h-12 rounded-2xl" />
      <p className="text-sm text-muted">{data.students.length} students · certificate mark {data.threshold}%</p>
      <ul className="divide-y divide-ink/5 rounded-2xl bg-white shadow-sm ring-1 ring-ink/5">
        {rows.map((s) => (
          <li key={s.user_id}>
            <Link href={`/pastor/students/${s.user_id}`} className="flex items-center gap-3 px-4 py-3">
              <Avatar name={s.name} url={s.avatar_url} size={40} />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name}</span><span className="block text-xs text-muted">{s.matric_no}</span></span>
              <span className={`font-display text-xl font-bold ${s.score == null ? "text-muted" : s.qualifies ? "text-emerald-700" : "text-[#c2410c]"}`}>{s.score == null ? "–" : `${s.score}%`}</span>
              <Icon name="chevron" size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
