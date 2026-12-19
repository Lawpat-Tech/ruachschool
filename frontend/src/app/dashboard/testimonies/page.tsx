"use client";
import { useState } from "react";
import { Alert, Empty, Progress, StatusBadge } from "@/components/ui";
import { fmtDate, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type T = { id: number; type: string; title: string; status: string; created_at: string };

export default function MyTestimonies() {
  const { data, reload } = useApi<T[]>("/student/testimonies");
  const [type, setType] = useState<"article" | "video">("article");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null); setOk(null);
    const form = new FormData(e.currentTarget); form.set("type", type);
    const el = e.currentTarget;
    try { await upload("/student/testimonies", form, setPct); setOk("Thank you! Your testimony will appear publicly once approved."); el.reset(); reload(); }
    catch (err) { setError((err as Error).message); } finally { setPct(null); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">Share your testimony</h1>
      <form onSubmit={submit} className="card space-y-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setType("article")} className={type === "article" ? "btn-primary" : "btn-ghost"}>Written</button>
          <button type="button" onClick={() => setType("video")} className={type === "video" ? "btn-primary" : "btn-ghost"}>Video</button>
        </div>
        <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required className="input" /></div>
        {type === "article"
          ? <div><label className="label" htmlFor="body">Your testimony</label><textarea id="body" name="body" rows={8} required className="input" /></div>
          : <div><label className="label" htmlFor="video">Video file (MP4, MOV or WebM)</label><input id="video" name="video" type="file" accept="video/*" required className="input" />
              <label className="label mt-3" htmlFor="vbody">Short description (optional)</label><textarea id="vbody" name="body" rows={3} className="input" /></div>}
        {pct !== null && <Progress value={pct} label="Uploading" />}
        {error && <Alert>{error}</Alert>}{ok && <Alert kind="success">{ok}</Alert>}
        <button className="btn-primary" disabled={pct !== null}>Submit testimony</button>
      </form>
      <h2 className="text-2xl font-semibold">My submissions</h2>
      {!data?.length ? <Empty>You haven&apos;t shared a testimony yet.</Empty> : (
        <div className="card p-0"><table className="table"><thead><tr><th>Title</th><th>Type</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>{data.map((t) => <tr key={t.id}><td>{t.title}</td><td>{t.type}</td><td>{fmtDate(t.created_at)}</td><td><StatusBadge status={t.status} /></td></tr>)}</tbody></table></div>
      )}
    </div>
  );
}
