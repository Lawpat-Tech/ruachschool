"use client";
import Link from "next/link";
import { useState } from "react";
import { Empty, Spinner } from "@/components/ui";
import { API_URL, getToken } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Comp = { label: string; weight: number; rate: number | null; done: number; of: number; late?: number; average?: number | null };
export type Engagement = {
  score: number | null; qualifies: boolean; threshold: number; since: string;
  components: Record<string, Comp>;
  rank_in_group?: number | null; group_size?: number; rank_in_intake?: number | null; intake_size?: number;
};
type Row = { user_id: number; name: string; matric_no?: string | null; group?: string | null; score: number | null; rank: number | null; qualifies: boolean;
  managed_by_pastor: boolean; components: Record<string, Comp> };

const ORDER = ["attendance", "covenant", "insight", "camps", "quizzes"];
const BAR = "#5b2fd0";

function detail(k: string, c: Comp): string {
  if (c.rate === null) return "not started yet";
  if (k === "quizzes") return `${c.done} quiz${c.done === 1 ? "" : "zes"}`;
  if (k === "attendance") return `${c.done} of ${c.of} meetings${c.late ? ` · ${c.late} late` : ""}`;
  if (k === "camps") return `${c.done} of ${c.of} camps`;
  return `${c.done} of ${c.of} days`;
}

