"use client";
import { useState } from "react";
import { Alert, Empty, Progress, StatusBadge } from "@/components/ui";
import { fmtDate, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type U = { id: number; title: string; description?: string; created_at: string; media: { status: string } };

export default function Uploads() {
  const { data, reload } = useApi<U[]>("/student/uploads");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    const el = e.currentTarget;
    try { await upload("/student/uploads", new FormData(el), setPct); el.reset(); reload(); }
    catch (err) { setError((err as Error).message); } finally { setPct(null); }
  }

  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">My videos</h1><p className="text-muted">Upload assignments, reflections or other videos for the school. They are stored privately.</p></div>
      <form onSubmit={submit} className="card space-y-4">
        <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required className="input" /></div>
        <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" rows={3} className="input" /></div>
        <div><label className="label" htmlFor="video">Video file</label><input id="video" name="video" type="file" accept="video/*" required className="input" /></div>
        {pct !== null && <Progress value={pct} label="Uploading" />}
        {error && <Alert>{error}</Alert>}
        <button className="btn-primary" disabled={pct !== null}>Upload video</button>
      </form>
      {!data?.length ? <Empty>No uploads yet.</Empty> : (
        <div className="card p-0"><table className="table"><thead><tr><th>Title</th><th>Uploaded</th><th>Status</th></tr></thead>
          <tbody>{data.map((u) => <tr key={u.id}><td><p className="font-semibold">{u.title}</p><p className="text-xs text-muted">{u.description}</p></td><td>{fmtDate(u.created_at)}</td><td><StatusBadge status={u.media.status} /></td></tr>)}</tbody></table></div>
      )}
    </div>
  );
}
