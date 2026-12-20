"use client";
import Link from "next/link";
import { useState } from "react";
import { ST } from "./Analytics";
import { MyReasons } from "./Camp";
import { Alert, Spinner } from "./ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Poll = { poll: { id: number; about_date: string; options: { yes: string; no: string }; is_today: boolean; my_answer: boolean | null; counts: { yes: number; no: number } } | null;
  record: { polls: number; answered: number; observed: number; observance_rate: number | null; streak: number; days: { about: string; observed: boolean | null }[] } };

/** The daily Covenant time poll, like the WhatsApp poll: one tap, changeable. */
export function CovenantPollCard() {
  const { data, setData, loading, error } = useApi<Poll>("/me/covenant-poll");
  const [busy, setBusy] = useState(false);
  if (error || loading || !data?.poll) return null;
  const p = data.poll; const total = p.counts.yes + p.counts.no;
  async function answer(observed: boolean) {
    setBusy(true);
    try { setData(await api<Poll>(`/me/covenant-poll/${p.id}`, { method: "POST", json: { observed } })); } finally { setBusy(false); }
  }
  return (
    <section id="covenant" className="card scroll-mt-24 border-l-4 border-gold">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-flame">Covenant time poll{p.is_today ? " · today" : ""}</p>
          <p className="text-sm text-muted">{p.my_answer === null ? "Tap your answer. It is recorded for you." : "Thank you. You can change your answer."}</p></div>
        {data.record.streak > 1 && <span className="badge bg-gold-light text-ink">🔥 {data.record.streak}-day streak</span>}
      </div>
      <div className="mt-3 space-y-2">
        {([[true, p.options.yes, p.counts.yes], [false, p.options.no, p.counts.no]] as const).map(([v, label, n]) => {
          const on = p.my_answer === v;
          return (
            <button key={String(v)} disabled={busy} onClick={() => answer(v)} aria-pressed={on}
              className={`w-full rounded-xl border px-4 py-3 text-left transition ${on ? "border-wine bg-wine/5" : "border-ink/10 hover:border-wine/40"}`}>
              <span className="flex items-center gap-3">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-wine bg-wine text-cream" : "border-ink/30"}`}>{on ? "✓" : ""}</span>
                <span className="flex-1 font-medium">{label}</span>{p.my_answer !== null && <span className="text-sm text-muted">{n}</span>}
              </span>
              {p.my_answer !== null && <span className="ml-9 mt-2 block h-1.5 overflow-hidden rounded-full bg-sand"><span className="block h-full rounded-full" style={{ width: `${total ? (n / total) * 100 : 0}%`, background: v ? ST.present.color : "#c2c2c2" }} /></span>}
            </button>);
        })}
      </div>
      <p className="mt-3 text-xs text-muted">You observed your Covenant time on {data.record.observed} of the last {data.record.polls} days.</p>
    </section>
  );
}

type Att = { enabled: { attendance: boolean; collectibles: boolean }; starts_at: string; late_after: string;
  stats: { days: number; present: number; late: number; absent: number; excused: number; attendance_rate: number | null; punctuality: number | null };
  marks: { date: string; status: keyof typeof ST; arrived_at?: string | null; note?: string | null; reason?: string | null }[];
  collectibles: { item: string; label: string; collected_at: string | null }[] };

