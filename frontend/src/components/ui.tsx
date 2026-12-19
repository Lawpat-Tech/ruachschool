"use client";
import { useState } from "react";

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: React.ReactNode }) {
  const cls = { error: "bg-red-50 text-red-800 ring-red-200", success: "bg-emerald-50 text-emerald-800 ring-emerald-200", info: "bg-sand text-ink ring-gold/30" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm ring-1 ${cls}`}>{children}</div>;
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div className="flex items-center gap-3 py-8 text-sm text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-wine border-t-transparent" />{label}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-ink/15 p-8 text-center text-sm text-muted">{children}</div>;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-muted"><span>{label}</span><span>{value}%</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-wine to-gold transition-all" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const statusColors: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-800", approved: "bg-emerald-100 text-emerald-800", active: "bg-emerald-100 text-emerald-800", applied: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800", awaiting_confirmation: "bg-amber-100 text-amber-800", uploading: "bg-amber-100 text-amber-800", uploaded: "bg-sky-100 text-sky-800",
  rejected: "bg-red-100 text-red-800", failed: "bg-red-100 text-red-800", suspended: "bg-red-100 text-red-800",
  rolled_back: "bg-zinc-200 text-zinc-700", fellow: "bg-gold-light text-ink",
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusColors[status] ?? "bg-zinc-100 text-zinc-700"}`}>{status.replace(/_/g, " ")}</span>;
}

export type Playback = { kind: "youtube"; embed_url: string } | { kind: "file"; url: string; mime?: string } | { kind: "pending" };

export function Player({ playback, audio }: { playback: Playback; audio?: boolean }) {
  if (playback.kind === "pending") return <Alert kind="info">This media is still processing. Please check back shortly.</Alert>;
  if (playback.kind === "youtube")
    return <div className="aspect-video overflow-hidden rounded-xl bg-black"><iframe src={playback.embed_url} className="h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen title="Video" /></div>;
  return audio || playback.mime?.startsWith("audio")
    ? <audio controls autoPlay controlsList="nodownload" src={playback.url} className="w-full" />
    : <video controls controlsList="nodownload" src={playback.url} className="w-full rounded-xl bg-black" />;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 pt-16" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-2xl font-semibold text-wine">{title}</h2>
          <button onClick={onClose} className="text-2xl leading-none text-muted hover:text-ink" aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}

export function useAsync() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, success?: string) {
    setBusy(true); setError(null); setOk(null);
    try { await fn(); if (success) setOk(success); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  }
  return { busy, error, ok, run, setError, setOk };
}
