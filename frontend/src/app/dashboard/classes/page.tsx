"use client";
import { useState } from "react";
import { Alert, Empty, Modal, Player, Spinner, type Playback } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type C = { id: number; title: string; minister: string; held_on: string; camp?: string; description?: string; is_live_today: boolean; has_recording: boolean; attended: boolean };

export default function Classes() {
  const { data, loading } = useApi<C[]>("/student/classes");
  const [watch, setWatch] = useState<{ title: string; playback: Playback } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function join(c: C) {
    setError(null);
    try { const r = await api<{ live_url: string }>(`/student/classes/${c.id}/join`, { method: "POST" }); window.open(r.live_url, "_blank", "noopener"); }
    catch (e) { setError((e as Error).message); }
  }
  async function play(c: C) {
    setError(null);
    try { setWatch(await api(`/student/classes/${c.id}/recording`)); } catch (e) { setError((e as Error).message); }
  }

  if (loading) return <Spinner />;
  const live = data?.filter((c) => c.is_live_today) ?? [];
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">Classes & recordings</h1>
      {error && <Alert>{error}</Alert>}
      {live.map((c) => (
        <div key={c.id} className="card flex flex-wrap items-center justify-between gap-4 bg-wine text-cream">
          <div><span className="badge bg-red-500 text-white">● LIVE TODAY</span><h2 className="mt-2 text-2xl font-semibold">{c.title}</h2><p className="text-sm text-cream/75">6:30 AM – 12:00 PM · {c.minister}</p></div>
          <button onClick={() => join(c)} className="btn-gold">Join live class</button>
        </div>
      ))}
      {!data?.length ? <Empty>No classes have been scheduled yet.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Date</th><th>Class</th><th>Camp</th><th>Attended</th><th /></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">{fmtDate(c.held_on)}</td>
                <td><p className="font-semibold">{c.title}</p><p className="text-xs text-muted">{c.minister}</p></td>
                <td>{c.camp ?? "—"}</td>
                <td>{c.attended ? "✓" : "—"}</td>
                <td className="text-right">{c.has_recording ? <button onClick={() => play(c)} className="btn-ghost py-1.5">▶ Watch</button> : <span className="text-xs text-muted">No recording</span>}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {watch && <Modal title={watch.title} onClose={() => setWatch(null)}><Player playback={watch.playback} /></Modal>}
    </div>
  );
}
