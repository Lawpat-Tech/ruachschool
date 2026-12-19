"use client";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, naira } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type Info = { junior_fee: number; currency: string; cohort: { name: string } | null; bank: { bank_name: string; account_name: string; account_number: string } };
type Created = { reference: string; amount: number; currency: string; email: string; paystack_public_key: string | null };
type Child = { key: number; first_name: string; last_name: string; date_of_birth: string; gender: string; school_class: string; medical_notes: string };

const today = new Date();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const maxDob = iso(new Date(today.getFullYear() - 9, today.getMonth(), today.getDate()));
const minDob = iso(new Date(today.getFullYear() - 21, today.getMonth(), today.getDate() + 1));
const ageOf = (dob: string) => { const d = new Date(dob); let a = today.getFullYear() - d.getFullYear(); if (today < new Date(today.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };

export default function JuniorRegister() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: info, loading } = useApi<Info>("/info");
  const [method, setMethod] = useState<"paystack" | "transfer">("paystack");
  const [children, setChildren] = useState<Child[]>([{ key: 1, first_name: "", last_name: user?.name.split(" ").slice(-1)[0] ?? "", date_of_birth: "", gender: "", school_class: "", medical_notes: "" }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fee = info?.junior_fee ?? 1000000;
  const total = fee * children.length;

  const setChild = (k: number, patch: Partial<Child>) => setChildren((cs) => cs.map((c) => (c.key === k ? { ...c, ...patch } : c)));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const reg = await api<Created>("/registrations/junior", { method: "POST", json: {
        guardian_first_name: f.guardian_first_name, guardian_last_name: f.guardian_last_name, guardian_email: f.guardian_email,
        guardian_phone: f.guardian_phone, guardian_relationship: f.guardian_relationship, country: f.country, city: f.city,
        attendance_mode: f.attendance_mode, payment_method: method, agree: f.agree === "on",
        children: children.map(({ key: _k, ...c }) => ({ ...c, gender: c.gender || null })),
      } });
      if (method === "transfer") return router.push(`/register/${reg.reference}`);
      if (!reg.paystack_public_key || !window.PaystackPop) { setError("Online payment is not available right now. Please choose bank transfer."); setBusy(false); return; }
      new window.PaystackPop().newTransaction({
        key: reg.paystack_public_key, email: reg.email, amount: reg.amount, currency: reg.currency, reference: reg.reference,
        onSuccess: async () => { try { await api(`/registrations/${reg.reference}/verify`, { method: "POST" }); } catch {} router.push(`/register/${reg.reference}`); },
        onCancel: () => { setBusy(false); setError("Payment was cancelled. You can try again."); },
      });
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  if (loading) return <div className="mx-auto max-w-3xl px-5"><Spinner /></div>;
  const [gFirst, ...gRest] = (user?.name ?? "").split(" ");

  return (
    <>
      <section className="bg-gradient-to-br from-flame to-orange-600 py-14 text-white">
        <div className="mx-auto max-w-3xl px-5">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-white/80">Ages 9 to 20</p>
          <h1 className="mt-2 text-5xl font-bold uppercase">Ruach Junior</h1>
          <p className="mt-3 max-w-2xl text-white/90">Ruach Junior runs at the same time as the adult school. While you are in the main auditorium for your classes, your child is trained in the Ruach Junior section by Ruach Junior ministers, every Saturday from 6:30 AM to 12:00 PM.</p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-5 py-12">
        <Script src="https://js.paystack.co/v2/inline.js" strategy="afterInteractive" />
        <p className="text-muted">{info?.cohort ? <>Registering for <strong>{info.cohort.name}</strong>. </> : null}Registration: <strong>{naira(fee, info?.currency)}</strong> per child. A parent or guardian fills this form.</p>

        <form onSubmit={submit} className="card mt-6 space-y-8">
          <fieldset className="grid gap-5 sm:grid-cols-2">
            <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Parent or guardian</legend>
            <F name="guardian_first_name" label="First name" required defaultValue={gFirst} />
            <F name="guardian_last_name" label="Last name" required defaultValue={gRest.join(" ")} />
            <F name="guardian_email" label="Email" type="email" required defaultValue={user?.email} />
            <F name="guardian_phone" label="Phone (with country code)" type="tel" required placeholder="+234…" defaultValue={user?.phone} />
            <div><label className="label" htmlFor="guardian_relationship">Relationship to the child<span className="text-wine"> *</span></label>
              <select id="guardian_relationship" name="guardian_relationship" required className="input" defaultValue="">
                <option value="" disabled>Select…</option>{["Mother", "Father", "Guardian", "Grandparent", "Other relative"].map((r) => <option key={r}>{r}</option>)}</select></div>
            <F name="country" label="Country" required defaultValue={user?.country ?? "Nigeria"} />
            <F name="city" label="City" />
            <div><label className="label" htmlFor="attendance_mode">How will the child attend?</label>
              <select id="attendance_mode" name="attendance_mode" className="input" defaultValue="onsite"><option value="onsite">Onsite (Junior section)</option><option value="online">Online</option></select></div>
          </fieldset>

          <fieldset className="space-y-5">
            <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Children</legend>
            {children.map((c, i) => {
              const age = c.date_of_birth ? ageOf(c.date_of_birth) : null;
              const bad = age !== null && (age < 9 || age > 20);
              return (
                <div key={c.key} className="rounded-2xl border border-ink/10 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="font-display text-lg font-bold uppercase text-wine">Child {i + 1}{age !== null && !bad ? <span className="ml-2 text-sm font-normal normal-case text-muted">· {age} years old</span> : null}</p>
                    {children.length > 1 && <button type="button" onClick={() => setChildren((cs) => cs.filter((x) => x.key !== c.key))} className="text-sm text-red-700 hover:underline">Remove</button>}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <CF label="First name" required value={c.first_name} onChange={(v) => setChild(c.key, { first_name: v })} />
                    <CF label="Last name" required value={c.last_name} onChange={(v) => setChild(c.key, { last_name: v })} />
                    <div><label className="label">Date of birth<span className="text-wine"> *</span></label>
                      <input type="date" required min={minDob} max={maxDob} value={c.date_of_birth} onChange={(e) => setChild(c.key, { date_of_birth: e.target.value })} className="input" aria-label={`Child ${i + 1} date of birth`} />
                      {bad && <p className="mt-1 text-xs text-red-700">Ruach Junior is for ages 9 to 20.</p>}</div>
                    <div><label className="label">Gender</label>
                      <select value={c.gender} onChange={(e) => setChild(c.key, { gender: e.target.value })} className="input" aria-label={`Child ${i + 1} gender`}><option value="">Select…</option><option value="male">Male</option><option value="female">Female</option></select></div>
                    <CF label="School and class" value={c.school_class} onChange={(v) => setChild(c.key, { school_class: v })} placeholder="e.g. JSS 2, SS 3, 200 level" />
                    <CF label="Allergies or medical needs" value={c.medical_notes} onChange={(v) => setChild(c.key, { medical_notes: v })} placeholder="Anything the ministers should know" />
                  </div>
                </div>
              );
            })}
            {children.length < 6 && <button type="button" onClick={() => setChildren((cs) => [...cs, { key: Date.now(), first_name: "", last_name: cs[0]?.last_name ?? "", date_of_birth: "", gender: "", school_class: "", medical_notes: "" }])}
              className="w-full rounded-2xl border-2 border-dashed border-wine/30 py-3 font-semibold text-wine hover:border-wine hover:bg-purple-light/40">＋ Add another child</button>}
          </fieldset>

          <fieldset>
            <legend className="mb-4 font-display text-xl font-bold uppercase text-wine">Payment</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setMethod("paystack")} className={`rounded-xl border p-4 text-left ${method === "paystack" ? "border-wine bg-wine/5" : "border-ink/15"}`}>
                <span className="font-semibold">Pay online</span><span className="block text-sm text-muted">Card, bank or USSD via Paystack</span></button>
              <button type="button" onClick={() => setMethod("transfer")} className={`rounded-xl border p-4 text-left ${method === "transfer" ? "border-wine bg-wine/5" : "border-ink/15"}`}>
                <span className="font-semibold">Bank transfer</span><span className="block text-sm text-muted">Pay offline and upload your proof</span></button>
            </div>
            <p className="mt-4 rounded-xl bg-sand p-4 text-sm">{children.length} child{children.length > 1 ? "ren" : ""} × {naira(fee, info?.currency)} = <strong>{naira(total, info?.currency)}</strong></p>
          </fieldset>

          <label className="flex gap-3 text-sm"><input type="checkbox" name="agree" required className="mt-0.5 accent-wine" />
            I am the parent or guardian of the child(ren) above, and I agree to bring and pick them up from the Ruach Junior section, and to follow the school&apos;s guidelines.</label>
          {error && <Alert>{error}</Alert>}
          <button className="btn-primary w-full py-3 text-base" disabled={busy}>{busy ? "Please wait…" : method === "paystack" ? `Submit and pay ${naira(total, info?.currency)}` : "Submit registration"}</button>
        </form>
      </div>
    </>
  );
}

function F({ name, label, type = "text", required, placeholder, defaultValue }: { name: string; label: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string | null }) {
  return <div><label className="label" htmlFor={name}>{label}{required && <span className="text-wine"> *</span>}</label>
    <input id={name} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue ?? undefined} className="input" /></div>;
}
function CF({ label, value, onChange, required, placeholder }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string }) {
  return <div><label className="label">{label}{required && <span className="text-wine"> *</span>}</label>
    <input value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} className="input" aria-label={label} /></div>;
}
