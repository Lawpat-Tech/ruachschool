"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Empty, Modal, Player, Progress, Spinner, StatusBadge, type Playback } from "@/components/ui";
import { api, fmtDate, upload, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type T = { id: number; name: string; type: string; title: string; body?: string; status: string; is_featured: boolean; created_at: string; user?: { matric_no?: string } };

function Inner() {
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
  const { data, loading, reload } = useApi<Paginated<T>>(`/admin/testimonies?status=${status}`);
  const [view, setView] = useState<(T & { video?: Playback }) | null>(null);
  const [adding, setAdding] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const review = async (t: T, json: Record<string, unknown>) => { await api(`/admin/testimonies/${t.id}`, { method: "PATCH", json: { status: t.status, ...json } }); reload(); setView(null); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl font-bold uppercase text-wine">Testimonies</h1>
        <button className="btn-primary" onClick={() => setAdding(true)}>+ Add testimony</button></div>
      <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-48" aria-label="Status"><option value="">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No testimonies.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table"><thead><tr><th>Title</th><th>By</th><th>Type</th><th>Date</th><th>Status</th><th /></tr></thead>
          <tbody>{data.data.map((t) => <tr key={t.id}><td className="font-semibold">{t.title}{t.is_featured && " ★"}</td><td>{t.name}<p className="text-xs text-muted">{t.user?.matric_no}</p></td><td>{t.type}</td><td>{fmtDate(t.created_at)}</td><td><StatusBadge status={t.status} /></td>
            <td><button className="text-wine hover:underline" onClick={async () => setView(await api(`/admin/testimonies/${t.id}`))}>Review</button></td></tr>)}</tbody></table></div>
      )}
      {view && <Modal title={view.title} onClose={() => setView(null)}>
        <p className="text-sm text-muted">{view.name} · {fmtDate(view.created_at)}</p>
        {view.video && <div className="my-4"><Player playback={view.video} /></div>}
        {view.body && <p className="mt-3 whitespace-pre-line text-sm">{view.body}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => review(view, { status: "approved" })}>Approve & publish</button>
          <button className="btn-ghost" onClick={() => review(view, { is_featured: !view.is_featured })}>{view.is_featured ? "Unfeature" : "Feature"}</button>
          <button className="btn-ghost" onClick={() => review(view, { status: "rejected" })}>Reject</button>
          <button className="text-sm text-red-700" onClick={async () => { if (confirm("Delete permanently?")) { await api(`/admin/testimonies/${view.id}`, { method: "DELETE" }); setView(null); reload(); } }}>Delete</button>
        </div></Modal>}
      {adding && <Modal title="Add testimony" onClose={() => setAdding(false)}>
        <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); setError(null);
          try { await upload("/admin/testimonies", new FormData(e.currentTarget), setPct); setAdding(false); reload(); } catch (x) { setError((x as Error).message); } finally { setPct(null); } }}>
          <input name="name" required placeholder="Name" className="input" aria-label="Name" />
          <input name="location" placeholder="Location" className="input" aria-label="Location" />
          <select name="type" className="input" aria-label="Type"><option value="article">Article</option><option value="video">Video</option></select>
          <input name="title" required placeholder="Title" className="input" aria-label="Title" />
          <textarea name="body" rows={5} placeholder="Testimony text" className="input" aria-label="Body" />
          <label className="label">Video (for video testimonies)<input name="video" type="file" accept="video/*" className="input mt-1" /></label>
          {pct !== null && <Progress value={pct} label="Uploading" />}
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary">Publish testimony</button>
        </form></Modal>}
    </div>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
