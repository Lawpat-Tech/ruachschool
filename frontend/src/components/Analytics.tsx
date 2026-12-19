"use client";
import Link from "next/link";
import { useState } from "react";
import { Spinner } from "./ui";
import { naira } from "@/lib/api";
import { useApi } from "@/lib/hooks";

/* Colours: status steps for attendance / covenant time (always with icon + label), a validated pair for giving. */
export const ST = {
  present: { color: "#0aac23", label: "On time", icon: "✓" },
  late: { color: "#fbb315", label: "Late", icon: "⏰" },
  absent: { color: "#dc3c3d", label: "Absent", icon: "✕" },
  excused: { color: "#c2c2c2", label: "Excused", icon: "–" },
};
const GIVING = { seed: { color: "#5b2fd0", label: "Monthly seed" }, prophet_offering: { color: "#d9730d", label: "Prophet offering" } };

type Series = { key: string; label: string; color: string; icon?: string };
type A = {
  scope: { groups: number; students: number; online: number; onsite: number; accountability_groups: number; birthdays_this_week: number };
  attendance: { days: number; late_after: string; overall: { present: number; late: number; absent: number; excused: number; attendance_rate: number | null; punctuality: number | null };
    trend: ({ date: string } & Record<string, number>)[]; last_day: ({ date: string } & Record<string, number>) | null; follow_up: { id: number; name: string; absent: number; late: number }[] };
  covenant: { trend: { date: string; observed: number; not_observed: number; no_answer: number }[]; latest: { about: string; observed: number; not_observed: number; no_answer: number } | null };
  collectibles: { item: string; label: string; collected: number; total: number }[];
  groups: { id: number; name: string; students: number; capacity: number; attendance_rate: number | null; late_rate: number | null; id_cards: number; covenant_rate: number | null; accountability_groups: number }[];
  engagement: Record<string, number>;
  giving: { seed_givers_this_month: number; by_month?: { label: string; seed: number; prophet_offering: number }[]; awaiting_confirmation?: number; total_this_month?: number };
  office?: { registrations: { paid: number; awaiting: number; pending: number; junior: number; revenue: number; by_month: { label: string; count: number }[] };
    involvement_pending: Record<string, number>; fellows: number; ministers: number; juniors: number };
};

const day = (d: string) => new Date(d.slice(0, 10) + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
const pct = (n: number | null | undefined) => (n == null ? "—" : `${n}%`);

export function Tile({ label, value, sub, tone = "text-wine" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">{label}</p><p className={`mt-1 font-display text-4xl font-bold ${tone}`}>{value}</p>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>;
}

function Legend({ series }: { series: Series[] }) {
  return <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{series.map((s) => (
    <span key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.icon ? `${s.icon} ` : ""}{s.label}</span>))}</div>;
}

/** Vertical stacked bars with a hover tooltip per bar, a legend, and a table view. */
export function StackedBars({ rows, series, xLabel, format = (n: number) => String(n), height = 160 }: {
  rows: Record<string, number | string>[]; series: Series[]; xLabel: (r: Record<string, number | string>) => string; format?: (n: number) => string; height?: number;
}) {
  const [table, setTable] = useState(false);
  const total = (r: Record<string, number | string>) => series.reduce((a, s) => a + Number(r[s.key] ?? 0), 0);
  const max = Math.max(1, ...rows.map(total));
  if (!rows.length) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3"><Legend series={series} />
        <button onClick={() => setTable(!table)} className="shrink-0 text-xs text-wine hover:underline">{table ? "Chart" : "Table"}</button></div>
      {table ? (
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-1">Day</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-ink/5"><td className="py-1">{xLabel(r)}</td>{series.map((s) => <td key={s.key}>{format(Number(r[s.key] ?? 0))}</td>)}</tr>)}</tbody></table>
      ) : (
        <div>
          <div className="relative flex items-end gap-1.5 border-b border-[#c2c2c2]" style={{ height }}>
            {[0.5, 1].map((g) => <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-[#e7e7e7]" style={{ bottom: `${g * 100}%` }} />)}
            {rows.map((r, i) => {
              const t = total(r);
              return (
                <div key={i} className="group relative flex h-full flex-1 flex-col justify-end" tabIndex={0}>
                  <div className="flex flex-col-reverse gap-[2px] overflow-hidden rounded-t" style={{ height: `${(t / max) * 100}%` }}>
                    {series.map((s) => { const v = Number(r[s.key] ?? 0); return v ? <div key={s.key} style={{ background: s.color, flexGrow: v }} /> : null; })}
                  </div>
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-40 -translate-x-1/2 rounded-lg bg-ink p-2 text-xs text-white shadow-lg group-hover:block group-focus:block">
                    <p className="mb-1 font-semibold">{xLabel(r)}</p>
                    {series.map((s) => <p key={s.key} className="flex justify-between gap-2"><span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: s.color }} />{s.label}</span><span>{format(Number(r[s.key] ?? 0))}</span></p>)}
                  </div>
                </div>);
            })}
          </div>
          <div className="mt-1 flex gap-1.5">{rows.map((r, i) => <span key={i} className="flex-1 truncate text-center text-[10px] text-muted">{xLabel(r)}</span>)}</div>
        </div>
      )}
    </div>
  );
}

