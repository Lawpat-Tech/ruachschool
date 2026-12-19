"use client";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type F = { key: string; label: string; section: string; description: string; enabled: boolean };

type S = Record<string, string | number | boolean | null | F[]> & { features: F[]; r2_configured: boolean; youtube_enabled: boolean; registration_fee: number; junior_fee: number };

export default function Settings() {
  const { data, loading, setData } = useApi<S>("/admin/settings");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const json = { ...f, registration_fee: Math.round(Number(f.registration_fee_naira) * 100), junior_fee: Math.round(Number(f.junior_fee_naira) * 100),
      group_capacity: Number(f.group_capacity), max_groups: Number(f.max_groups), accountability_size: Number(f.accountability_size), youtube_enabled: f.youtube_enabled === "on" };
    delete (json as Record<string, unknown>).registration_fee_naira; delete (json as Record<string, unknown>).junior_fee_naira;
    const ew: Record<string, number> = {};
    for (const k of ["attendance", "covenant", "insight", "camps", "quizzes"]) { ew[k] = Number(f[`w_${k}`] ?? 0); delete (json as Record<string, unknown>)[`w_${k}`]; }
    Object.assign(json, { engagement_weights: ew, certificate_threshold: Number(f.certificate_threshold), insight_min_words: Number(f.insight_min_words), absence_alert_weeks: Number(f.absence_alert_weeks) });
    try { setData(await api<S>("/admin/settings", { method: "PUT", json })); setMsg({ kind: "success", text: "Settings saved." }); }
    catch (x) { setMsg({ kind: "error", text: (x as Error).message }); }
  }

  if (loading || !data) return <Spinner />;
  const v = (k: string) => (data[k] ?? "") as string;
  return (
    <div className="space-y-6">
    <h1 className="text-4xl font-bold uppercase text-wine">Settings</h1>
    <Features initial={data.features} />
    <form onSubmit={save} className="space-y-6">
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-semibold sm:col-span-2">SMS & WhatsApp</h2>
        <p className="text-sm text-muted sm:col-span-2">Prayer intentions, announcements and flyers can go to students&apos; phones. Choose a provider, add its keys, then switch on SMS and WhatsApp under Features above. “Log only” writes messages to the server log, for testing.</p>
        <div><label className="label">SMS provider</label><select name="sms_driver" defaultValue={v("sms_driver") || "log"} className="input">
          <option value="log">Log only (testing)</option><option value="termii">Termii (Nigeria)</option><option value="twilio">Twilio</option></select></div>
        <div><label className="label">SMS sender ID</label><input name="sms_sender_id" defaultValue={v("sms_sender_id")} maxLength={11} className="input" /></div>
        <div><label className="label">Termii API key</label><input name="termii_api_key" defaultValue={v("termii_api_key")} className="input font-mono" autoComplete="off" /></div>
        <div />
        <div><label className="label">WhatsApp provider</label><select name="whatsapp_driver" defaultValue={v("whatsapp_driver") || "log"} className="input">
          <option value="log">Log only (testing)</option><option value="meta">WhatsApp Business (Meta Cloud API)</option><option value="twilio">Twilio WhatsApp</option></select></div>
        <div><label className="label">Meta phone number ID</label><input name="meta_whatsapp_phone_id" defaultValue={v("meta_whatsapp_phone_id")} className="input font-mono" /></div>
        <div className="sm:col-span-2"><label className="label">Meta access token</label><input name="meta_whatsapp_token" defaultValue={v("meta_whatsapp_token")} className="input font-mono" autoComplete="off" /></div>
        <div><label className="label">Approved template name</label><input name="meta_whatsapp_template" defaultValue={v("meta_whatsapp_template")} className="input font-mono" /></div>
        <div><label className="label">Template language</label><input name="meta_whatsapp_language" defaultValue={v("meta_whatsapp_language")} className="input font-mono" /></div>
        <div><label className="label">Twilio account SID</label><input name="twilio_sid" defaultValue={v("twilio_sid")} className="input font-mono" /></div>
        <div><label className="label">Twilio auth token</label><input name="twilio_token" defaultValue={v("twilio_token")} className="input font-mono" autoComplete="off" /></div>
        <div><label className="label">Twilio SMS number</label><input name="twilio_sms_from" defaultValue={v("twilio_sms_from")} className="input" /></div>
        <div><label className="label">Twilio WhatsApp number</label><input name="twilio_whatsapp_from" defaultValue={v("twilio_whatsapp_from")} className="input" /></div>
        <p className="text-xs text-muted sm:col-span-2">WhatsApp only lets a business start a conversation with a template Meta has approved. Create one named as above with three text fields: title, message and the dashboard link (an image header is used for flyers).</p>
      </section>
      <section className="card grid gap-4 sm:grid-cols-3">
        <h2 className="text-2xl font-semibold sm:col-span-3">Groups</h2>
        <div><label className="label">Students per group (max)</label><input name="group_capacity" type="number" min={10} max={500} defaultValue={Number(data.group_capacity ?? 100)} className="input" /></div>
        <div><label className="label">Groups per intake (max)</label><input name="max_groups" type="number" min={1} max={50} defaultValue={Number(data.max_groups ?? 15)} className="input" /></div>
        <div><label className="label">Accountability group size</label><input name="accountability_size" type="number" min={2} max={12} defaultValue={Number(data.accountability_size ?? 5)} className="input" /></div>
        <p className="text-xs text-muted sm:col-span-3">New students are placed automatically into the least-full group of their intake; a new numbered group opens when all are full. Each group is divided into accountability groups whose leader changes every 4 weeks.</p>
      </section>
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-semibold sm:col-span-2">Registration & bank transfer</h2>
        <div><label className="label">Registration fee (₦)</label><input name="registration_fee_naira" type="number" min={0} defaultValue={data.registration_fee / 100} className="input" /></div>
        <div><label className="label">Ruach Junior fee per child (₦)</label><input name="junior_fee_naira" type="number" min={0} defaultValue={(data.junior_fee ?? 1000000) / 100} className="input" /></div>
        <div><label className="label">Currency</label><input name="currency" defaultValue={v("currency")} maxLength={3} className="input" /></div>
        <div><label className="label">Bank name</label><input name="bank_name" defaultValue={v("bank_name")} className="input" /></div>
        <div><label className="label">Account name</label><input name="bank_account_name" defaultValue={v("bank_account_name")} className="input" /></div>
        <div><label className="label">Account number</label><input name="bank_account_number" defaultValue={v("bank_account_number")} className="input" /></div>
      </section>
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-semibold sm:col-span-2">Paystack</h2>
        <div><label className="label">Public key</label><input name="paystack_public_key" defaultValue={v("paystack_public_key")} placeholder="pk_live_…" className="input font-mono" /></div>
        <div><label className="label">Secret key</label><input name="paystack_secret_key" defaultValue={v("paystack_secret_key")} placeholder="sk_live_…" className="input font-mono" autoComplete="off" /></div>
        <p className="text-xs text-muted sm:col-span-2">Set the webhook URL in your Paystack dashboard to <code>{`${process.env.NEXT_PUBLIC_API_URL ?? "https://api.yourdomain"}/paystack/webhook`}</code>.</p>
      </section>
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-semibold sm:col-span-2">Media storage</h2>
        <p className="text-sm sm:col-span-2">Cloudflare R2: {data.r2_configured ? <span className="badge bg-emerald-100 text-emerald-800">connected</span> : <span className="badge bg-amber-100 text-amber-800">not configured — files are stored on the server</span>} <span className="text-xs text-muted">(set R2 keys in the backend .env)</span></p>
        <label className="flex items-center gap-3 sm:col-span-2"><input type="checkbox" name="youtube_enabled" defaultChecked={data.youtube_enabled} className="h-4 w-4 accent-wine" />
          <span><strong>Enable YouTube storage for videos</strong><span className="block text-xs text-muted">Videos are uploaded to your channel as <em>unlisted</em> and embedded only inside the student dashboard.</span></span></label>
        <div><label className="label">Google OAuth client ID</label><input name="youtube_client_id" defaultValue={v("youtube_client_id")} className="input font-mono" /></div>
        <div><label className="label">Google OAuth client secret</label><input name="youtube_client_secret" defaultValue={v("youtube_client_secret")} className="input font-mono" autoComplete="off" /></div>
        <div className="sm:col-span-2"><label className="label">YouTube refresh token</label><input name="youtube_refresh_token" defaultValue={v("youtube_refresh_token")} className="input font-mono" autoComplete="off" /></div>
      </section>
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-semibold sm:col-span-2">School details</h2>
        <div><label className="label">Class day</label><input name="class_day" defaultValue={v("class_day")} className="input" /></div>
        <div><label className="label">Class time</label><input name="class_time" defaultValue={v("class_time")} className="input" /></div>
        <div><label className="label">Contact email</label><input name="contact_email" type="email" defaultValue={v("contact_email")} className="input" /></div>
        <div><label className="label">Contact phone</label><input name="contact_phone" defaultValue={v("contact_phone")} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Address</label><input name="contact_address" defaultValue={v("contact_address")} className="input" /></div>
      </section>
      <section className="card grid gap-4 sm:grid-cols-3">
        <h2 className="text-2xl font-semibold sm:col-span-3">Attendance, Covenant time and giving</h2>
        <div><label className="label" htmlFor="s-start">Students arrive by</label><input id="s-start" name="class_starts_at" type="time" defaultValue={v("class_starts_at")} className="input" /></div>
        <div><label className="label" htmlFor="s-late">Late after</label><input id="s-late" name="late_after" type="time" defaultValue={v("late_after")} className="input" /><p className="mt-1 text-xs text-muted">Arriving after this time is recorded as late (still attended).</p></div>
        <div><label className="label" htmlFor="s-poll">Covenant time poll opens at</label><input id="s-poll" name="covenant_poll_time" type="time" defaultValue={v("covenant_poll_time")} className="input" /></div>
        <div className="sm:col-span-3"><label className="label" htmlFor="s-po">Prophet offering note (shown to students)</label><input id="s-po" name="prophet_offering_note" defaultValue={v("prophet_offering_note")} className="input" /></div>
      </section>
      <section className="card grid gap-4 sm:grid-cols-5">
        <h2 className="text-2xl font-semibold sm:col-span-5">Engagement &amp; certification</h2>
        <p className="text-sm text-muted sm:col-span-5">Each student&apos;s engagement is a weighted average of these. Weights are relative (they need not add up to 100); set one to 0 to leave it out.</p>
        {([["attendance", "Attendance"], ["covenant", "Covenant time"], ["insight", "Daily insight"], ["camps", "Camp attendance"], ["quizzes", "Quiz scores"]] as const).map(([k, label]) => (
          <div key={k}><label className="label" htmlFor={`w-${k}`}>{label}</label>
            <input id={`w-${k}`} name={`w_${k}`} type="number" min={0} max={100} defaultValue={(data.engagement_weights as unknown as Record<string, number> | null)?.[k] ?? 0} className="input" /></div>))}
        <div><label className="label" htmlFor="s-thr">Certificate pass mark (%)</label><input id="s-thr" name="certificate_threshold" type="number" min={1} max={100} defaultValue={v("certificate_threshold")} className="input" /></div>
        <div><label className="label" htmlFor="s-words">Daily insight: fewest words</label><input id="s-words" name="insight_min_words" type="number" min={1} max={500} defaultValue={v("insight_min_words")} className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="s-abs">Alert pastors after this many missed meetings in a row</label><input id="s-abs" name="absence_alert_weeks" type="number" min={2} max={12} defaultValue={v("absence_alert_weeks")} className="input" /></div>
      </section>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <button className="btn-primary">Save settings</button>
    </form>
    </div>
  );
}

