"use client";
import { Fragment, useRef, useState } from "react";
import { Alert, Progress, Spinner, StatusBadge } from "@/components/ui";
import { api, fmtDate, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type U = { id: number; label: string; original_name: string; size: number; status: string; log?: string; applied_at?: string; rolled_back_at?: string; created_at: string;
  changed_files?: { replaced: string[]; added: string[] }; uploader?: { name: string } };
type Res = { target: string | null; chunk_size: number; updates: U[] };

export default function SiteUpdates() {
  const { data, loading, reload } = useApi<Res>("/admin/site-updates");
  const [pct, setPct] = useState<number | null>(null);
  const [phase, setPhase] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const cancelled = useRef(false);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(null); cancelled.current = false;
    const form = e.currentTarget; const fd = new FormData(form);
    const file = fd.get("file") as File; const label = String(fd.get("label"));
    if (!file?.name.toLowerCase().endsWith(".zip")) return setMsg({ kind: "error", text: "Please choose a .zip file." });
    try {
      setPct(0); setPhase("Starting upload…");
      const u = await api<U & { total_chunks: number }>("/admin/site-updates", { method: "POST", json: { label, file_name: file.name, size: file.size } });
      const size = data!.chunk_size;
      for (let i = 0; i < u.total_chunks; i++) {
        if (cancelled.current) throw new Error("Upload cancelled.");
        const chunk = new FormData(); chunk.append("index", String(i)); chunk.append("chunk", file.slice(i * size, (i + 1) * size), `${i}.part`);
        setPhase(`Uploading part ${i + 1} of ${u.total_chunks}`);
        await upload(`/admin/site-updates/${u.id}/chunk`, chunk, (p) => setPct(Math.round(((i + p / 100) / u.total_chunks) * 100)));
      }
      setPhase("Verifying package…"); setPct(100);
      await api(`/admin/site-updates/${u.id}/complete`, { method: "POST" });
      setMsg({ kind: "success", text: `“${label}” uploaded. Review it below and click Apply to update the site.` }); form.reset(); reload();
    } catch (x) { setMsg({ kind: "error", text: (x as Error).message }); reload(); }
    finally { setPct(null); setPhase(""); }
  }

  async function act(u: U, action: "apply" | "rollback") {
    const q = action === "apply" ? `Apply “${u.label}” to the live site now? The current files are backed up first.` : `Roll back “${u.label}”? The site files will be restored to how they were before it.`;
    if (!confirm(q)) return;
    setBusyId(u.id); setMsg(null);
    try { await api(`/admin/site-updates/${u.id}/${action}`, { method: "POST" }); setMsg({ kind: "success", text: action === "apply" ? "Update applied." : "Update rolled back." }); }
    catch (x) { setMsg({ kind: "error", text: (x as Error).message }); }
    finally { setBusyId(null); reload(); }
  }

  if (loading || !data) return <Spinner />;
  const latestApplied = data.updates.filter((u) => u.status === "applied").sort((a, b) => (b.applied_at ?? "").localeCompare(a.applied_at ?? ""))[0];
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Site updates</h1>
        <p className="text-muted">Upload a .zip of the new site files. Nothing changes until you click <strong>Apply</strong>, and every applied update can be rolled back.</p>
        <p className="mt-1 text-xs text-muted">Target folder: <code>{data.target ?? "not configured (set UPDATE_TARGET_PATH)"}</code></p></div>

      <form onSubmit={send} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="label">Version label</label><input id="label" name="label" required placeholder="e.g. v1.4 — new testimonies page" className="input" disabled={pct !== null} /></div>
          <div><label className="label" htmlFor="file">Update package (.zip)</label><input id="file" name="file" type="file" accept=".zip,application/zip" required className="input" disabled={pct !== null} /></div>
        </div>
        {pct !== null && <Progress value={pct} label={phase} />}
        <div className="flex gap-3">
          <button className="btn-primary" disabled={pct !== null}>{pct !== null ? "Uploading…" : "Upload update"}</button>
          {pct !== null && <button type="button" className="btn-ghost" onClick={() => { cancelled.current = true; }}>Cancel</button>}
        </div>
      </form>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      <div className="card overflow-x-auto p-0"><table className="table">
        <thead><tr><th>Version</th><th>File</th><th>Uploaded</th><th>Status</th><th /></tr></thead>
        <tbody>{data.updates.map((u) => (<Fragment key={u.id}>
          <tr>
            <td><p className="font-semibold">{u.label}</p><p className="text-xs text-muted">{u.uploader?.name}</p></td>
            <td className="text-xs">{u.original_name}<br />{(u.size / 1048576).toFixed(1)} MB</td>
            <td className="whitespace-nowrap text-xs">{fmtDate(u.created_at)}{u.applied_at && <><br />Applied {fmtDate(u.applied_at)}</>}</td>
            <td><StatusBadge status={u.status} /></td>
            <td className="space-x-2 whitespace-nowrap text-right">
              {(u.status === "uploaded" || u.status === "rolled_back") && <button disabled={busyId !== null} onClick={() => act(u, "apply")} className="btn-primary py-1">{busyId === u.id ? "Applying…" : u.status === "rolled_back" ? "Re-apply" : "Apply"}</button>}
              {u.status === "applied" && <button disabled={busyId !== null || latestApplied?.id !== u.id} title={latestApplied?.id !== u.id ? "Roll back newer updates first" : ""} onClick={() => act(u, "rollback")} className="btn-ghost py-1">{busyId === u.id ? "Rolling back…" : "Roll back"}</button>}
              {u.log && <button onClick={() => setOpen(open === u.id ? null : u.id)} className="text-xs text-wine hover:underline">Log</button>}
            </td>
          </tr>
          {open === u.id && <tr><td colSpan={5}><pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-ink p-3 text-xs text-cream">{u.log}
{u.changed_files && `\n\nReplaced (${u.changed_files.replaced.length}):\n${u.changed_files.replaced.slice(0, 200).join("\n")}\n\nAdded (${u.changed_files.added.length}):\n${u.changed_files.added.slice(0, 200).join("\n")}`}</pre></td></tr>}
        </Fragment>))}</tbody></table></div>
    </div>
  );
}
