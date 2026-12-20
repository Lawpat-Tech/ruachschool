"use client";
import { useRouteId } from "@/lib/route";
import Link from "next/link";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { countWords, type InsightRecord } from "@/components/Insight";

type D = { id: number; date: string; title: string; scripture: string; body: string; prayer?: string; confession?: string; entry: { journal?: string; completed_at: string } | null };

export function Devotional({ id }: { id: string }) {
  const { data, loading, reload } = useApi<D>(`/student/devotionals/${id}`);
  const [journal, setJournal] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const rec = useApi<InsightRecord>("/me/insights");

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
        <label className="label" htmlFor="journal">My daily insight: what I understood from today&apos;s devotional, in my own words</label>
        <textarea id="journal" rows={6} className="input" value={text} onChange={(e) => setJournal(e.target.value)} />
        {rec.data && <p className="text-xs text-muted">{countWords(text)} words{countWords(text) >= rec.data.min_words ? " ✓ counts as today's daily insight" : ` · write at least ${rec.data.min_words} for it to count as your daily insight`}</p>}
        {msg && <Alert kind="success">{msg}</Alert>}
        <button className="btn-primary" onClick={async () => {
          const r = await api<{ insight_recorded?: boolean }>(`/student/devotionals/${id}/complete`, { method: "POST", json: { journal: text } });
          setMsg(r.insight_recorded ? "Saved. Your daily insight is recorded ✓" : "Saved. God bless your covenant time!"); reload(); rec.reload(); }}>
          {data.entry ? "Update" : "Mark as read and submit"}</button>
      </div>
    </article>
  );
}

export default function View() {
  const id = useRouteId();
  return id ? <Devotional key={id} id={id} /> : null;
}
