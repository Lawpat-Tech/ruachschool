"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Empty, Modal, Spinner } from "@/components/ui";
import { API_URL, api, fmtDate, getToken, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

export type Insight = {
  id: number; date: string; body?: string | null; source: "online" | "paper"; has_photo: boolean; photo_url?: string | null;
  words: number; devotional?: { id: number; title: string; scripture: string } | null; recorded_by?: string | null; updated_at: string;
};
export type InsightRecord = {
  today: string; done_today: boolean; can_still_do_yesterday: boolean; min_words: number; streak: number; total: number;
  today_devotional?: { id: number; title: string; scripture: string } | null; items: Insight[];
};

export const countWords = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Photos of paper insights need the sign-in token, so they are fetched rather than linked. */
export function InsightPhoto({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let obj: string | null = null;
    fetch(`${API_URL}${url}`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) { obj = URL.createObjectURL(b); setSrc(obj); } }).catch(() => {});
    return () => { if (obj) URL.revokeObjectURL(obj); };
  }, [url]);
  if (!src) return <div className="h-24 w-20 animate-pulse rounded-lg bg-sand" />;
  return <>
    <button type="button" onClick={() => setOpen(true)} className="block overflow-hidden rounded-lg ring-1 ring-black/10 hover:ring-wine" aria-label={`Open ${alt}`}>
      <img src={src} alt={alt} className="h-24 w-20 object-cover" /></button>
    {open && <Modal title={alt} onClose={() => setOpen(false)}><img src={src} alt={alt} className="max-h-[75vh] w-full rounded-lg object-contain" /></Modal>}
  </>;
}

function InsightItem({ i, onDelete }: { i: Insight; onDelete?: () => void }) {
  return (
    <li className="flex gap-4 py-4">
      {i.photo_url && <InsightPhoto url={i.photo_url} alt={`Insight page for ${fmtDate(i.date)}`} />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-wine">{fmtDate(i.date)}
          {i.devotional && <span className="font-normal text-muted"> · {i.devotional.title}</span>}
          {i.source === "paper" && <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink">On paper{i.recorded_by ? ` · added by ${i.recorded_by}` : ""}</span>}
        </p>
        {i.body ? <p className="mt-1 whitespace-pre-line text-sm text-ink/90">{i.body}</p> : <p className="mt-1 text-sm text-muted">Photo of the written page.</p>}
      </div>
      {onDelete && <button onClick={onDelete} className="self-start text-xs text-muted hover:text-red-700">Remove</button>}
    </li>
  );
}

/** The writing box a student uses each day. */
function InsightForm({ rec, onSaved, compact = false }: { rec: InsightRecord; onSaved: () => void; compact?: boolean }) {
  const todays = rec.items.find((i) => i.date === rec.today);
  const [text, setText] = useState(todays?.body ?? "");
  const [forYesterday, setForYesterday] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const words = countWords(text);
  const short = words < rec.min_words;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const d = new Date(rec.today); d.setDate(d.getDate() - 1);
      await api("/me/insights", { method: "POST", json: { body: text, date: forYesterday ? d.toISOString().slice(0, 10) : rec.today, devotional_id: forYesterday ? null : rec.today_devotional?.id } });
      onSaved();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      {rec.today_devotional && !forYesterday && <p className="text-sm text-muted">Today&apos;s devotional: <Link href={`/dashboard/devotional/${rec.today_devotional.id}`} className="font-semibold text-wine hover:underline">{rec.today_devotional.title}</Link> · {rec.today_devotional.scripture}</p>}
      <label htmlFor="insight" className="sr-only">Your daily insight</label>
      <textarea id="insight" value={text} onChange={(e) => setText(e.target.value)} rows={compact ? 5 : 8} className="input"
        placeholder="In your own words: what did you understand from today's devotional, and what have you come to see?" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`text-xs ${short ? "text-muted" : "text-green-700"}`}>{words} word{words === 1 ? "" : "s"}{short ? ` · at least ${rec.min_words}` : " ✓"}</p>
        {rec.can_still_do_yesterday && !todays && (
          <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={forYesterday} onChange={(e) => setForYesterday(e.target.checked)} className="accent-wine" />This is yesterday&apos;s (until 12 noon)</label>)}
        <button className="btn-primary" disabled={busy || short}>{busy ? "Saving…" : todays && !forYesterday ? "Update today's insight" : "Submit insight"}</button>
      </div>
      {err && <Alert>{err}</Alert>}
    </form>
  );
}

