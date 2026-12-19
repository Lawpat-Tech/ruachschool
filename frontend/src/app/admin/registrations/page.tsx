"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Empty, Spinner, StatusBadge } from "@/components/ui";
import { API_URL, api, fmtDate, getToken, naira, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type R = { referrer?: { name: string } | null; sponsor?: { name: string } | null; sponsor_requested?: boolean; id: number; reference: string; first_name: string; last_name: string; email: string; phone: string; country: string; attendance_mode: string;
  amount: number; currency: string; payment_method: string; programme?: string; junior?: { children?: { first_name: string; last_name: string }[] } | null; status: string; created_at: string; has_proof: boolean; cohort?: { name: string } };

function Inner() {
  const { can } = useAuth();
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
  const [q, setQ] = useState(""); const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi<Paginated<R>>(`/admin/registrations?page=${page}&status=${status}&q=${encodeURIComponent(q)}`);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function act(r: R, action: "confirm" | "reject") {
    if (!confirm(`${action === "confirm" ? "Confirm payment and activate" : "Reject"} ${r.first_name} ${r.last_name}?`)) return;
    try { await api(`/admin/registrations/${r.id}/${action}`, { method: "POST" }); setMsg({ kind: "success", text: `Registration ${action === "confirm" ? "confirmed" : "rejected"}.` }); reload(); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }
  async function proof(r: R) {
    const res = await fetch(`${API_URL}/admin/registrations/${r.id}/proof`, { headers: { Authorization: `Bearer ${getToken()}` } });
    window.open(URL.createObjectURL(await res.blob()), "_blank");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-4xl font-bold uppercase text-wine">Registrations & payments</h1>
      <div className="flex flex-wrap gap-3">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input w-56" aria-label="Status">
          <option value="">All statuses</option><option value="pending">Pending</option><option value="awaiting_confirmation">Awaiting confirmation</option><option value="paid">Paid</option><option value="rejected">Rejected</option></select>
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search…" className="input w-64" aria-label="Search" />
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No registrations found.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Applicant</th><th>Country / mode</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th /></tr></thead>
          <tbody>{data.data.map((r) => (
            <tr key={r.id}>
              <td><p className="font-semibold">{r.first_name} {r.last_name}{r.programme === "junior" && <span className="badge ml-2 bg-orange-100 text-orange-900">Ruach Junior</span>}</p>{r.programme === "junior" && <p className="text-xs">Children: {r.junior?.children?.map((c) => `${c.first_name} ${c.last_name}`).join(", ")}</p>}<p className="text-xs text-muted">{r.email} · {r.phone}</p><p className="font-mono text-xs text-muted">{r.reference}</p>
                {r.referrer && <p className="text-xs">🤝 Referred by <strong>{r.referrer.name}</strong>{r.sponsor ? ` · paid by ${r.sponsor.name}` : r.sponsor_requested ? " · asked referrer to pay" : ""}</p>}</td>
              <td>{r.country}<p className="text-xs text-muted">{r.attendance_mode}</p></td>
              <td>{naira(r.amount, r.currency)}</td><td>{r.payment_method}</td><td><StatusBadge status={r.status} /></td><td className="whitespace-nowrap">{fmtDate(r.created_at)}</td>
              <td className="space-x-2 whitespace-nowrap text-right">
                {r.has_proof && <button onClick={() => proof(r)} className="text-wine hover:underline">Proof</button>}
                {can("registrations.manage") && r.status !== "paid" && <button onClick={() => act(r, "confirm")} className="btn-primary py-1">Confirm</button>}
                {can("registrations.manage") && r.status !== "paid" && r.status !== "rejected" && <button onClick={() => act(r, "reject")} className="text-red-700 hover:underline">Reject</button>}
              </td>
            </tr>))}</tbody></table></div>
      )}
      {data && data.last_page > 1 && <div className="flex gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
