"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Alert, Empty, Modal, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type P = { id: number; name: string; email?: string };
type G = { id: number; number: number | null; name: string; capacity: number; description?: string | null; students_count: number;
  pastor?: P | null; assistants: P[]; cohort?: { id: number; name: string } | null };
type C = { id: number; name: string; is_active?: boolean };

export default function Groups() {
  const { can } = useAuth();
  const manage = can("users.manage");
  const { data: cohorts } = useApi<C[]>("/admin/cohorts");
  const [cohort, setCohort] = useState<number | "">("");
  useEffect(() => { if (cohort === "" && cohorts?.length) setCohort((cohorts.find((c) => c.is_active) ?? cohorts[0]).id); }, [cohorts, cohort]);
  const { data, loading, reload } = useApi<G[]>(`/admin/groups${cohort ? `?cohort_id=${cohort}` : ""}`);
  const { data: pastors } = useApi<P[]>("/admin/pastors");
  const [edit, setEdit] = useState<G | "new" | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function autoAssign() {
    if (!cohort) return;
    try { const r = await api<{ assigned: number }>("/admin/groups/auto-assign", { method: "POST", json: { cohort_id: cohort } });
      setMsg({ kind: "success", text: r.assigned ? `${r.assigned} student(s) placed into groups and accountability groups.` : "Every student already has a group." }); reload(); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }
  async function remove(g: G) {
    if (!confirm(`Delete ${g.name}? Its ${g.students_count} student(s) will be left without a group, pastor or accountability group.`)) return;
    await api(`/admin/groups/${g.id}`, { method: "DELETE" }); reload();
  }

  const total = data?.reduce((n, g) => n + g.students_count, 0) ?? 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Groups</h1>
          <p className="max-w-2xl text-muted">Groups 1–15 of 50–100 students, each overseen by a group pastor (a Ruach minister) and usually two assistants. New students are placed automatically when their registration is confirmed.</p></div>
        <div className="flex flex-wrap gap-2">
          <select value={cohort} onChange={(e) => setCohort(Number(e.target.value))} className="input w-56" aria-label="Intake">{cohorts?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          {manage && <button onClick={autoAssign} className="btn-ghost">Place students without a group</button>}
          {manage && <button onClick={() => setEdit("new")} className="btn-primary">+ New group</button>}
        </div>
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {loading ? <Spinner /> : !data?.length ? <Empty>No groups yet for this intake. They are created automatically as students enrol, or create one now.</Empty> : (<>
        <p className="text-sm text-muted">{data.length} group{data.length === 1 ? "" : "s"} · {total} students</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((g) => {
            const pct = Math.min(100, Math.round((g.students_count / (g.capacity || 100)) * 100));
            return (
              <div key={g.id} className="card">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-wine font-display text-xl font-bold text-cream">{g.number ?? "–"}</span>
                  <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-bold uppercase text-wine">{g.name}</h2>
                    <p className="text-xs text-muted">{g.students_count} / {g.capacity} students</p></div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand"><div className={`h-full ${pct >= 100 ? "bg-flame" : "bg-wine"}`} style={{ width: `${pct}%` }} /></div>
                <ul className="mt-4 space-y-2 text-sm">
                  <li className="flex items-center gap-2"><Avatar name={g.pastor?.name ?? "?"} size={28} /><span><strong>{g.pastor?.name ?? "No group pastor yet"}</strong> <span className="text-muted">· Group pastor</span></span></li>
                  {g.assistants.map((a) => <li key={a.id} className="flex items-center gap-2"><Avatar name={a.name} size={28} /><span>{a.name} <span className="text-muted">· Assistant</span></span></li>)}
                  {g.assistants.length < 2 && <li className="text-xs text-muted">{2 - g.assistants.length} assistant slot{g.assistants.length === 1 ? "" : "s"} open</li>}
                </ul>
                <div className="mt-4 flex gap-4 text-sm">
                  <Link href={`/admin/users?role=student&group=${g.id}`} className="text-wine hover:underline">Students</Link>
                  {manage && <button onClick={() => setEdit(g)} className="text-wine hover:underline">Edit</button>}
                  {manage && <button onClick={() => remove(g)} className="text-red-700 hover:underline">Delete</button>}
                </div>
              </div>
            );
          })}
        </div>
      </>)}
      {edit && <GroupForm group={edit === "new" ? null : edit} cohorts={cohorts ?? []} cohort={cohort || null} pastors={pastors ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

function GroupForm({ group, cohorts, cohort, pastors, onClose, onSaved }: { group: G | null; cohorts: C[]; cohort: number | null; pastors: P[]; onClose: () => void; onSaved: () => void }) {
  const [assistants, setAssistants] = useState<number[]>(group?.assistants.map((a) => a.id) ?? []);
  const [pastor, setPastor] = useState<number | "">(group?.pastor?.id ?? "");
  const [err, setErr] = useState<string | null>(null);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const json = { number: f.number ? Number(f.number) : null, name: f.name || null, capacity: Number(f.capacity), description: f.description || null,
      cohort_id: f.cohort_id ? Number(f.cohort_id) : null, pastor_id: pastor || null, assistant_ids: assistants };
    try { await api(group ? `/admin/groups/${group.id}` : "/admin/groups", { method: group ? "PUT" : "POST", json }); onSaved(); }
    catch (x) { setErr((x as Error).message); }
  }
  return (
    <Modal title={group ? `Edit ${group.name}` : "New group"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="g-number">Number</label><input id="g-number" name="number" type="number" min={1} max={50} defaultValue={group?.number ?? ""} placeholder="Next free" className="input" /></div>
        <div><label className="label" htmlFor="g-cap">Capacity</label><input id="g-cap" name="capacity" type="number" min={10} max={500} defaultValue={group?.capacity ?? 100} className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="g-name">Name (optional)</label><input id="g-name" name="name" defaultValue={group?.name} placeholder="Defaults to “Group N”" className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="g-cohort">Intake</label>
          <select id="g-cohort" name="cohort_id" defaultValue={group?.cohort?.id ?? cohort ?? ""} className="input"><option value="">—</option>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="g-pastor">Group pastor</label>
          <select id="g-pastor" value={pastor} onChange={(e) => { const v = e.target.value ? Number(e.target.value) : ""; setPastor(v); setAssistants((a) => a.filter((x) => x !== v)); }} className="input">
            <option value="">— None yet —</option>{pastors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <fieldset className="sm:col-span-2"><legend className="label">Assistants (usually two)</legend>
          <div className="grid max-h-44 gap-1 overflow-y-auto rounded-xl border border-ink/10 p-2 sm:grid-cols-2">
            {pastors.filter((p) => p.id !== pastor).map((p) => (
              <label key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-sand">
                <input type="checkbox" checked={assistants.includes(p.id)} onChange={(e) => setAssistants((a) => e.target.checked ? [...a, p.id] : a.filter((x) => x !== p.id))} className="accent-wine" />{p.name}</label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Group pastors and assistants are Ruach ministers with the Pastor role.</p></fieldset>
        <div className="sm:col-span-2"><label className="label" htmlFor="g-desc">Notes</label><textarea id="g-desc" name="description" rows={2} defaultValue={group?.description ?? ""} className="input" /></div>
        {err && <div className="sm:col-span-2"><Alert>{err}</Alert></div>}
        <button className="btn-primary sm:col-span-2">Save group</button>
      </form>
    </Modal>
  );
}
