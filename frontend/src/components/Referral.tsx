"use client";
import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Alert, Empty, Modal, Spinner } from "@/components/ui";
import { API_URL, api, getToken, naira, upload } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

export type Leader = { user_id: number; name: string; matric_no?: string | null; group?: string | null; role: string; avatar_url?: string | null;
  referred: number; confirmed: number; sponsored: number; rank: number | null };
type Item = { id: number; name: string; phone?: string | null; email?: string | null; status: string; registered_at?: string | null; paid_at?: string | null;
  sponsor_requested: boolean; sponsor?: string | null; sponsored_by_me?: boolean; amount: number; currency: string; payment_method: string;
  referrer?: string | null; matric_no?: string | null; group?: string | null };
type Mine = { code: string; path: string; referred: number; confirmed: number; sponsored: number; rank: number | null; referrers: number;
  fee: number; currency: string; items: Item[]; leaderboard: Leader[] };
type Pay = { reference: string; amount: number; currency: string; email: string; name: string; paystack_public_key: string | null;
  bank: { bank_name: string; account_name: string; account_number: string } };

declare global { interface Window { PaystackPop?: new () => { newTransaction: (o: Record<string, unknown>) => void } } }

const STATUS: Record<string, [string, string]> = {
  paid: ["✓ Registered", "bg-[#0aac23]/12 text-[#08711a]"],
  awaiting_confirmation: ["◷ Payment being confirmed", "bg-[#fbb315]/20 text-[#7a5200]"],
  pending: ["Not paid yet", "bg-sand text-ink"],
  rejected: ["✗ Rejected", "bg-[#dc3c3d]/12 text-[#b42318]"],
};
const medal = (r: number | null) => r === null ? "—" : (r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : `#${r}`);

/** Top referrers, most confirmed first. */
export function Leaderboard({ rows, meId, title = "Top referrers" }: { rows: Leader[]; meId?: number; title?: string }) {
  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-sm text-muted">Ranked by referrals who completed registration. Top referrers are recognised.</p>
      {!rows.length ? <p className="mt-3 text-sm text-muted">No referrals yet. Be the first!</p> : (
        <ol className="mt-3 divide-y divide-black/5">
          {rows.map((r) => (
            <li key={r.user_id} className={`flex items-center gap-3 py-2 ${r.user_id === meId ? "rounded-lg bg-purple-light/50 px-2" : ""}`}>
              <span className="w-9 text-center font-display text-lg font-bold text-wine">{medal(r.rank)}</span>
              <Avatar name={r.name} url={r.avatar_url} size={34} />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}{r.user_id === meId ? " (you)" : ""}</span>
                <span className="block truncate text-xs text-muted">{[r.role, r.group].filter(Boolean).join(" · ")}</span></span>
              <span className="text-right text-sm"><strong className="text-lg">{r.confirmed}</strong><span className="block text-xs text-muted">{r.referred} invited{r.sponsored ? ` · paid for ${r.sponsored}` : ""}</span></span>
            </li>))}
        </ol>
      )}
    </div>
  );
}