/** Qualification status: never colour alone, always an icon and words. */
export function Qualifies({ ok, score, threshold }: { ok: boolean; score: number | null; threshold: number }) {
  if (score === null) return <span className="text-sm text-muted">Not started yet</span>;
  return ok
    ? <span className="inline-flex items-center gap-1 rounded-full bg-[#0aac23]/12 px-3 py-1 text-sm font-semibold text-[#08711a]">✓ On track for the certificate</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-[#fbb315]/20 px-3 py-1 text-sm font-semibold text-[#7a5200]">▲ {threshold - score}% more needed for the certificate</span>;
}

export function EngagementBreakdown({ e }: { e: Engagement }) {
  return (
    <div className="space-y-3">
      {ORDER.filter((k) => e.components[k]).map((k) => {
        const c = e.components[k];
        return (
          <div key={k}>
            <div className="flex justify-between gap-3 text-sm"><span className="font-medium">{c.label} <span className="text-xs text-muted">· counts {c.weight}</span></span>
              <span className="text-muted">{detail(k, c)}{c.rate !== null && <strong className="ml-2 text-ink">{c.rate}%</strong>}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand" role="img" aria-label={`${c.label}: ${c.rate ?? 0}%`}>
              {c.rate !== null && <div className="h-full rounded-full" style={{ width: `${Math.max(c.rate, 1)}%`, background: BAR }} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ScoreBar({ score, threshold }: { score: number | null; threshold: number }) {
  return (
    <div className="relative mt-3 h-3 rounded-full bg-sand" role="img" aria-label={`Engagement ${score ?? 0}%, certificate at ${threshold}%`}>
      {score !== null && <div className="h-full rounded-full" style={{ width: `${Math.max(score, 1)}%`, background: BAR }} />}
      <div className="absolute -top-1 h-5 w-0.5 bg-ink" style={{ left: `${threshold}%` }} title={`Certificate: ${threshold}%`} />
      <span className="absolute top-5 -translate-x-1/2 text-[10px] text-muted" style={{ left: `${threshold}%` }}>{threshold}%</span>
    </div>
  );
}

/** Student dashboard: my engagement, rank and certificate progress. */
export function EngagementCard({ path = "/me/engagement", title = "My engagement" }: { path?: string; title?: string }) {
  const { data: e } = useApi<Engagement>(path);
  if (!e) return null;
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">{title}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="font-display text-5xl font-bold text-wine">{e.score ?? "—"}{e.score !== null && <span className="text-2xl">%</span>}</p>
        <div className="text-right text-sm">
          {e.rank_in_group && <p><strong>#{e.rank_in_group}</strong> <span className="text-muted">of {e.group_size} in your group</span></p>}
          {e.rank_in_intake && <p><strong>#{e.rank_in_intake}</strong> <span className="text-muted">of {e.intake_size} in the intake</span></p>}
        </div>
      </div>
      <ScoreBar score={e.score} threshold={e.threshold} />
      <div className="mt-7"><Qualifies ok={e.qualifies} score={e.score} threshold={e.threshold} /></div>
      <div className="mt-5"><EngagementBreakdown e={e} /></div>
      <p className="mt-4 text-xs text-muted">Counted from {new Date(`${e.since}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}. Your attendance, Covenant time, daily insight, camps and quizzes make up your engagement, the basis for certification.</p>
    </div>
  );
}

/** Ranked engagement table for pastors and the office. */
export function RankingTable({ path, studentLink, csvPath, groups }: { path: string; studentLink: (id: number) => string; csvPath?: string; groups?: { id: number; name: string }[] }) {
  const [group, setGroup] = useState("");
  const [only, setOnly] = useState<"all" | "yes" | "no">("all");
  const sep = path.includes("?") ? "&" : "?";
  const { data, loading } = useApi<{ threshold: number; labels: Record<string, string>; students: Row[] }>(`${path}${group ? `${sep}group_id=${group}` : ""}`);
  async function download() {
    if (!csvPath) return;
    const r = await fetch(`${API_URL}${csvPath}${group ? `&group_id=${group}` : ""}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = "ruach-certification.csv"; a.click(); URL.revokeObjectURL(url);
  }
  if (loading || !data) return <Spinner />;
  const rows = data.students.filter((r) => only === "all" || (only === "yes") === r.qualifies);
  const qualified = data.students.filter((r) => r.qualifies).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {groups && groups.length > 1 && <div><label className="label" htmlFor="rk-group">Group</label>
          <select id="rk-group" className="input" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">All groups</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>}
        <div><label className="label" htmlFor="rk-only">Show</label>
          <select id="rk-only" className="input" value={only} onChange={(e) => setOnly(e.target.value as typeof only)}>
            <option value="all">Everyone ({data.students.length})</option><option value="yes">On track for the certificate ({qualified})</option><option value="no">Below {data.threshold}% ({data.students.length - qualified})</option></select></div>
        {csvPath && <button className="btn-ghost" onClick={download}>Download certification list (CSV)</button>}
      </div>
      {data.students.length > 0 && data.students.every((r) => r.score === null) &&
        <p className="rounded-xl bg-sand p-3 text-sm">Nothing is counted yet. Engagement counts from the start date of the intake (set under Cohorts &amp; camps) or the day a student joined, whichever is later.</p>}
      {!rows.length ? <Empty>No students to show.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Rank</th><th>Student</th><th>Engagement</th>{ORDER.map((k) => <th key={k} className="text-right">{data.labels[k]}</th>)}<th>Certificate</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.user_id}>
              <td className="font-display text-lg font-bold text-wine">{r.rank ?? "—"}</td>
              <td><Link href={studentLink(r.user_id)} className="font-semibold text-wine hover:underline">{r.name}</Link>
                <p className="text-xs text-muted">{r.matric_no}{r.group ? ` · ${r.group}` : ""}{r.managed_by_pastor ? " · managed by pastor" : ""}</p></td>
              <td className="min-w-[9rem]"><div className="flex items-center gap-2"><strong>{r.score ?? "—"}%</strong>
                <div className="h-2 flex-1 rounded-full bg-sand"><div className="h-full rounded-full" style={{ width: `${r.score ?? 0}%`, background: BAR }} /></div></div></td>
              {ORDER.map((k) => <td key={k} className="text-right tabular-nums">{r.components[k]?.rate ?? "—"}{r.components[k]?.rate != null ? "%" : ""}</td>)}
              <td>{r.score === null ? <span className="text-xs text-muted">—</span> : r.qualifies ? <span className="text-sm font-semibold text-[#08711a]">✓ Yes</span> : <span className="text-sm text-[#7a5200]">▲ Not yet</span>}</td>
            </tr>))}</tbody></table></div>
      )}
      <p className="text-xs text-muted">Engagement is the weighted average of attendance, Covenant time, daily insight, camp attendance and quiz scores. The certificate needs {data.threshold}%. Weights and the pass mark are in Admin → Settings.</p>
    </div>
  );
}
