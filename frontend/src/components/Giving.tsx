"use client";
import Script from "next/script";
import { useState } from "react";
import { Alert, Empty, Modal, Spinner, StatusBadge } from "./ui";
import { api, fmtDate, naira, upload, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

declare global { interface Window { PaystackPop?: new () => { newTransaction: (o: Record<string, unknown>) => void } } }

type Gift = { id: number; kind: "seed" | "prophet_offering"; kind_label: string; month?: string | null; amount: number; currency: string; method: string; reference: string; status: string;
  created_at: string; paid_at?: string | null; note?: string | null; has_proof: boolean; user?: { id: number; name: string; matric_no?: string | null; group?: { name: string } | null }; confirmer?: { name: string } | null };
type Mine = { enabled: { seed: boolean; prophet_offering: boolean }; currency: string; suggested_seed: number; prophet_offering_note?: string | null; paystack_public_key: string | null; email: string;
  bank: { bank_name?: string; account_name?: string; account_number?: string }; this_month: string; seed_this_month: Gift[]; months_given: string[]; total_given: number; gifts: Gift[] };

const monthName = (m: string) => new Date(m + "-01T00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" });

export function MyGiving() {
  const { data, loading, reload } = useApi<Mine>("/me/giving");
  const [give, setGive] = useState<"seed" | "prophet_offering" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (loading || !data) return <Spinner />;
  const seeded = data.seed_this_month.length > 0;
  return (
    <div className="space-y-5">
      <Script src="https://js.paystack.co/v2/inline.js" strategy="afterInteractive" />
      <div><h1 className="text-4xl font-bold uppercase text-wine">Giving</h1><p className="text-muted">Sow your monthly seed and give to the Prophet, online or by bank transfer.</p></div>
      {msg && <Alert kind="success">{msg}</Alert>}
      <div className="grid gap-4 md:grid-cols-2">
        {data.enabled.seed && <div className="card bg-gradient-to-br from-wine to-wine-dark text-cream">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">Monthly seed · {monthName(data.this_month)}</p>
          <p className="mt-2 font-display text-3xl font-bold uppercase">{seeded ? "Sown. Thank you!" : "Sow this month's seed"}</p>
          <p className="mt-1 text-sm text-cream/75">{seeded ? data.seed_this_month.map((g) => `${naira(g.amount)} · ${g.status === "paid" ? "received" : "awaiting confirmation"}`).join(", ") : "“Give, and it shall be given unto you.” Luke 6:38"}</p>
          <button onClick={() => setGive("seed")} className="btn-gold mt-4">{seeded ? "Sow again" : "Give my seed"}</button></div>}
        {data.enabled.prophet_offering && <div className="card border-l-4 border-gold">
          <p className="text-xs font-semibold uppercase tracking-widest text-flame">Prophet offering</p>
          <p className="mt-2 font-display text-3xl font-bold uppercase text-wine">Honour the Prophet</p>
          <p className="mt-1 text-sm text-muted">{data.prophet_offering_note}</p>
          <button onClick={() => setGive("prophet_offering")} className="btn-primary mt-4">Give a Prophet offering</button></div>}
        {!data.enabled.seed && !data.enabled.prophet_offering && <Alert kind="info">Giving is not open at the moment.</Alert>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">Given in total</p><p className="font-display text-3xl font-bold text-wine">{naira(data.total_given)}</p></div>
        <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">Months of seed</p><p className="font-display text-3xl font-bold text-wine">{data.months_given.length}</p>
          <p className="text-xs text-muted">{data.months_given.slice(0, 6).map(monthName).join(" · ")}</p></div>
      </div>
      <div className="card p-0"><h2 className="border-b border-ink/5 px-5 py-4 font-display text-xl font-bold uppercase text-wine">My giving</h2>
        {!data.gifts.length ? <div className="p-5"><Empty>Nothing yet.</Empty></div> : (
          <ul className="divide-y divide-ink/5">{data.gifts.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="flex-1"><p className="font-semibold">{g.kind_label}{g.month ? ` · ${monthName(g.month)}` : ""}</p><p className="text-xs text-muted">{fmtDate(g.created_at)} · {g.method === "paystack" ? "Online" : g.method === "cash" ? "Cash" : "Bank transfer"} · {g.reference}</p></div>
              <span className="font-semibold">{naira(g.amount)}</span><StatusBadge status={g.status} />
              {g.status === "pending" && <ProofOrPay gift={g} data={data} onDone={(t) => { setMsg(t); reload(); }} />}
            </li>))}</ul>)}
      </div>
      {give && <GiveForm kind={give} data={data} onClose={() => setGive(null)} onDone={(t) => { setGive(null); setMsg(t); reload(); }} />}
    </div>
  );
}

