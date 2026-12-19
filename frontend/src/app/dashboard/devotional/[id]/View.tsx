"use client";
import { useRouteId } from "@/lib/route";
import Link from "next/link";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type D = { id: number; date: string; title: string; scripture: string; body: string; prayer?: string; confession?: string; entry: { journal?: string; completed_at: string } | null };

function Devotional({ id }: { id: string }) {
  const { data, loading, reload } = useApi<D>(`/student/devotionals/${id}`);
  const [journal, setJournal] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (loading || !data) return <Spinner />;
  const text = journal ?? data.entry?.journal ?? "";
  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <Link href="/dashboard/devotional" className="text-sm text-wine">← All devotionals</Link>
      <div><p className="text-sm text-muted">{fmtDate(data.date)}</p><h1 className="text-4xl font-bold uppercase text-wine">{data.title}</h1><p className="mt-1 font-serif text-xl italic text-gold">{data.scripture}</p></div>
      <div className="whitespace-pre-line leading-relaxed">{data.body}</div>
      {data.prayer && <div className="card bg-sand"><h2 className="text-xl font-semibold text-wine">Prayer</h2><p className="mt-2 whitespace-pre-line text-sm">{data.prayer}</p></div>}
      {data.confession && <div className="card bg-sand"><h2 className="text-xl font-semibold text-wine">Confession</h2><p className="mt-2 whitespace-pre-line text-sm">{data.confession}</p></div>}
      <div className="card space-y-3">
        <label className="label" htmlFor="journal">My journal — what is God saying to me?</label>
        <textarea id="journal" rows={5} className="input" value={text} onChange={(e) => setJournal(e.target.value)} />
        {msg && <Alert kind="success">{msg}</Alert>}
        <button className="btn-primary" onClick={async () => { await api(`/student/devotionals/${id}/complete`, { method: "POST", json: { journal: text } }); setMsg("Saved. God bless your covenant time!"); reload(); }}>
          {data.entry ? "Update journal" : "Mark as completed"}</button>
      </div>
    </article>
  );
}

export default function View() {
  const id = useRouteId();
  return id ? <Devotional key={id} id={id} /> : null;
}
