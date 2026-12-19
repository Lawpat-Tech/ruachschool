"use client";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, naira } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Info = { registration_fee: number; currency: string; paystack_public_key: string | null; cohort: { name: string } | null; bank: { bank_name: string; account_name: string; account_number: string } };
type Created = { reference: string; amount: number; currency: string; email: string; paystack_public_key: string | null; sponsor_requested?: boolean; referrer?: string | null };

declare global { interface Window { PaystackPop?: new () => { newTransaction: (o: Record<string, unknown>) => void } } }

export default function Register() {
  const router = useRouter();
  const { data: info, loading } = useApi<Info>("/info");
  const [method, setMethod] = useState<"paystack" | "transfer" | "sponsor">("paystack");
  // Referral link: /register?ref=CODE (kept for this browser so a later visit still counts).
  const [ref, setRef] = useState<{ code: string; name: string } | null>(null);
  const [asked, setAsked] = useState<Created | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref") || localStorage.getItem("ruach_ref");
    if (!code) return;
    api<{ name: string; code: string }>(`/referrals/${encodeURIComponent(code)}`)
      .then((r) => { setRef(r); localStorage.setItem("ruach_ref", r.code); })
      .catch(() => localStorage.removeItem("ruach_ref"));
  }, []);
  const [returning, setReturning] = useState(false);
  const thisYear = new Date().getFullYear();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setBusy(true);
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const reg = await api<Created>("/registrations", { method: "POST", json: { ...form, ref: ref?.code, payment_method: method, agree: form.agree === "on", is_returning: returning, first_attended_year: returning ? Number(form.first_attended_year) : null } });
      if (ref) localStorage.removeItem("ruach_ref");
      if (method === "sponsor") { setAsked(reg); setBusy(false); window.scrollTo(0, 0); return; }
      if (method === "transfer") return router.push(`/register/${reg.reference}`);
      if (!reg.paystack_public_key || !window.PaystackPop) {
        setError("Online payment is not available right now. Please choose bank transfer."); setBusy(false); return;
      }
      new window.PaystackPop().newTransaction({
        key: reg.paystack_public_key, email: reg.email, amount: reg.amount, currency: reg.currency, reference: reg.reference,
        onSuccess: async () => {
          try { await api(`/registrations/${reg.reference}/verify`, { method: "POST" }); } catch {}
          router.push(`/register/${reg.reference}`);
        },
        onCancel: () => { setBusy(false); setError("Payment was cancelled. You can try again."); },
      });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  if (loading) return <div className="mx-auto max-w-3xl px-5"><Spinner /></div>;

  if (asked) return (
    <div className="mx-auto max-w-2xl px-5 py-14">
      <h1 className="text-5xl font-bold uppercase text-wine">Application received</h1>
      <div className="card mt-6 space-y-3">
        <p>Thank you! We have told <strong>{asked.referrer}</strong> that you would like them to help pay your registration token of <strong>{naira(asked.amount, asked.currency)}</strong>.</p>
        <p className="text-sm text-muted">As soon as it is paid, you will receive your matric number and sign-in details by email. Your application number is <strong className="font-mono">{asked.reference}</strong>.</p>
        <p className="text-sm">Able to pay yourself after all? <Link href={`/register/${asked.reference}`} className="font-semibold text-wine underline">Pay now</Link></p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-5 py-14">
      <Script src="https://js.paystack.co/v2/inline.js" strategy="afterInteractive" />
      <h1 className="text-5xl font-bold uppercase text-wine">Application form</h1>
      <p className="mt-3 text-muted">
        {info?.cohort ? <>Registering for <strong>{info.cohort.name}</strong>. </> : null}
        Registration token: <strong>{info ? naira(info.registration_fee, info.currency) : "₦10,000"}</strong> — covers files, ID card, printing of forms and other administrative needs.
      </p>

      {ref && <div className="mt-6 rounded-2xl bg-purple-light/60 p-4 text-sm">🤝 You were invited by <strong>{ref.name}</strong>.</div>}

      <Link href="/register/junior" className="mt-6 flex items-center gap-4 rounded-2xl border border-flame/30 bg-orange-50 p-4 transition hover:border-flame">
        <span className="text-3xl">🧒</span>
        <span className="flex-1 text-sm"><strong className="text-orange-800">Registering a child aged 9–20?</strong> Use the Ruach Junior form. Ruach Junior runs at the same time as the adult classes.</span>
        <span className="font-semibold text-orange-800">Ruach Junior →</span>
      </Link>

      <form onSubmit={submit} className="card mt-8 space-y-8">
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Your details</legend>
          <F name="first_name" label="First name" required />
          <F name="last_name" label="Last name" required />
          <F name="email" label="Email" type="email" required />
          <F name="phone" label="Phone (with country code)" type="tel" required placeholder="+234…" />
          <F name="whatsapp" label="WhatsApp number (if different)" type="tel" placeholder="Prayer intentions are sent here" />
          <div><label className="label" htmlFor="gender">Gender</label>
            <select id="gender" name="gender" className="input"><option value="">Select…</option><option value="male">Male</option><option value="female">Female</option></select></div>
          <F name="date_of_birth" label="Date of birth (birthdays are celebrated on Saturdays)" type="date" />
          <F name="country" label="Country" required />
          <F name="city" label="City" />
          <F name="church" label="Church / Ministry" />
          <F name="occupation" label="Occupation" />
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">How will you attend?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[["onsite", "Onsite", "Attend physically every Saturday"], ["online", "Online", "Join the live class from anywhere in the world"]].map(([v, l, d]) => (
              <label key={v} className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 p-4 has-[:checked]:border-wine has-[:checked]:bg-wine/5">
                <input type="radio" name="attendance_mode" value={v} required defaultChecked={v === "online"} className="mt-1 accent-wine" />
                <span><span className="font-semibold">{l}</span><span className="block text-sm text-muted">{d}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Have you attended Ruach before?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[[false, "First time", "This is my first time at Ruach School"], [true, "Returning student", "I have attended Ruach School before"]].map(([v, l, d]) => (
              <label key={String(v)} className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 p-4 has-[:checked]:border-wine has-[:checked]:bg-wine/5">
                <input type="radio" name="returning_choice" checked={returning === v} onChange={() => setReturning(v as boolean)} className="mt-1 accent-wine" />
                <span><span className="font-semibold">{l as string}</span><span className="block text-sm text-muted">{d as string}</span></span>
              </label>
            ))}
          </div>
          {returning && (
            <div className="mt-4 max-w-xs">
              <label className="label" htmlFor="first_attended_year">Year of your first Ruach experience<span className="text-wine"> *</span></label>
              <select id="first_attended_year" name="first_attended_year" required className="input" defaultValue="">
                <option value="" disabled>Select year…</option>
                {Array.from({ length: thisYear - 1999 }, (_, i) => thisYear - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">A little more</legend>
          <F name="how_heard" label="How did you hear about Ruach School?" />
          <div><label className="label" htmlFor="expectations">What do you expect from God in this programme?</label>
            <textarea id="expectations" name="expectations" rows={4} className="input" /></div>
        </fieldset>

        <fieldset>
          <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Payment</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setMethod("paystack")} className={`rounded-xl border p-4 text-left ${method === "paystack" ? "border-wine bg-wine/5" : "border-ink/15"}`}>
              <span className="font-semibold">Pay online</span><span className="block text-sm text-muted">Card, bank or USSD via Paystack</span></button>
            <button type="button" onClick={() => setMethod("transfer")} className={`rounded-xl border p-4 text-left ${method === "transfer" ? "border-wine bg-wine/5" : "border-ink/15"}`}>
              <span className="font-semibold">Bank transfer</span><span className="block text-sm text-muted">Pay offline and upload your proof</span></button>
            {ref && <button type="button" onClick={() => setMethod("sponsor")} className={`rounded-xl border p-4 text-left sm:col-span-2 ${method === "sponsor" ? "border-wine bg-wine/5" : "border-ink/15"}`}>
              <span className="font-semibold">Ask {ref.name.split(" ")[0]} to help me pay</span><span className="block text-sm text-muted">If you cannot pay now, {ref.name} (who invited you) is told and can pay for you.</span></button>}
          </div>
          {method === "transfer" && info && (
            <div className="mt-4 rounded-xl bg-sand p-4 text-sm">
              <p>Transfer <strong>{naira(info.registration_fee, info.currency)}</strong> to:</p>
              <p className="mt-2"><strong>{info.bank.bank_name}</strong> · {info.bank.account_name}</p>
              <p className="font-mono text-lg font-bold tracking-wider">{info.bank.account_number}</p>
              <p className="mt-2 text-muted">After submitting, you&apos;ll upload your proof of payment on the next page.</p>
            </div>
          )}
        </fieldset>

        <label className="flex gap-3 text-sm"><input type="checkbox" name="agree" required className="mt-0.5 accent-wine" />
          I commit to attend every Saturday class, keep my daily covenant time with God, and follow the school&apos;s guidelines.</label>

        {error && <Alert>{error}</Alert>}
        <button className="btn-primary w-full py-3 text-base" disabled={busy}>
          {busy ? "Please wait…" : method === "sponsor" ? `Submit and ask ${ref?.name.split(" ")[0] ?? ""} to pay` : method === "paystack" ? `Submit and pay ${info ? naira(info.registration_fee, info.currency) : ""}` : "Submit application"}
        </button>
      </form>
    </div>
  );
}

function F({ name, label, type = "text", required, placeholder }: { name: string; label: string; type?: string; required?: boolean; placeholder?: string }) {
  return <div><label className="label" htmlFor={name}>{label}{required && <span className="text-wine"> *</span>}</label>
    <input id={name} name={name} type={type} required={required} placeholder={placeholder} className="input" /></div>;
}