/** Horizontal meter: one value out of a total, labelled. */
export function Meter({ label, value, total, color = "#5b2fd0" }: { label: string; value: number; total: number; color?: string }) {
  const p = total ? Math.round((value / total) * 100) : 0;
  return (
    <div><div className="flex justify-between text-sm"><span>{label}</span><span className="text-muted">{value}/{total} · {p}%</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full" style={{ width: `${p}%`, background: color }} /></div></div>
  );
}

export function AnalyticsDashboard({ path, office = false, title = "Analytics", groupsLink }: { path: string; office?: boolean; title?: string; groupsLink?: string }) {
  const { data: a, loading } = useApi<A>(path);
  if (loading || !a) return <Spinner />;
  const o = a.attendance.overall;
  const att = ["present", "late", "absent", "excused"].map((k) => ({ key: k, ...ST[k as keyof typeof ST] }));
  const eng = a.engagement;
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">{title}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Students" value={a.scope.students} sub={`${a.scope.onsite} onsite · ${a.scope.online} online · ${a.scope.groups} group${a.scope.groups === 1 ? "" : "s"}`} />
        <Tile label="Attendance" value={pct(o.attendance_rate)} sub={`Over ${a.attendance.days} register day${a.attendance.days === 1 ? "" : "s"} · late counts as attended`} tone="text-[#006c10]" />
        <Tile label="On time" value={pct(o.punctuality)} sub={`${o.late} late arrival${o.late === 1 ? "" : "s"} (after ${a.attendance.late_after})`} />
        <Tile label="Covenant time" value={a.covenant.latest ? `${a.covenant.latest.observed}/${a.scope.students}` : "—"} sub={a.covenant.latest ? `observed on ${day(a.covenant.latest.about)} · ${a.covenant.latest.no_answer} no answer` : "No poll yet"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-1 font-display text-xl font-bold uppercase text-wine">Attendance by meeting day</h2>
          <p className="mb-4 text-xs text-muted">Students are expected by 6:30 AM; arrivals after {a.attendance.late_after} are late.</p>
          <StackedBars rows={a.attendance.trend} series={att} xLabel={(r) => day(String(r.date))} />
        </section>
        <section className="card">
          <h2 className="mb-3 font-display text-xl font-bold uppercase text-wine">Follow up</h2>
          {!a.attendance.follow_up.length ? <p className="text-sm text-muted">No absences or late arrivals recorded.</p> : (
            <ul className="space-y-2 text-sm">{a.attendance.follow_up.map((f) => (
              <li key={f.id} className="flex justify-between gap-2"><span className="truncate">{f.name}</span>
                <span className="shrink-0 text-xs">{f.absent ? <span className="mr-2 font-semibold text-[#b42318]">✕ {f.absent} absent</span> : null}{f.late ? <span className="text-muted">⏰ {f.late} late</span> : null}</span></li>))}</ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-4 font-display text-xl font-bold uppercase text-wine">Covenant time poll</h2>
          <StackedBars rows={a.covenant.trend} xLabel={(r) => day(String(r.date))} series={[
            { key: "observed", label: "Observed", color: ST.present.color, icon: "✓" }, { key: "not_observed", label: "Did not observe", color: ST.absent.color, icon: "✕" },
            { key: "no_answer", label: "No answer", color: "#c2c2c2", icon: "–" }]} />
        </section>
        <section className="card space-y-3">
          <h2 className="font-display text-xl font-bold uppercase text-wine">Collectibles</h2>
          {a.collectibles.map((c) => <Meter key={c.item} label={c.label} value={c.collected} total={c.total} />)}
        </section>
      </div>

      {a.groups.length > 1 && (
        <section className="card overflow-x-auto p-0">
          <div className="flex items-center justify-between px-5 pt-5"><h2 className="font-display text-xl font-bold uppercase text-wine">Groups</h2>{groupsLink && <Link href={groupsLink} className="text-sm text-wine hover:underline">Manage</Link>}</div>
          <table className="table"><thead><tr><th>Group</th><th>Students</th><th>Attendance</th><th>Late</th><th>ID cards</th><th>Covenant time</th><th>Accountability</th></tr></thead>
            <tbody>{a.groups.map((g) => (
              <tr key={g.id}><td className="font-semibold">{g.name}</td><td>{g.students}/{g.capacity}</td>
                <td><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-sand"><div className="h-full bg-[#0aac23]" style={{ width: `${g.attendance_rate ?? 0}%` }} /></div>{pct(g.attendance_rate)}</div></td>
                <td>{pct(g.late_rate)}</td><td>{g.id_cards}/{g.students}</td><td>{pct(g.covenant_rate)}</td><td>{g.accountability_groups}</td></tr>))}</tbody></table>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Devotionals · 7 days" value={eng.devotionals_7d} sub={`${eng.devotional_students_7d} students did the devotional`} />
        <Tile label="Messages opened" value={eng.messages_sent ? `${Math.round((eng.messages_opened / eng.messages_sent) * 100)}%` : "—"} sub={`${eng.messages_opened} of ${eng.messages_sent}`} />
        <Tile label="Quiz answers · 30 days" value={eng.quiz_attempts_30d} />
        <Tile label="Seed givers this month" value={a.giving.seed_givers_this_month} sub={`🎂 ${a.scope.birthdays_this_week} birthday${a.scope.birthdays_this_week === 1 ? "" : "s"} this week`} />
      </div>

      {office && a.office && a.giving.by_month && (<>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="card lg:col-span-2">
            <h2 className="mb-4 font-display text-xl font-bold uppercase text-wine">Giving by month</h2>
            <StackedBars rows={a.giving.by_month} xLabel={(r) => String(r.label)} format={(n) => naira(n)}
              series={[{ key: "seed", ...GIVING.seed }, { key: "prophet_offering", ...GIVING.prophet_offering }]} />
          </section>
          <div className="space-y-4">
            <Tile label="Given this month" value={naira(a.giving.total_this_month ?? 0)} sub={<Link href="/admin/giving" className="text-wine hover:underline">{a.giving.awaiting_confirmation} transfer(s) to confirm →</Link>} />
            <Tile label="Registrations paid" value={a.office.registrations.paid} sub={`${naira(a.office.registrations.revenue)} · ${a.office.registrations.awaiting} to confirm · ${a.office.registrations.junior} Ruach Junior`} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Ruach Fellows" value={a.office.fellows} />
          <Tile label="Ruach ministers" value={a.office.ministers} />
          <Tile label="Ruach Junior children" value={a.office.juniors} />
          <Tile label="Requests to answer" value={Object.values(a.office.involvement_pending).reduce((x, y) => x + y, 0)}
            sub={<Link href="/admin/involvement" className="text-wine hover:underline">{Object.entries(a.office.involvement_pending).map(([k, v]) => `${v} ${k}`).join(" · ") || "None"}</Link>} />
        </div>
      </>)}
    </div>
  );
}
