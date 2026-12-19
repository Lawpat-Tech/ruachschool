"use client";
import { useState } from "react";
import { Alert, Modal, Spinner } from "@/components/ui";
import { api, fmtDate, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type D = { id: number; date: string; title: string; scripture: string; body: string; prayer?: string; confession?: string; camp_id?: number };

export default function DevotionalsAdmin() {
  const { data, loading, reload } = useApi<Paginated<D>>("/admin/devotionals");
  const [edit, setEdit] = useState<Partial<D> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    const json = Object.fromEntries(new FormData(e.currentTarget));
    try { await api(edit?.id ? `/admin/devotionals/${edit.id}` : "/admin/devotionals", { method: edit?.id ? "PUT" : "POST", json }); setEdit(null); reload(); }
    catch (x) { setError((x as Error).message); }
  }

  if (loading) return <Spinner />;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-4xl font-bold uppercase text-wine">Devotionals</h1>
        <button className="btn-primary" onClick={() => setEdit({ date: new Date().toISOString().slice(0, 10) })}>+ New devotional</button></div>
      <div className="card overflow-x-auto p-0"><table className="table"><thead><tr><th>Date</th><th>Title</th><th>Scripture</th><th /></tr></thead>
        <tbody>{data?.data.map((d) => <tr key={d.id}><td className="whitespace-nowrap">{fmtDate(d.date)}</td><td className="font-semibold">{d.title}</td><td>{d.scripture}</td>
          <td className="space-x-3 text-right"><button className="text-wine hover:underline" onClick={() => setEdit(d)}>Edit</button>
            <button className="text-red-700 hover:underline" onClick={async () => { if (confirm("Delete?")) { await api(`/admin/devotionals/${d.id}`, { method: "DELETE" }); reload(); } }}>Delete</button></td></tr>)}</tbody></table></div>
      {edit && <Modal title={edit.id ? "Edit devotional" : "New devotional"} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2"><div><label className="label">Date</label><input name="date" type="date" required defaultValue={edit.date?.slice(0, 10)} className="input" /></div>
            <div><label className="label">Scripture</label><input name="scripture" required defaultValue={edit.scripture} placeholder="e.g. Acts 1:8" className="input" /></div></div>
          <div><label className="label">Title</label><input name="title" required defaultValue={edit.title} className="input" /></div>
          <div><label className="label">Message</label><textarea name="body" rows={8} required defaultValue={edit.body} className="input" /></div>
          <div><label className="label">Prayer</label><textarea name="prayer" rows={3} defaultValue={edit.prayer} className="input" /></div>
          <div><label className="label">Confession</label><textarea name="confession" rows={3} defaultValue={edit.confession} className="input" /></div>
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary">Save devotional</button>
        </form></Modal>}
    </div>
  );
}