/** Dashboard card: today's insight. */
export function InsightCard() {
  const { data, reload } = useApi<InsightRecord>("/me/insights");
  const [editing, setEditing] = useState(false);
  if (!data) return null;
  return (
    <div id="insight" className="card scroll-mt-24">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-flame">Daily insight</p>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase text-wine">{data.done_today ? "Submitted today ✓" : "Today's insight"}</h2></div>
        <div className="text-right"><p className="font-display text-3xl font-bold text-wine">{data.streak}</p><p className="text-xs text-muted">day streak</p></div>
      </div>
      {data.done_today && !editing ? <>
        <p className="mt-3 line-clamp-3 text-sm text-ink/80">{data.items[0]?.body}</p>
        <div className="mt-4 flex flex-wrap gap-3"><button className="btn-ghost" onClick={() => setEditing(true)}>Edit</button><Link href="/dashboard/insights" className="btn-ghost">My insights ({data.total})</Link></div>
      </> : <div className="mt-3"><InsightForm rec={data} compact onSaved={() => { setEditing(false); reload(); }} /></div>}
    </div>
  );
}

/** Student page: write today's insight and see every insight so far. */
export function MyInsightsPage() {
  const { data, loading, reload } = useApi<InsightRecord>("/me/insights");
  if (loading || !data) return <Spinner />;
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Daily insight</h1>
        <p className="mt-1 max-w-2xl text-muted">After reading the day&apos;s devotional, write what you understood and what you have come to see, in your own words. Each day you submit is recorded and counts toward your engagement for certification.</p></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="font-display text-4xl font-bold text-wine">{data.total}</p><p className="text-sm text-muted">insights submitted</p></div>
        <div className="card"><p className="font-display text-4xl font-bold text-wine">{data.streak}</p><p className="text-sm text-muted">day streak</p></div>
        <div className="card"><p className="font-display text-4xl font-bold text-wine">{data.done_today ? "Done ✓" : "Not yet"}</p><p className="text-sm text-muted">today</p></div>
      </div>
      <div className="card"><h2 className="mb-3 text-2xl font-semibold">{data.done_today ? "Today's insight (you can still edit it)" : "Write today's insight"}</h2><InsightForm rec={data} onSaved={reload} /></div>
      <div className="card"><h2 className="text-2xl font-semibold">My insights</h2>
        {data.items.length ? <ul className="divide-y divide-black/5">{data.items.map((i) => <InsightItem key={i.id} i={i} />)}</ul> : <Empty>Your insights will appear here.</Empty>}
      </div>
    </div>
  );
}

/** Pastor: record a paper insight for a student (type it, upload a photo of the page, or both). */
export function PastorInsights({ studentId, name }: { studentId: string; name: string }) {
  const { data, reload } = useApi<InsightRecord>(`/pastor/students/${studentId}/insights`);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null); setOk(null);
    const form = e.currentTarget; const fd = new FormData(form);
    if (!(fd.get("photo") as File)?.size) fd.delete("photo");
    try { await upload(`/pastor/students/${studentId}/insights`, fd, setPct); setOk("Insight recorded."); form.reset(); reload(); }
    catch (x) { setErr((x as Error).message); } finally { setPct(null); }
  }
  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">Daily insights</h2>
      <p className="text-sm text-muted">{data ? `${data.total} submitted · ${data.streak}-day streak` : "…"}</p>
      <form onSubmit={submit} className="mt-4 space-y-3 rounded-xl bg-sand/60 p-4">
        <p className="text-sm font-semibold">Record a paper insight for {name}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="ins-date">Day it was written for</label><input id="ins-date" name="date" type="date" max={today} defaultValue={today} className="input" required /></div>
          <div><label className="label" htmlFor="ins-photo">Photo of the page</label><input id="ins-photo" name="photo" type="file" accept="image/*" capture="environment" className="input" /></div>
        </div>
        <div><label className="label" htmlFor="ins-body">Or type it (optional with a photo)</label><textarea id="ins-body" name="body" rows={3} className="input" /></div>
        <button className="btn-primary" disabled={pct !== null}>{pct !== null ? `Uploading ${pct}%…` : "Save insight"}</button>
        {err && <Alert>{err}</Alert>}{ok && <Alert kind="success">{ok}</Alert>}
      </form>
      {data && (data.items.length ? <ul className="mt-2 divide-y divide-black/5">{data.items.map((i) => (
        <InsightItem key={i.id} i={i} onDelete={i.source === "paper" ? async () => {
          if (!confirm(`Remove the insight for ${fmtDate(i.date)}?`)) return;
          await api(`/pastor/students/${studentId}/insights/${i.id}`, { method: "DELETE" }); reload();
        } : undefined} />))}</ul> : <p className="mt-4 text-sm text-muted">No insights yet.</p>)}
    </div>
  );
}