/** Pay the registration of someone I referred: Paystack or bank transfer with proof. */
function PayFor({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [pay, setPay] = useState<Pay | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  async function start(method: "paystack" | "transfer") {
    setErr(null); setBusy(true);
    try {
      const p = await api<Pay>(`/me/referrals/${item.id}/pay`, { method: "POST", json: { method } });
      if (method === "transfer") { setPay(p); setBusy(false); return; }
      if (!p.paystack_public_key || !window.PaystackPop) { setErr("Online payment is not available right now. Please use bank transfer."); setBusy(false); return; }
      new window.PaystackPop().newTransaction({
        key: p.paystack_public_key, email: p.email, amount: p.amount, currency: p.currency, reference: p.reference,
        onSuccess: async () => { try { await api(`/registrations/${p.reference}/verify`, { method: "POST" }); } catch {} onDone(); },
        onCancel: () => { setBusy(false); setErr("Payment was cancelled. You can try again."); },
      });
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Pay for ${item.name}`} onClose={onClose}>
      {sent ? <div className="space-y-3"><Alert kind="success">Proof received. The office will confirm it, and {item.name.split(" ")[0]} will get their matric number by email.</Alert>
        <button className="btn-primary" onClick={onDone}>Done</button></div>
      : !pay ? (
        <div className="space-y-4">
          <p className="text-sm">You are paying the registration token of <strong>{naira(item.amount, item.currency)}</strong> for <strong>{item.name}</strong>. It will show on your record that you sponsored them. God bless you!</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="rounded-xl border border-ink/15 p-4 text-left hover:border-wine" disabled={busy} onClick={() => start("paystack")}>
              <span className="font-semibold">Pay online</span><span className="block text-sm text-muted">Card, bank or USSD via Paystack</span></button>
            <button className="rounded-xl border border-ink/15 p-4 text-left hover:border-wine" disabled={busy} onClick={() => start("transfer")}>
              <span className="font-semibold">Bank transfer</span><span className="block text-sm text-muted">Transfer, then upload your proof</span></button>
          </div>
          {err && <Alert>{err}</Alert>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault(); setErr(null); setBusy(true);
          try { await upload(`/registrations/${pay.reference}/proof`, new FormData(e.currentTarget)); setSent(true); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
        }}>
          <div className="rounded-xl bg-sand p-4 text-sm">
            <p>Transfer <strong>{naira(pay.amount, pay.currency)}</strong> to:</p>
            <p className="mt-2"><strong>{pay.bank.bank_name}</strong> · {pay.bank.account_name}</p>
            <p className="font-mono text-lg font-bold tracking-wider">{pay.bank.account_number}</p>
            <p className="mt-2 text-muted">Narration: {pay.reference}</p>
          </div>
          <label className="label" htmlFor="sp-proof">Proof of payment (photo or PDF)</label>
          <input id="sp-proof" name="proof" type="file" accept="image/*,application/pdf" required className="input" />
          <button className="btn-primary" disabled={busy}>{busy ? "Uploading…" : "Send proof"}</button>
          {err && <Alert>{err}</Alert>}
        </form>
      )}
    </Modal>
  );
}

/** My referral link, my count and rank, the people I referred (pay for them), and the leaderboard. */
export function MyReferrals() {
  const { user } = useAuth();
  const { data, loading, reload } = useApi<Mine>("/me/referrals");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [paying, setPaying] = useState<Item | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  if (loading || !data) return <Spinner />;
  const link = `${origin}${data.path}`;
  const invite = `Join me at Ruach School of Supernatural Encounters, a six-month school of the Holy Spirit (Saturdays, Goshen, Uyo). Register with my link: ${link}`;
  return (
    <div className="space-y-6">
      <Script src="https://js.paystack.co/v2/inline.js" strategy="afterInteractive" />
      <div className="card">
        <p className="text-xs font-semibold uppercase tracking-widest text-flame">Your referral link</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-xl bg-sand px-3 py-2 text-sm">{link}</code>
          <button className="btn-primary" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "Copied ✓" : "Copy link"}</button>
          <a className="inline-flex items-center rounded-full bg-[#1f8a4c] px-4 py-2 text-sm font-semibold text-white" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        </div>
        <p className="mt-2 text-xs text-muted">Your code: <strong className="font-mono">{data.code}</strong>. Everyone who registers with your link is counted for you. If someone cannot pay, they can ask you to help, and you can pay for them below.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-sand/70 p-3"><p className="font-display text-3xl font-bold text-wine">{data.confirmed}</p><p className="text-xs text-muted">registered through you</p></div>
          <div className="rounded-xl bg-sand/70 p-3"><p className="font-display text-3xl font-bold text-wine">{data.referred}</p><p className="text-xs text-muted">invited in all</p></div>
          <div className="rounded-xl bg-sand/70 p-3"><p className="font-display text-3xl font-bold text-wine">{data.sponsored}</p><p className="text-xs text-muted">you paid for</p></div>
          <div className="rounded-xl bg-sand/70 p-3"><p className="font-display text-3xl font-bold text-wine">{data.rank ? medal(data.rank) : "—"}</p><p className="text-xs text-muted">{data.rank ? `of ${data.referrers} referrers` : "your rank"}</p></div>
        </div>
      </div>

      <div className="card">
        <h2 className="text-2xl font-semibold">People you referred</h2>
        {!data.items.length ? <Empty>No one yet. Share your link with family, friends and your church.</Empty> : (
          <ul className="mt-2 divide-y divide-black/5">
            {data.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-[12rem] flex-1">
                  <p className="font-semibold">{i.name}</p>
                  <p className="text-xs text-muted">{i.registered_at && `Applied ${new Date(`${i.registered_at}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                    {i.matric_no ? ` · ${i.matric_no}` : ""}{i.group ? ` · ${i.group}` : ""}{i.sponsored_by_me ? " · you paid for them 💜" : i.sponsor ? ` · paid by ${i.sponsor}` : ""}</p>
                  {i.sponsor_requested && i.status !== "paid" && <p className="mt-1 text-xs font-semibold text-[#7a5200]">🙏 Asked you to help pay their registration</p>}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${(STATUS[i.status] ?? STATUS.pending)[1]}`}>{(STATUS[i.status] ?? [i.status])[0]}</span>
                {i.status === "pending" && <button className="btn-primary py-1.5" onClick={() => setPaying(i)}>Pay for them ({naira(i.amount, i.currency)})</button>}
              </li>))}
          </ul>
        )}
      </div>
      <Leaderboard rows={data.leaderboard} meId={user?.id} />
      {paying && <PayFor item={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload(); }} />}
    </div>
  );
}