export function AttendanceCard() {
  const { data } = useApi<Att>("/me/attendance");
  if (!data || (!data.enabled.attendance && !data.enabled.collectibles)) return null;
  const s = data.stats;
  return (
    <div className="card">
      <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-widest text-flame">My attendance</p><Link href="/dashboard/attendance" className="text-sm text-wine hover:underline">Details</Link></div>
      {data.enabled.attendance && (s.days ? <>
        <p className="mt-2 font-display text-4xl font-bold text-wine">{s.attendance_rate ?? "—"}%</p>
        <p className="text-xs text-muted">{s.present + s.late} of {s.days - s.excused} meetings · {s.late} late · {s.absent} absent</p>
        <div className="mt-2 flex gap-1">{data.marks.slice(0, 12).reverse().map((m) => <span key={m.date} title={`${m.date}: ${ST[m.status].label}${m.arrived_at ? ` at ${m.arrived_at}` : ""}`} className="h-6 flex-1 rounded" style={{ background: ST[m.status].color }} />)}</div>
      </> : <p className="mt-2 text-sm text-muted">Your group pastor takes the register every Saturday. Arrive by {data.starts_at}.</p>)}
      {data.enabled.collectibles && <ul className="mt-4 space-y-1 border-t border-ink/5 pt-3 text-sm">{data.collectibles.map((c) => (
        <li key={c.item} className="flex justify-between"><span>{c.label}</span>{c.collected_at ? <span className="font-semibold text-[#006c10]">✓ Collected</span> : <span className="text-muted">Not yet</span>}</li>))}</ul>}
    </div>
  );
}

export function AttendancePage() {
  const { data, loading } = useApi<Att>("/me/attendance");
  if (loading || !data) return <Spinner />;
  const s = data.stats;
  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">My attendance</h1>
        <p className="text-muted">Classes hold every Saturday. Arrive by {data.starts_at}; arriving after {data.late_after} is recorded as late. Late still counts as attended.</p></div>
      <div className="grid grid-cols-4 gap-2 md:gap-4">
        <div className="card max-md:!px-2.5 max-md:!py-3"><p className="text-[11px] font-semibold text-muted md:text-xs md:uppercase md:tracking-widest">Attended</p><p className="font-display text-2xl font-bold md:text-4xl text-wine">{s.attendance_rate ?? "—"}%</p></div>
        <div className="card max-md:!px-2.5 max-md:!py-3"><p className="text-[11px] font-semibold text-muted md:text-xs md:uppercase md:tracking-widest">{ST.present.icon} On time</p><p className="font-display text-2xl font-bold md:text-4xl">{s.present}</p></div>
        <div className="card max-md:!px-2.5 max-md:!py-3"><p className="text-[11px] font-semibold text-muted md:text-xs md:uppercase md:tracking-widest">{ST.late.icon} Late</p><p className="font-display text-2xl font-bold md:text-4xl">{s.late}</p></div>
        <div className="card max-md:!px-2.5 max-md:!py-3"><p className="text-[11px] font-semibold text-muted md:text-xs md:uppercase md:tracking-widest">{ST.absent.icon} Absent</p><p className="font-display text-2xl font-bold md:text-4xl">{s.absent}</p></div>
      </div>
      {!data.marks.length ? <Alert kind="info">No register entries yet.</Alert> : (
        <ul className="card divide-y divide-ink/5 p-0">{data.marks.map((m) => (
          <li key={m.date} className="flex items-center gap-3 px-5 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold" style={{ background: ST[m.status].color, color: m.status === "late" || m.status === "excused" ? "#0b0b0b" : "#fff" }}>{ST[m.status].icon}</span>
            <div className="flex-1"><p className="font-semibold">{new Date(m.date + "T00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
              <p className="text-xs text-muted">{ST[m.status].label}{m.arrived_at ? ` · arrived ${m.arrived_at}` : ""}{m.note ? ` · ${m.note}` : ""}</p>
              {m.status === "late" && <p className="text-xs">{m.reason ? <>Your reason: “{m.reason}”</> : <Link href="#my-reasons" className="font-semibold text-wine underline">Give your reason for being late</Link>}</p>}</div></li>))}</ul>
      )}
      <MyReasons />
      {data.enabled.collectibles && <div className="card"><h2 className="font-display text-xl font-bold uppercase text-wine">Collectibles</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">{data.collectibles.map((c) => (
          <li key={c.item} className={`rounded-xl p-3 ${c.collected_at ? "bg-green-50" : "bg-sand"}`}><p className="font-semibold">{c.label}</p>
            <p className="text-sm">{c.collected_at ? `✓ Collected ${new Date(c.collected_at).toLocaleDateString()}` : "Not collected yet. See your group pastor."}</p></li>))}</ul></div>}
    </div>
  );
}
