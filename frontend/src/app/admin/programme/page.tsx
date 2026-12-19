"use client";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { campDays, type CampInfo } from "@/components/Camp";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Cohort = { id: number; name: string; starts_on: string; ends_on: string; is_active: boolean; registration_open: boolean };
type Camp = { id: number; name: string; position: number; level: number; month?: number | null; description?: string; days: number; first_day: string };
const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export default function Programme() {
  const cohorts = useApi<Cohort[]>("/admin/cohorts");
  const camps = useApi<Camp[]>("/admin/camps");
  if (cohorts.loading || camps.loading) return <Spinner />;
  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold uppercase text-wine">Cohorts & camps</h1>
      <section className="card space-y-4">
        <h2 className="text-2xl font-semibold">Camps</h2>
        <p className="text-sm text-muted">Entering a camp raises a student to at least its level, which unlocks audio messages for that level. Attendance is taken morning and evening on each camp day (Alpha: 3 days from Thursday; Kratos: 2 days from Friday).</p>
        {camps.data?.map((c) => (
          <form key={c.id} className="grid gap-3 border-t border-ink/5 pt-4 sm:grid-cols-[1fr_5rem_7rem_6rem_7.5rem_2fr_auto]" onSubmit={async (e) => { e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)); await api(`/admin/camps/${c.id}`, { method: "PUT", json: { ...f, level: Number(f.level), month: f.month ? Number(f.month) : null, days: Number(f.days) } }); camps.reload(); }}>
            <input name="name" defaultValue={c.name} className="input" aria-label="Camp name" />
            <input name="level" type="number" min={0} defaultValue={c.level} className="input" aria-label="Level" title="Level" />
            <select name="month" defaultValue={c.month ?? ""} className="input" aria-label="Month held"><option value="">Month: TBA</option>{[1, 2, 3, 4, 5, 6].map((m) => <option key={m} value={m}>Month {m}</option>)}</select>
            <select name="days" defaultValue={c.days} className="input" aria-label="Number of days" title="Camp days (morning and evening attendance each day)">{[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>)}</select>
            <select name="first_day" defaultValue={c.first_day} className="input" aria-label="Starts on (weekday)" title="Weekday the camp starts">{WEEKDAYS.map((d) => <option key={d} value={d}>From {d.slice(0, 1).toUpperCase() + d.slice(1, 3)}</option>)}</select>
            <input name="description" defaultValue={c.description ?? ""} className="input" aria-label="Description" />
            <button className="btn-ghost">Save</button>
          </form>))}
      </section>
      {!!cohorts.data?.length && <CampDates cohorts={cohorts.data} />}
      <section className="card space-y-4">
        <h2 className="text-2xl font-semibold">Cohorts</h2>
        <table className="table"><thead><tr><th>Name</th><th>Dates</th><th>Active</th><th>Registration</th><th /></tr></thead>
          <tbody>{cohorts.data?.map((c) => (
            <tr key={c.id}><td className="font-semibold">{c.name}</td><td>{fmtDate(c.starts_on)} – {fmtDate(c.ends_on)}</td><td>{c.is_active ? "Yes" : "No"}</td><td>{c.registration_open ? "Open" : "Closed"}</td>
              <td className="space-x-3 text-right">
                <button className="text-wine hover:underline" onClick={async () => { await api(`/admin/cohorts/${c.id}`, { method: "PUT", json: { ...c, starts_on: c.starts_on.slice(0, 10), ends_on: c.ends_on.slice(0, 10), registration_open: !c.registration_open } }); cohorts.reload(); }}>
                  {c.registration_open ? "Close registration" : "Open registration"}</button>
                <button className="text-wine hover:underline" onClick={async () => { await api(`/admin/cohorts/${c.id}`, { method: "PUT", json: { ...c, starts_on: c.starts_on.slice(0, 10), ends_on: c.ends_on.slice(0, 10), is_active: !c.is_active } }); cohorts.reload(); }}>
                  {c.is_active ? "Deactivate" : "Activate"}</button></td></tr>))}</tbody></table>
        <form className="grid gap-3 border-t border-ink/5 pt-4 sm:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); const el = e.currentTarget;
          const f = Object.fromEntries(new FormData(el)); try { await api("/admin/cohorts", { method: "POST", json: { ...f, is_active: true, registration_open: true } }); el.reset(); cohorts.reload(); } catch (x) { alert((x as Error).message); } }}>
          <input name="name" required placeholder="e.g. 2027 Second Cohort" className="input" aria-label="Cohort name" />
          <input name="starts_on" type="date" required className="input" aria-label="Start date" />
          <input name="ends_on" type="date" required className="input" aria-label="End date" />
          <button className="btn-primary">Add cohort</button>
        </form>
        <p className="text-xs text-muted">Each new cohort gets its own community automatically.</p>
      </section>
    </div>
  );
}

/** When each camp holds for an intake: students are asked whether they are coming. */
function CampDates({ cohorts }: { cohorts: Cohort[] }) {
  const [cohort, setCohort] = useState(String(cohorts.find((c) => c.is_active)?.id ?? cohorts[0].id));
  const { data, reload } = useApi<CampInfo[]>(`/admin/camp-dates?cohort_id=${cohort}`);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-semibold">Camp dates</h2><p className="text-sm text-muted">Set the first day of each camp for the intake. Students are then asked on their dashboard whether they are coming.</p></div>
        <div><label className="label" htmlFor="cd-cohort">Intake</label>
          <select id="cd-cohort" className="input" value={cohort} onChange={(e) => setCohort(e.target.value)}>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      </div>
      {data?.map((c) => (
        <form key={`${cohort}-${c.id}`} className="flex flex-wrap items-end gap-3 border-t border-ink/5 pt-3" onSubmit={async (e) => {
          e.preventDefault(); setMsg(null); const f = new FormData(e.currentTarget);
          try { await api(`/admin/camps/${c.id}/date`, { method: "POST", json: { cohort_id: Number(cohort), starts_on: f.get("starts_on") || null } }); setMsg(`${c.name} saved.`); reload(); }
          catch (x) { setMsg((x as Error).message); }
        }}>
          <div className="min-w-[10rem] flex-1"><p className="font-semibold">{c.name}</p><p className="text-xs text-muted">{c.days} days · {campDays(c)}</p></div>
          <div><label className="label" htmlFor={`cd-${c.id}`}>First day</label><input id={`cd-${c.id}`} name="starts_on" type="date" defaultValue={c.starts_on ?? ""} className="input" /></div>
          <button className="btn-ghost">Save</button>
        </form>))}
      {msg && <Alert kind="info">{msg}</Alert>}
    </section>
  );
}
