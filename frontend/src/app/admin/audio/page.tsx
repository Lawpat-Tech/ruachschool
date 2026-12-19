"use client";
import { useState } from "react";
import { Alert, Progress, Spinner } from "@/components/ui";
import { api, upload, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type A = { id: number; title: string; speaker: string; required_level: number; published_at: string | null; camp?: { name: string }; group?: { name: string } | null; media: { size: number } };

export default function AudioAdmin() {
  const { data, loading, reload } = useApi<Paginated<A>>("/admin/audio");
  const { data: camps } = useApi<{ id: number; name: string }[]>("/admin/camps");
  const { data: groups } = useApi<{ id: number; name: string }[]>("/admin/groups");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null); const el = e.currentTarget;
    try { await upload("/admin/audio", new FormData(el), setPct); el.reset(); reload(); } catch (x) { setError((x as Error).message); } finally { setPct(null); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">Audio messages</h1>
      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Title</label><input name="title" required className="input" /></div>
        <div><label className="label">Speaker</label><input name="speaker" defaultValue="Fr. Patrick-Grace Henry" className="input" /></div>
        <div><label className="label">For</label><select name="student_group_id" className="input"><option value="">Every group (all students)</option>{groups?.map((g) => <option key={g.id} value={g.id}>{g.name} only</option>)}</select></div>
        <div><label className="label">Camp</label><select name="camp_id" className="input"><option value="">—</option>{camps?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label">Unlock at level (0 = open to all students)</label><input name="required_level" type="number" min={0} max={20} defaultValue={0} required className="input" /></div>
        <div><label className="label">MP3 file</label><input name="file" type="file" accept=".mp3,.m4a,audio/*" required className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea name="description" rows={2} className="input" /></div>
        {pct !== null && <div className="sm:col-span-2"><Progress value={pct} label="Uploading to storage" /></div>}
        {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
        <button className="btn-primary sm:col-span-2" disabled={pct !== null}>Upload audio message</button>
      </form>
      {loading ? <Spinner /> : <div className="card overflow-x-auto p-0"><table className="table">
        <thead><tr><th>Title</th><th>Camp</th><th>Unlock level</th><th>Size</th><th>Published</th><th /></tr></thead>
        <tbody>{data?.data.map((a) => (
          <tr key={a.id}><td><p className="font-semibold">{a.title}</p><p className="text-xs text-muted">{a.speaker}</p></td><td>{a.group ? <span className="font-semibold">{a.group.name} · </span> : null}{a.camp?.name ?? (a.group ? "" : "—")}</td>
            <td><input type="number" min={0} max={20} defaultValue={a.required_level} className="input w-20 py-1" aria-label="Unlock level"
              onBlur={async (e) => { if (Number(e.target.value) !== a.required_level) { await api(`/admin/audio/${a.id}`, { method: "PATCH", json: { required_level: Number(e.target.value) } }); reload(); } }} /></td>
            <td>{(a.media.size / 1048576).toFixed(1)} MB</td>
            <td><button className="text-wine hover:underline" onClick={async () => { await api(`/admin/audio/${a.id}`, { method: "PATCH", json: { publish: !a.published_at } }); reload(); }}>{a.published_at ? "Yes — unpublish" : "No — publish"}</button></td>
            <td><button className="text-red-700 hover:underline" onClick={async () => { if (confirm("Delete this message and its file?")) { await api(`/admin/audio/${a.id}`, { method: "DELETE" }); reload(); } }}>Delete</button></td></tr>))}</tbody></table></div>}
    </div>
  );
}