function pay(data: Mine, g: Gift, onDone: (t: string) => void, onError: (t: string) => void) {
  if (!data.paystack_public_key || !window.PaystackPop) { onError("Online payment is not available right now. Please use bank transfer."); return; }
  new window.PaystackPop().newTransaction({
    key: data.paystack_public_key, email: data.email, amount: g.amount, currency: g.currency, reference: g.reference,
    onSuccess: async () => { try { await api(`/me/giving/${g.reference}/verify`, { method: "POST" }); onDone(`Thank you! Your ${g.kind_label.toLowerCase()} of ${naira(g.amount)} was received.`); } catch { onDone("Payment made. It will show as received once Paystack confirms it."); } },
    onCancel: () => onError("Payment was cancelled. You can try again from My giving."),
  });
}

function ProofOrPay({ gift, data, onDone }: { gift: Gift; data: Mine; onDone: (t: string) => void }) {
  const [err, setErr] = useState<string | null>(null);
  if (gift.method === "paystack") return <><button onClick={() => pay(data, gift, onDone, setErr)} className="text-sm font-semibold text-wine hover:underline">Pay now</button>{err && <span className="text-xs text-red-700">{err}</span>}</>;
  return <label className="cursor-pointer text-sm font-semibold text-wine hover:underline">Upload proof<input type="file" accept="image/*,application/pdf" className="hidden" onChange={async (e) => {
    const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append("proof", f);
    try { await upload(`/me/giving/${gift.reference}/proof`, fd); onDone("Proof received. The office will confirm it shortly."); } catch (x) { setErr((x as Error).message); } }} /></label>;
}

function GiveForm({ kind, data, onClose, onDone }: { kind: "seed" | "prophet_offering"; data: Mine; onClose: () => void; onDone: (t: string) => void }) {
  const [method, setMethod] = useState<"paystack" | "transfer">("paystack");
  const [amount, setAmount] = useState(kind === "seed" ? String(data.suggested_seed / 100) : "");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Gift | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const g = await api<Gift>("/me/giving", { method: "POST", json: { kind, amount: Math.round(Number(amount) * 100), method, month: kind === "seed" ? data.this_month : undefined } });
      if (method === "paystack") { pay(data, g, onDone, (t) => { setErr(t); setBusy(false); }); } else { setCreated(g); setBusy(false); }
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={kind === "seed" ? `Monthly seed · ${monthName(data.this_month)}` : "Prophet offering"} onClose={onClose}>
      {created ? (
        <div className="space-y-4">
          <Alert kind="info">Transfer <strong>{naira(created.amount)}</strong> to the account below, then upload your proof of payment. Use <strong>{created.reference}</strong> as the narration.</Alert>
          <dl className="rounded-xl bg-sand p-4 text-sm"><div className="flex justify-between"><dt>Bank</dt><dd className="font-semibold">{data.bank.bank_name}</dd></div>
            <div className="flex justify-between"><dt>Account name</dt><dd className="font-semibold">{data.bank.account_name}</dd></div>
            <div className="flex justify-between"><dt>Account number</dt><dd className="font-mono font-semibold">{data.bank.account_number}</dd></div></dl>
          <ProofOrPay gift={created} data={data} onDone={onDone} />
          <p className="text-xs text-muted">You can also upload it later from My giving.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="g-amt">Amount (₦)</label>
            <input id="g-amt" type="number" min={100} step={50} required value={amount} onChange={(e) => setAmount(e.target.value)} className="input text-2xl font-bold" />
            <div className="mt-2 flex flex-wrap gap-2">{[2000, 5000, 10000, 20000, 50000].map((v) => <button type="button" key={v} onClick={() => setAmount(String(v))} className="rounded-full bg-sand px-3 py-1 text-sm">{naira(v * 100)}</button>)}</div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([["paystack", "Give online", "Card, bank or USSD via Paystack"], ["transfer", "Bank transfer", "Transfer, then upload proof"]] as const).map(([m, t, d]) => (
              <button type="button" key={m} onClick={() => setMethod(m)} className={`rounded-xl border p-4 text-left ${method === m ? "border-wine bg-wine/5" : "border-ink/15"}`}>
                <span className="font-semibold">{t}</span><span className="block text-sm text-muted">{d}</span></button>))}
          </div>
          {err && <Alert>{err}</Alert>}
          <button disabled={busy} className="btn-primary w-full">{busy ? "Please wait…" : `Give ${amount ? naira(Number(amount) * 100) : ""}`}</button>
        </form>
      )}
    </Modal>
  );
}

