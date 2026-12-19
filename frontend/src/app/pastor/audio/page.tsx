"use client";
import { useState } from "react";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api, fmtDate, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type A = { id: number; title: string; speaker?: string | null; description?: string | null; group?: { name: string } | null; uploader?: { name: string } | null; created_at: string };

export default function Page() {
  const { data, loading, reload } = useApi<A[]>("/send/audio");
  const { data: opts } = useApi<{ groups: { id: number; name: string }[] }>("/send/options");
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(null); const form = e.currentTarget; setPct(0);
    try { await upload("/send/audio", new FormData(form), setPct); form.reset(); setMsg({ kind: "success", text: "Uploaded. Your group members can listen to it under Audio messages, and they were notified." }); reload(); }
    catch (x) { setMsg({ kind: "error", text: (x as Error).message }); } finally { setPct(null); }
  }
  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Group audio</h1><p className="text-muted">Upload an MP3 for your group: a teaching, prayer session or message. Only your group&apos;s members see it.</p></div>
      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="au-t">Title</label><input id="au-t" name="title" required className="input" /></div>
        <div><label className="label" htmlFor="au-g">Group</label><select id="au-g" name="student_group_id" required className="input">{opts?.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
        <div><label className="label" htmlFor="au-s">Speaker</label><input id="au-s" name="speaker" placeholder="Defaults to you" className="input" /></div>
        <div><label className="label" htmlFor="au-f">MP3 file</label><input id="au-f" name="file" type="file" accept="audio/mpeg,.mp3,.m4a" required className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="au-d">Description (optional)</label><textarea id="au-d" name="description" rows={2} className="input" /></div>
        {msg && <div className="sm:col-span-2"><Alert kind={msg.kind}>{msg.text}</Alert></div>}
        <button disabled={pct !== null} className="btn-primary sm:col-span-2">{pct !== null ? `Uploading… ${pct}%` : "Upload to my group"}</button>
      </form>
      {loading ? <Spinner /> : !data?.length ? <Empty>No group audio yet.</Empty> : (
        <ul className="card divide-y divide-ink/5 p-0">{data.map((a) => (
          <li key={a.id} className="flex items-center gap-3 px-5 py-3"><span className="text-2xl">🎧</span>
            <div className="min-w-0 flex-1"><p className="font-semibold">{a.title}</p><p className="text-xs text-muted">{a.group?.name ?? "All groups"} · {a.speaker} · {fmtDate(a.created_at)}</p></div>
            <button onClick={async () => { if (confirm(`Delete “${a.title}”?`)) { await api(`/send/audio/${a.id}`, { method: "DELETE" }); reload(); } }} className="text-sm text-red-700 hover:underline">Delete</button></li>))}</ul>
      )}
    </div>
  );
}