/** Small dashboard card linking to the referrals page. */
export function ReferralCard({ href }: { href: string }) {
  const { data } = useApi<Mine>("/me/referrals");
  if (!data) return null;
  const waiting = data.items.filter((i) => i.sponsor_requested && i.status === "pending").length;
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">Invite &amp; sponsor</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div><p className="font-display text-4xl font-bold text-wine">{data.confirmed}</p><p className="text-xs text-muted">registered through your link{data.rank ? ` · rank ${medal(data.rank)}` : ""}</p></div>
        <Link href={href} className="btn-primary">My referral link</Link>
      </div>
      {waiting > 0 && <p className="mt-3 rounded-xl bg-[#fbb315]/20 p-2 text-sm text-[#7a5200]">🙏 {waiting} {waiting === 1 ? "person is" : "people are"} asking you to help pay their registration.</p>}
    </div>
  );
}

/** Pastor: referred students in my groups. */
export function GroupReferrals() {
  const { data } = useApi<{ students: { id: number; name: string; matric_no?: string; group?: string; referrer?: string; sponsor?: string | null; joined?: string }[]; leaderboard: Leader[] }>("/pastor/referrals");
  if (!data) return null;
  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">Referred students in your groups ({data.students.length})</h2>
      {!data.students.length ? <p className="mt-2 text-sm text-muted">None yet.</p> : (
        <div className="mt-3 overflow-x-auto"><table className="table">
          <thead><tr><th>Student</th><th>Group</th><th>Referred by</th><th>Paid by</th></tr></thead>
          <tbody>{data.students.map((s) => (
            <tr key={s.id}><td><Link href={`/pastor/students/${s.id}`} className="font-semibold text-wine hover:underline">{s.name}</Link><p className="text-xs text-muted">{s.matric_no}</p></td>
              <td>{s.group}</td><td>{s.referrer}</td><td>{s.sponsor ?? "Self"}</td></tr>))}</tbody></table></div>
      )}
    </div>
  );
}

/** Office: totals, full ranking with CSV, and every referred application. */
export function OfficeReferrals() {
  const [status, setStatus] = useState("");
  const { data, loading } = useApi<{ totals: { referred: number; confirmed: number; sponsored: number; referrers: number }; leaderboard: Leader[]; items: Item[] }>(`/admin/referrals${status ? `?status=${status}` : ""}`);
  async function csv() {
    const r = await fetch(`${API_URL}/admin/referrals?format=csv`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = "ruach-referrals.csv"; a.click(); URL.revokeObjectURL(url);
  }
  if (loading || !data) return <Spinner />;
  const t = data.totals;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[[t.confirmed, "registered through referrals"], [t.referred, "invited in all"], [t.sponsored, "paid for by their referrer"], [t.referrers, "people referring"]].map(([n, l]) => (
          <div key={l as string} className="card p-4"><p className="font-display text-4xl font-bold text-wine">{n}</p><p className="text-xs text-muted">{l}</p></div>))}
      </div>
      <div className="flex justify-end"><button className="btn-ghost" onClick={csv}>Download ranking (CSV)</button></div>
      <Leaderboard rows={data.leaderboard} title="All referrers, ranked" />
      <div className="card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-semibold">Referred applications</h2>
          <div><label className="label" htmlFor="rf-status">Status</label>
            <select id="rf-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option><option value="paid">Registered</option><option value="awaiting_confirmation">Payment being confirmed</option><option value="pending">Not paid yet</option></select></div>
        </div>
        {!data.items.length ? <Empty>No referred applications.</Empty> : (
          <div className="mt-3 overflow-x-auto"><table className="table">
            <thead><tr><th>Applicant</th><th>Referred by</th><th>Status</th><th>Paid by</th><th>Applied</th></tr></thead>
            <tbody>{data.items.map((i) => (
              <tr key={i.id}><td><span className="font-semibold">{i.name}</span><p className="text-xs text-muted">{[i.matric_no, i.group, i.phone].filter(Boolean).join(" · ")}</p></td>
                <td>{i.referrer}{i.sponsor_requested && i.status !== "paid" ? <p className="text-xs text-[#7a5200]">asked referrer to pay</p> : null}</td>
                <td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${(STATUS[i.status] ?? STATUS.pending)[1]}`}>{(STATUS[i.status] ?? [i.status])[0]}</span></td>
                <td>{i.status === "paid" ? (i.sponsor ?? "Self") : "—"}</td><td className="text-sm">{i.registered_at}</td></tr>))}</tbody></table></div>
        )}
      </div>
    </div>
  );
}