/* ------------------------------ Office ------------------------------ */

type Office = { data: Paginated<Gift>; totals: { this_month: Record<string, { total: number; n: number }>; all_time: Record<string, { total: number; n: number }>; awaiting: number };
  switches: { monthly_seed: boolean; prophet_offering: boolean } };

export function GivingAdmin() {
  const [kind, setKind] = useState(""); const [status, setStatus] = useState("awaiting_confirmation"); const [q, setQ] = useState("");
  const { data, loading, reload, setData } = useApi<Office>(`/admin/giving?kind=${kind}&status=${status}&q=${encodeURIComponent(q)}`);
  const [proof, setProof] = useState<string | null>(null);
  const [record, setRecord] = useState(false);
  async function sw(key: "monthly_seed" | "prophet_offering", v: boolean) {
    const r = await api<Office["switches"]>("/admin/giving/switches", { method: "PUT", json: { [key]: v } }); setData((d) => d && ({ ...d, switches: r }));
  }
  async function viewProof(id: number) {
    const r = await fetch(`${(await import("@/lib/api")).API_URL}/admin/giving/${id}/proof`, { headers: { Authorization: `Bearer ${(await import("@/lib/api")).getToken()}` } });
    setProof(URL.createObjectURL(await r.blob()));
  }
  const t = data?.totals;
  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Giving</h1><p className="text-muted">Monthly seed and Prophet offering. Confirm bank transfers, and open or close giving.</p></div>
      {data && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">Seed this month</p><p className="font-display text-3xl font-bold text-wine">{naira(t?.this_month.seed?.total ?? 0)}</p><p className="text-xs text-muted">{t?.this_month.seed?.n ?? 0} gifts</p></div>
        <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">Prophet offering this month</p><p className="font-display text-3xl font-bold text-wine">{naira(t?.this_month.prophet_offering?.total ?? 0)}</p></div>
        <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">All time</p><p className="font-display text-3xl font-bold text-wine">{naira((t?.all_time.seed?.total ?? 0) + (t?.all_time.prophet_offering?.total ?? 0))}</p></div>
        <div className="card space-y-2"><p className="text-xs font-semibold uppercase tracking-widest text-muted">Open for giving</p>
          {(["monthly_seed", "prophet_offering"] as const).map((k) => (
            <label key={k} className="flex items-center justify-between text-sm"><span>{k === "monthly_seed" ? "Monthly seed" : "Prophet offering"}</span>
              <button type="button" role="switch" aria-checked={data.switches[k]} aria-label={k === "monthly_seed" ? "Monthly seed" : "Prophet offering"} onClick={() => sw(k, !data.switches[k])}
                className={`relative h-6 w-11 rounded-full transition ${data.switches[k] ? "bg-wine" : "bg-zinc-300"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${data.switches[k] ? "left-[22px]" : "left-0.5"}`} /></button></label>))}
        </div>
      </div>}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setRecord(true)} className="btn-primary">+ Record cash gift</button>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-56" aria-label="Status"><option value="awaiting_confirmation">To confirm{t?.awaiting ? ` (${t.awaiting})` : ""}</option><option value="paid">Received</option><option value="rejected">Rejected</option><option value="">All</option></select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="input w-48" aria-label="Kind"><option value="">Seed and offering</option><option value="seed">Monthly seed</option><option value="prophet_offering">Prophet offering</option></select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student…" className="input w-56" aria-label="Search" />
      </div>
      {loading || !data ? <Spinner /> : !data.data.data.length ? <Empty>Nothing here.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Student</th><th>Gift</th><th>Amount</th><th>Method</th><th>Status</th><th /></tr></thead>
          <tbody>{data.data.data.map((g) => (
            <tr key={g.id}><td><p className="font-semibold">{g.user?.name}</p><p className="text-xs text-muted">{g.user?.matric_no}{g.user?.group ? ` · ${g.user.group.name}` : ""}</p></td>
              <td>{g.kind_label}{g.month && <p className="text-xs text-muted">{monthName(g.month)}</p>}</td><td className="font-semibold">{naira(g.amount)}</td>
              <td className="text-xs">{g.method}<p className="font-mono text-muted">{g.reference}</p></td><td><StatusBadge status={g.status} />{g.confirmer && <p className="text-xs text-muted">by {g.confirmer.name}</p>}</td>
              <td className="whitespace-nowrap">{g.has_proof && <button onClick={() => viewProof(g.id)} className="mr-3 text-wine hover:underline">Proof</button>}
                {g.status === "awaiting_confirmation" && <><button onClick={async () => { await api(`/admin/giving/${g.id}/confirm`, { method: "POST" }); reload(); }} className="mr-3 font-semibold text-[#006c10] hover:underline">Confirm</button>
                  <button onClick={async () => { await api(`/admin/giving/${g.id}/reject`, { method: "POST" }); reload(); }} className="text-red-700 hover:underline">Reject</button></>}</td></tr>))}</tbody></table></div>
      )}
      {record && <RecordGift onClose={() => setRecord(false)} onDone={() => { setRecord(false); setStatus("paid"); reload(); }} />}
      {proof && <Modal title="Proof of payment" onClose={() => setProof(null)}><iframe src={proof} title="Proof of payment" className="h-[70vh] w-full rounded-xl" /></Modal>}
    </div>
  );
}

