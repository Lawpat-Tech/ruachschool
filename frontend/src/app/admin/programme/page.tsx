"use client";
import { Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Cohort = { id: number; name: string; starts_on: string; ends_on: string; is_active: boolean; registration_open: boolean };
type Camp = { id: number; name: string; position: number; level: number; month?: number | null; description?: string };

export default function Programme() {
  const cohorts = useApi<Cohort[]>("/admin/cohorts");
  const camps = useApi<Camp[]>("/admin/camps");
  if (cohorts.loading || camps.loading) return <Spinner />;
  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold uppercase text-wine">Cohorts & camps</h1>
      <section className="card space-y-4">
        <h2 className="text-2xl font-semibold">Camps</h2>
        <p className="text-sm text-muted">Entering a camp raises a student to at least its level, which unlocks audio messages for that level.</p>
        {camps.data?.map((c) => (
          <form key={c.id} className="grid gap-3 border-t border-ink/5 pt-4 sm:grid-cols-[1fr_5rem_7rem_2fr_auto]" onSubmit={async (e) => { e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)); await api(`/admin/camps/${c.id}`, { method: "PUT", json: { ...f, level: Number(f.level), month: f.month ? Number(f.month) : null } }); camps.reload(); }}>
            <input name="name" defaultValue={c.name} className="input" aria-label="Camp name" />
            <input name="level" type="number" min={0} defaultValue={c.level} className="input" aria-label="Level" title="Level" />
            <select name="month" defaultValue={c.month ?? ""} className="input" aria-label="Month held"><option value="">Month: TBA</option>{[1, 2, 3, 4, 5, 6].map((m) => <option key={m} value={m}>Month {m}</option>)}</select>
            <input name="description" defaultValue={c.description ?? ""} className="input" aria-label="Description" />
            <button className="btn-ghost">Save</button>
          </form>))}
      </section>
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