/** Super Admin: switch optional features on or off. Each switch saves at once. */
function Features({ initial }: { initial: F[] }) {
  const { hasRole, refresh } = useAuth();
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const sup = hasRole("super_admin");
  const sections = [...new Set(items.map((f) => f.section))];

  async function toggle(f: F) {
    setBusy(f.key);
    try { const r = await api<{ features: F[] }>("/admin/settings/features", { method: "PUT", json: { features: { [f.key]: !f.enabled } } }); setItems(r.features); await refresh(); }
    finally { setBusy(null); }
  }
  return (
    <section className="card">
      <h2 className="text-2xl font-semibold">Features</h2>
      <p className="text-sm text-muted">{sup ? "Switch parts of Ruach School on or off. Changes apply immediately for everyone." : "Only the Super Admin can change these."}</p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">{sections.map((s) => (
        <div key={s}><h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-flame">{s}</h3>
          <ul className="divide-y divide-ink/5 rounded-xl border border-ink/10">{items.filter((f) => f.section === s).map((f) => (
            <li key={f.key} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{f.label}</p><p className="text-xs text-muted">{f.description}</p></div>
              <button type="button" role="switch" aria-checked={f.enabled} aria-label={f.label} disabled={!sup || busy === f.key} onClick={() => toggle(f)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition ${f.enabled ? "bg-wine" : "bg-zinc-300"} disabled:opacity-60`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${f.enabled ? "left-[22px]" : "left-0.5"}`} /></button>
            </li>))}</ul></div>))}</div>
    </section>
  );
}