/** Office: record a seed or Prophet offering received in cash (or a transfer seen on the bank statement). */
function RecordGift({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [q, setQ] = useState(""); const [who, setWho] = useState<{ id: number; name: string; matric_no?: string | null } | null>(null);
  const { data } = useApi<Paginated<{ id: number; name: string; matric_no?: string | null }>>(q.length > 1 && !who ? `/admin/users?role=student&q=${encodeURIComponent(q)}` : null);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      await api("/admin/giving", { method: "POST", json: { user_id: who?.id, kind: f.kind, amount: Math.round(Number(f.amount) * 100), method: f.method, month: f.kind === "seed" ? f.month : undefined, note: f.note || undefined } });
      onDone();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <Modal title="Record a gift received offline" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="rg-q">Student</label>
          {who ? <p className="flex items-center justify-between rounded-xl bg-sand px-3 py-2"><span className="font-semibold">{who.name} <span className="text-xs text-muted">{who.matric_no}</span></span><button type="button" onClick={() => setWho(null)} className="text-sm text-wine">Change</button></p> : <>
            <input id="rg-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or matric number…" className="input" autoFocus />
            {data && <ul className="mt-1 max-h-48 overflow-auto rounded-xl border border-ink/10">{data.data.map((u) => <li key={u.id}><button type="button" onClick={() => setWho(u)} className="w-full px-3 py-2 text-left text-sm hover:bg-sand">{u.name} <span className="text-xs text-muted">{u.matric_no}</span></button></li>)}</ul>}</>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="rg-k">Gift</label><select id="rg-k" name="kind" className="input"><option value="seed">Monthly seed</option><option value="prophet_offering">Prophet offering</option></select></div>
          <div><label className="label" htmlFor="rg-m">Month (seed)</label><input id="rg-m" name="month" type="month" defaultValue={new Date().toISOString().slice(0, 7)} className="input" /></div>
          <div><label className="label" htmlFor="rg-a">Amount (₦)</label><input id="rg-a" name="amount" type="number" min={1} required className="input" /></div>
          <div><label className="label" htmlFor="rg-h">Received by</label><select id="rg-h" name="method" className="input"><option value="cash">Cash</option><option value="transfer">Bank transfer</option></select></div>
        </div>
        <div><label className="label" htmlFor="rg-n">Note</label><input id="rg-n" name="note" className="input" placeholder="e.g. Given at the Saturday class" /></div>
        {err && <Alert>{err}</Alert>}
        <button disabled={!who} className="btn-primary w-full">Record as received</button>
      </form>
    </Modal>
  );
}
