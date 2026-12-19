"use client";
import { useState } from "react";
import { Alert, Modal, Progress, Spinner } from "@/components/ui";
import { api, fmtDate, upload, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type S = { id: number; title: string; minister: string; held_on: string; live_url?: string; description?: string; camp_id?: number; cohort_id?: number; is_published: boolean;
  camp?: { name: string }; cohort?: { name: string }; recording?: { status: string; disk: string } | null };

function nextSaturday() { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7)); return d.toISOString().slice(0, 10); }

export default function Classes() {
  const { data, loading, reload } = useApi<Paginated<S>>("/admin/sessions");
  const { data: camps } = useApi<{ id: number; name: string }[]>("/admin/camps");
  const { data: cohorts } = useApi<{ id: number; name: string }[]>("/admin/cohorts");
  const [edit, setEdit] = useState<Partial<S> | null>(null);
  const [rec, setRec] = useState<S | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const json = { ...f, camp_id: f.camp_id || null, cohort_id: f.cohort_id || null, live_url: f.live_url || null, is_published: f.is_published === "on" };
    try { await api(edit?.id ? `/admin/sessions/${edit.id}` : "/admin/sessions", { method: edit?.id ? "PUT" : "POST", json }); setEdit(null); reload(); }
    catch (x) { setError((x as Error).message); }
  }
  async function sendRecording(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    try { await upload(`/admin/sessions/${rec!.id}/recording`, new FormData(e.currentTarget), setPct); setRec(null); reload(); }
    catch (x) { setError((x as Error).message); } finally { setPct(null); }
  }

  if (loading) return <Spinner />;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-4xl font-bold uppercase text-wine">Classes & recordings</h1>
        <button className="btn-primary" onClick={() => setEdit({ held_on: nextSaturday(), minister: "Fr. Patrick-Grace Henry", is_published: true })}>+ Schedule class</button></div>
      <div className="card overflow-x-auto p-0"><table className="table">
        <thead><tr><th>Date</th><th>Class</th><th>Camp / cohort</th><th>Live link</th><th>Recording</th><th /></tr></thead>
        <tbody>{data?.data.map((s) => (
          <tr key={s.id}><td className="whitespace-nowrap">{fmtDate(s.held_on)}</td><td><p className="font-semibold">{s.title}</p><p className="text-xs text-muted">{s.minister}{!s.is_published && " · draft"}</p></td>
            <td className="text-xs">{s.camp?.name ?? "—"}<br />{s.cohort?.name ?? "All cohorts"}</td><td className="text-xs">{s.live_url ? "Set" : "—"}</td>
            <td className="text-xs">{s.recording ? `${s.recording.status} (${s.recording.disk})` : "—"}</td>
            <td className="space-x-3 whitespace-nowrap text-right"><button className="text-wine hover:underline" onClick={() => setEdit(s)}>Edit</button>
              <button className="text-wine hover:underline" onClick={() => setRec(s)}>Upload recording</button>
              <button className="text-red-700 hover:underline" onClick={async () => { if (confirm("Delete this class?")) { await api(`/admin/sessions/${s.id}`, { method: "DELETE" }); reload(); } }}>Delete</button></td></tr>))}</tbody></table></div>

      {edit && <Modal title={edit.id ? "Edit class" : "Schedule class"} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Title</label><input name="title" required defaultValue={edit.title} className="input" /></div>
          <div><label className="label">Date</label><input name="held_on" type="date" required defaultValue={edit.held_on?.slice(0, 10)} className="input" /></div>
          <div><label className="label">Minister</label><input name="minister" defaultValue={edit.minister} className="input" /></div>
          <div><label className="label">Camp</label><select name="camp_id" defaultValue={edit.camp_id ?? ""} className="input"><option value="">—</option>{camps?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label">Cohort</label><select name="cohort_id" defaultValue={edit.cohort_id ?? ""} className="input"><option value="">All cohorts</option>{cohorts?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Live class link (Zoom, YouTube Live, etc.) — shown only to signed-in students on the day</label><input name="live_url" type="url" defaultValue={edit.live_url} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><textarea name="description" rows={3} defaultValue={edit.description} className="input" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_published" defaultChecked={edit.is_published} className="accent-wine" />Published</label>
          {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
          <button className="btn-primary sm:col-span-2">Save class</button>
        </form></Modal>}

      {rec && <Modal title={`Recording: ${rec.title}`} onClose={() => setRec(null)}>
        <form onSubmit={sendRecording} className="space-y-4">
          <p className="text-sm text-muted">MP4 video or MP3 audio. Stored on Cloudflare R2; if YouTube storage is on in Settings, videos are also published to YouTube as unlisted and embedded for students only.</p>
          <input name="file" type="file" accept="video/*,audio/mpeg" required className="input" aria-label="Recording file" />
          {pct !== null && <Progress value={pct} label="Uploading" />}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary" disabled={pct !== null}>Upload</button>
        </form></Modal>}
    </div>
  );
}
