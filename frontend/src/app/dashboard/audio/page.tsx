"use client";
import { useState } from "react";
import { Alert, Empty, Player, Spinner, type Playback } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type A = { id: number; title: string; speaker: string; description?: string; camp?: string; required_level: number; locked: boolean };

export default function Audio() {
  const { user } = useAuth();
  const { data, loading } = useApi<A[]>("/student/audio");
  const [playing, setPlaying] = useState<{ id: number; playback: Playback } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function play(a: A) {
    setError(null);
    try { const r = await api<{ playback: Playback }>(`/student/audio/${a.id}/play`); setPlaying({ id: a.id, playback: r.playback }); }
    catch (e) { setError((e as Error).message); }
  }

  if (loading) return <Spinner />;
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Audio messages</h1>
        <p className="text-muted">You are at <strong>level {user?.level}</strong>. Locked messages open as you grow in knowledge through the camps.</p></div>
      {error && <Alert>{error}</Alert>}
      {!data?.length ? <Empty>No audio messages yet.</Empty> : (
        <div className="space-y-3">{data.map((a) => (
          <div key={a.id} className={`card ${a.locked ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <span className={`flex h-11 w-11 items-center justify-center rounded-full text-lg ${a.locked ? "bg-zinc-200" : "bg-wine text-cream"}`}>{a.locked ? "🔒" : "♪"}</span>
                <div><p className="font-semibold">{a.title}</p><p className="text-xs text-muted">{a.speaker}{a.camp ? ` · ${a.camp}` : ""}</p></div>
              </div>
              {a.locked ? <span className="badge bg-zinc-100 text-zinc-700">Unlocks at level {a.required_level}</span>
                : <button onClick={() => play(a)} className="btn-primary py-1.5">▶ Play</button>}
            </div>
            {a.description && <p className="mt-3 text-sm text-muted">{a.description}</p>}
            {playing?.id === a.id && <div className="mt-4"><Player playback={playing.playback} audio /></div>}
          </div>))}
        </div>
      )}
    </div>
  );
}
