"use client";
import { useState } from "react";
import { Empty, Spinner } from "./ui";
import { api, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type J = { id: number; name: string; age: number; age_group: string; matric_no: string; gender?: string | null; school_class?: string | null; medical_notes?: string | null;
  guardian_name: string; guardian_phone: string; guardian_email: string; guardian_relationship?: string | null; attendance_mode: string; status: string; minister?: { id: number; name: string } | null };
type Summary = { by_age_group: Record<string, number>; total: number; ministers: { id: number; name: string; junior_students_count: number }[] };

/** Ruach Junior roll: used by the office and by Ruach Junior ministers. */
export default function JuniorRoll() {
  const { can, hasRole } = useAuth();
  const manage = can("junior.manage");
  const [age, setAge] = useState(""); const [q, setQ] = useState(""); const [mine, setMine] = useState(hasRole("junior_minister") && !manage);
  const { data, loading, reload } = useApi<Paginated<J>>(`/junior/students?age_group=${age}&q=${encodeURIComponent(q)}${mine ? "&mine=1" : ""}`);
  const { data: sum } = useApi<Summary>("/junior/summary");

  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Ruach Junior</h1>
        <p className="text-muted">Children aged 9–20, trained in the Ruach Junior section while their parents are in the main auditorium.</p></div>
      {sum && (
        <div className="grid gap-3 sm:grid-cols-4">
          <button onClick={() => setAge("")} className={`card text-left ${age === "" ? "ring-2 ring-wine" : ""}`}><p className="font-display text-3xl font-bold text-wine">{sum.total}</p><p className="text-sm text-muted">All children</p></button>
          {["9-12", "13-16", "17-20"].map((g) => (
            <button key={g} onClick={() => setAge(g)} className={`card text-left ${age === g ? "ring-2 ring-wine" : ""}`}>
              <p className="font-display text-3xl font-bold text-flame">{sum.by_age_group[g] ?? 0}</p><p className="text-sm text-muted">Ages {g}</p></button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search child, parent or number…" className="input w-72" aria-label="Search" />
        {hasRole("junior_minister") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="accent-wine" />Only children assigned to me</label>}
      </div>
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No children found.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Child</th><th>Age</th><th>Parent / guardian</th><th>Notes</th><th>Minister</th></tr></thead>
          <tbody>{data.data.map((j) => (
            <tr key={j.id}>
              <td><p className="font-semibold">{j.name}</p><p className="font-mono text-xs text-muted">{j.matric_no}</p><p className="text-xs text-muted">{j.school_class}</p></td>
              <td>{j.age}<p className="text-xs text-muted">{j.age_group} · {j.attendance_mode}</p></td>
              <td>{j.guardian_name}<p className="text-xs text-muted">{j.guardian_relationship}{j.guardian_relationship ? " · " : ""}<a href={`tel:${j.guardian_phone}`} className="text-wine">{j.guardian_phone}</a></p></td>
              <td className="max-w-[14rem] text-xs">{j.medical_notes ? <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-800">⚕ {j.medical_notes}</span> : "—"}</td>
              <td>{manage ? (
                <select value={j.minister?.id ?? ""} onChange={async (e) => { await api(`/junior/students/${j.id}`, { method: "PATCH", json: { minister_id: e.target.value ? Number(e.target.value) : null } }); reload(); }}
                  className="rounded-lg border border-ink/15 px-2 py-1 text-sm" aria-label={`Minister for ${j.name}`}>
                  <option value="">— Assign —</option>{sum?.ministers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
              ) : j.minister?.name ?? "—"}</td>
            </tr>))}</tbody></table></div>
      )}
      {manage && sum && !sum.ministers.length && <p className="text-sm text-muted">No Ruach Junior ministers yet. Add one in Students & ministers → Add Ruach minister, with the “junior minister” role.</p>}
    </div>
  );
}
