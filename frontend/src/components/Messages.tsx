"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { Alert, Empty, Modal, Spinner } from "./ui";
import { api, fmtDate, upload, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

export type Msg = {
  id: number; kind: "announcement" | "prayer" | "flyer" | "form"; kind_label: string; audience: string; audience_label: string;
  title: string; body?: string | null; link_url?: string | null; flyer_url?: string | null; channels: string[]; status: string;
  recipients_count: number; created_at: string; prayer_date?: string | null; scheduled_for?: string | null; sent_at?: string | null;
  sender?: { id: number; name: string; avatar_url?: string | null } | null; camp?: string | null; read_at?: string | null; read_count?: number;
};

export const KIND: Record<string, { icon: string; label: string; tone: string }> = {
  announcement: { icon: "📣", label: "Announcement", tone: "bg-wine/10 text-wine" },
  prayer: { icon: "🙏", label: "Prayer intention", tone: "bg-gold-light text-ink" },
  flyer: { icon: "🖼️", label: "Flyer", tone: "bg-flame/15 text-flame" },
  form: { icon: "📝", label: "Form to fill", tone: "bg-green-100 text-green-800" },
};
const CHANNEL: Record<string, string> = { inapp: "Dashboard", email: "Email", sms: "SMS", whatsapp: "WhatsApp" };

/* ------------------------------ Students ------------------------------ */

export function Inbox() {
  const [kind, setKind] = useState("");
  const { data, loading } = useApi<Paginated<Msg>>(`/me/messages${kind ? `?kind=${kind}` : ""}`);
  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Messages</h1>
        <p className="text-muted">Announcements, prayer intentions, flyers and forms from your group pastor and Ruach School.</p></div>
      <div className="flex flex-wrap gap-2">
        {[["", "All"], ["announcement", "📣 Announcements"], ["prayer", "🙏 Prayer intentions"], ["flyer", "🖼️ Flyers"], ["form", "📝 Forms"]].map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k ? "bg-wine text-cream" : "bg-white shadow-sm"}`}>{l}</button>
        ))}
      </div>
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No messages yet.</Empty> : (
        <ul className="card divide-y divide-ink/5 p-0">
          {data.data.map((m) => (
            <li key={m.id}>
              <Link href={`/dashboard/messages/${m.id}`} className={`flex items-start gap-3 px-5 py-4 hover:bg-sand ${m.read_at ? "" : "bg-wine/[0.03]"}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${KIND[m.kind].tone}`}>{KIND[m.kind].icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2"><span className={`truncate ${m.read_at ? "font-medium" : "font-bold"}`}>{m.title}</span>{!m.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-flame" aria-label="Unread" />}</p>
                  <p className="truncate text-sm text-muted">{m.body}</p>
                  <p className="mt-1 text-xs text-muted">{m.kind_label} · {m.sender?.name ?? "Ruach School"} · {fmtDate(m.sent_at ?? m.created_at)}</p>
                </div>
                {m.flyer_url && <img src={m.flyer_url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MessageView({ id }: { id: string }) {
  const { data: m, loading, error } = useApi<Msg>(`/me/messages/${id}`);
  if (loading) return <Spinner />;
  if (error || !m) return <Alert>This message could not be found.</Alert>;
  const k = KIND[m.kind];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/dashboard/messages" className="text-sm text-wine hover:underline">← All messages</Link>
      <article className="card overflow-hidden p-0">
        <div className="bg-gradient-to-br from-wine to-wine-dark px-6 py-6 text-cream">
          <span className={`badge ${k.tone}`}>{k.icon} {m.kind_label}</span>
          <h1 className="mt-3 font-display text-3xl font-bold uppercase leading-tight">{m.title}</h1>
          <p className="mt-1 text-sm text-cream/75">{m.prayer_date ? `For ${new Date(m.prayer_date + "T00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}` : fmtDate(m.sent_at ?? m.created_at)}{m.camp ? ` · ${m.camp}` : ""}</p>
        </div>
        <div className="space-y-5 p-6">
          {m.flyer_url && <a href={m.flyer_url} target="_blank" rel="noreferrer"><img src={m.flyer_url} alt={m.title} className="w-full rounded-xl" /></a>}
          {m.body && <p className="whitespace-pre-line text-[17px] leading-relaxed">{m.body}</p>}
          {m.link_url && <a href={m.link_url} target="_blank" rel="noreferrer" className="btn-primary">Open the form ↗</a>}
          {m.flyer_url && <a href={m.flyer_url} download className="btn-ghost ml-2">Download flyer</a>}
          <div className="flex items-center gap-3 border-t border-ink/5 pt-4">
            <Avatar name={m.sender?.name ?? "Ruach School"} url={m.sender?.avatar_url} size={40} />
            <div className="text-sm"><p className="font-semibold">{m.sender?.name ?? "Ruach School"}</p><p className="text-muted">To {m.audience_label}</p></div>
          </div>
        </div>
      </article>
    </div>
  );
}

/** Small card for the dashboard overview: latest messages. */
export function LatestMessages() {
  const { data } = useApi<Paginated<Msg>>("/me/messages");
  const items = data?.data.slice(0, 3) ?? [];
  const unread = data?.data.filter((m) => !m.read_at).length ?? 0;
  return (
    <div className="card">
      <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-widest text-flame">Messages{unread ? ` · ${unread} new` : ""}</p>
        <Link href="/dashboard/messages" className="text-sm text-wine hover:underline">All</Link></div>
      {!items.length ? <p className="mt-3 text-sm text-muted">Prayer intentions, announcements and flyers from your group pastor appear here.</p> : (
        <ul className="mt-3 space-y-3">{items.map((m) => (
          <li key={m.id}><Link href={`/dashboard/messages/${m.id}`} className="flex items-center gap-3 hover:opacity-80">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${KIND[m.kind].tone}`}>{KIND[m.kind].icon}</span>
            <span className="min-w-0"><span className={`block truncate text-sm ${m.read_at ? "" : "font-bold"}`}>{m.title}</span><span className="block text-xs text-muted">{m.kind_label} · {fmtDate(m.sent_at ?? m.created_at)}</span></span>
          </Link></li>))}</ul>
      )}
    </div>
  );
}

/* ------------------------------ Senders ------------------------------ */

type Options = { is_office: boolean; groups: { id: number; name: string; number: number | null; students_count: number }[]; cohorts: { id: number; name: string }[];
  camps: { id: number; name: string }[]; channels: Record<string, boolean> };

export function MessageCenter() {
  const { data: opts } = useApi<Options>("/send/options");
  const { data, loading, reload } = useApi<Paginated<Msg>>("/send/messages");
  const [kind, setKind] = useState<Msg["kind"] | null>(null);
  const [stats, setStats] = useState<number | null>(null);
  const [done, setDone] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">{opts?.is_office ? "Messages to students" : "Send a message"}</h1>
        <p className="text-muted">{opts?.is_office ? "Reach every student, an intake or a group directly." : "Reach your group"}: it lands in their Ruach School inbox and, where switched on, by email, SMS and WhatsApp, with a link to open it on their dashboard.</p></div>
      {done && <Alert kind="success">{done}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(KIND) as Msg["kind"][]).filter((k) => k !== "form" || opts?.is_office).map((k) => (
          <button key={k} onClick={() => setKind(k)} className="card text-left transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${KIND[k].tone}`}>{KIND[k].icon}</span>
            <p className="mt-3 font-display text-xl font-bold uppercase text-wine">{k === "form" ? "Send a form link" : `Send ${KIND[k].label.toLowerCase()}`}</p>
            <p className="text-sm text-muted">{{ announcement: "News, changes and reminders.", prayer: "Daily prayer points before and during camp.", flyer: "Attach a flyer image.", form: "e.g. the Alpha Camp feedback Google Form." }[k]}</p>
          </button>
        ))}
      </div>
      {opts && !opts.channels.sms && !opts.channels.whatsapp && <p className="text-sm text-muted">SMS and WhatsApp are switched off. The Super Admin turns them on in Settings → Features once a provider is set up. Messages still go to the dashboard{opts.channels.email ? " and by email" : ""}.</p>}
      <div className="card p-0">
        <h2 className="border-b border-ink/5 px-5 py-4 font-display text-xl font-bold uppercase text-wine">Sent and scheduled</h2>
        {loading ? <div className="p-5"><Spinner /></div> : !data?.data.length ? <div className="p-5"><Empty>Nothing sent yet.</Empty></div> : (
          <ul className="divide-y divide-ink/5">{data.data.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${KIND[m.kind].tone}`}>{KIND[m.kind].icon}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.title}</p>
                <p className="text-xs text-muted">{m.audience_label} · {m.channels.map((c) => CHANNEL[c]).join(", ")} · {m.status === "scheduled" ? `scheduled for ${fmtDate(m.scheduled_for!)}` : fmtDate(m.sent_at ?? m.created_at)}{opts?.is_office && m.sender ? ` · by ${m.sender.name}` : ""}</p></div>
              {m.status === "scheduled" ? <span className="badge bg-gold-light text-ink">Scheduled</span> : <span className="text-sm text-muted">{m.read_count ?? 0}/{m.recipients_count} opened</span>}
              <button onClick={() => setStats(m.id)} className="text-sm font-semibold text-wine hover:underline">Details</button>
            </li>))}</ul>
        )}
      </div>
      {kind && opts && <Composer kind={kind} opts={opts} onClose={() => setKind(null)} onSent={(m) => { setKind(null); reload();
        setDone(m.status === "scheduled" ? `Scheduled: “${m.title}” goes out ${fmtDate(m.scheduled_for!)}.` : `Sent “${m.title}” to ${m.recipients_count} student(s).`); }} />}
      {stats && <MessageStats id={stats} onClose={() => setStats(null)} onDeleted={() => { setStats(null); reload(); }} />}
    </div>
  );
}

function Composer({ kind, opts, onClose, onSent }: { kind: Msg["kind"]; opts: Options; onClose: () => void; onSent: (m: Msg) => void }) {
  const [audience, setAudience] = useState(opts.is_office ? "all" : "group");
  const [channels, setChannels] = useState<string[]>(Object.entries(opts.channels).filter(([, v]) => v).map(([k]) => k));
  const [later, setLater] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [pct, setPct] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null); setBusy(true);
    const f = new FormData(e.currentTarget);
    f.set("kind", kind); f.set("audience", audience);
    channels.forEach((c) => f.append("channels[]", c));
    if (!later) f.delete("scheduled_for"); else f.set("scheduled_for", new Date(String(f.get("scheduled_for"))).toISOString());
    for (const k of ["body", "prayer_date", "camp_id", "link_url", "audience_id"]) if (!f.get(k)) f.delete(k);
    if (!(f.get("flyer") as File | null)?.size) f.delete("flyer");
    try { onSent(await upload<Msg>("/send/messages", f, setPct)); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const groupCount = (id: string) => opts.groups.find((g) => String(g.id) === id)?.students_count;

  return (
    <Modal title={`${KIND[kind].icon} ${kind === "form" ? "Send a form link" : `Send ${KIND[kind].label.toLowerCase()}`}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {opts.is_office && <div><label className="label" htmlFor="m-aud">Send to</label>
            <select id="m-aud" value={audience} onChange={(e) => setAudience(e.target.value)} className="input">
              <option value="all">All current students</option><option value="cohort">One intake</option><option value="group">One group</option><option value="fellows">Ruach Fellows</option></select></div>}
          {(audience === "group" || audience === "cohort") && <div className={opts.is_office ? "" : "sm:col-span-2"}><label className="label" htmlFor="m-aid">{audience === "group" ? "Group" : "Intake"}</label>
            <select id="m-aid" name="audience_id" required className="input">
              {audience === "group" ? opts.groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.students_count} students)</option>)
                : opts.cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            {!opts.is_office && opts.groups.length === 1 && <p className="mt-1 text-xs text-muted">Goes to the {groupCount(String(opts.groups[0].id))} students of {opts.groups[0].name}.</p>}</div>}
        </div>
        <div><label className="label" htmlFor="m-title">{kind === "prayer" ? "Heading (e.g. Alpha Camp prayers — Day 2)" : "Title"}</label><input id="m-title" name="title" required maxLength={160} className="input" /></div>
        {kind === "prayer" && <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="m-pd">Prayer day</label><input id="m-pd" name="prayer_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
          <div><label className="label" htmlFor="m-camp">Camp (optional)</label><select id="m-camp" name="camp_id" className="input"><option value="">—</option>{opts.camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>}
        <div><label className="label" htmlFor="m-body">{kind === "prayer" ? "Prayer points and scripture" : "Message"}</label>
          <textarea id="m-body" name="body" rows={kind === "prayer" ? 8 : 5} maxLength={5000} className="input" placeholder={kind === "prayer" ? "1. Pray for…\n2. Pray for…\n\nScripture: …" : ""} /></div>
        {kind === "flyer" && <div><label className="label" htmlFor="m-flyer">Flyer image</label>
          <input id="m-flyer" name="flyer" type="file" accept="image/*" required onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} className="input" />
          {preview && <img src={preview} alt="Flyer preview" className="mt-2 max-h-64 rounded-xl" />}</div>}
        {kind === "form" && <div><label className="label" htmlFor="m-link">Form link</label><input id="m-link" name="link_url" type="url" required placeholder="https://forms.gle/…" className="input" /></div>}
        <fieldset><legend className="label">Also send by</legend>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-wine px-3 py-1.5 text-sm text-cream">✓ Dashboard inbox & bell</span>
            {(["email", "sms", "whatsapp"] as const).map((c) => (
              <label key={c} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${opts.channels[c] ? "border-ink/15" : "border-ink/5 text-muted opacity-60"}`} title={opts.channels[c] ? "" : "Switched off by the Super Admin"}>
                <input type="checkbox" disabled={!opts.channels[c]} checked={channels.includes(c)} onChange={(e) => setChannels((x) => e.target.checked ? [...x, c] : x.filter((y) => y !== c))} className="accent-wine" />
                {CHANNEL[c]}{!opts.channels[c] && " (off)"}</label>))}
          </div></fieldset>
        <div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} className="accent-wine" />Send later (e.g. load each day&apos;s camp prayers ahead)</label>
          {later && <input name="scheduled_for" type="datetime-local" required className="input mt-2" />}</div>
        {err && <Alert>{err}</Alert>}
        <button disabled={busy} className="btn-primary w-full">{busy ? `Sending… ${pct ? pct + "%" : ""}` : later ? "Schedule" : "Send now"}</button>
      </form>
    </Modal>
  );
}

type Stats = Msg & { delivery?: Record<string, { sent: number; failed: number; skipped: number }> | null; read_count: number;
  recipients: { id: number; name: string; read_at?: string | null; status?: Record<string, string> | null }[] };

function MessageStats({ id, onClose, onDeleted }: { id: number; onClose: () => void; onDeleted: () => void }) {
  const { data: s } = useApi<Stats>(`/send/messages/${id}`);
  return (
    <Modal title={s?.title ?? "Message"} onClose={onClose}>
      {!s ? <Spinner /> : (
        <div className="space-y-4 text-sm">
          <p className="text-muted">{s.kind_label} to {s.audience_label} · {s.recipients_count} students · {s.read_count} opened it</p>
          {s.delivery && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(s.delivery).filter(([c]) => s.channels.includes(c)).map(([c, d]) => (
            <div key={c} className="rounded-xl bg-sand p-3"><p className="font-semibold">{CHANNEL[c]}</p><p>{d.sent} sent</p>{d.failed ? <p className="text-red-700">{d.failed} failed</p> : null}{d.skipped ? <p className="text-muted">{d.skipped} no number</p> : null}</div>))}</div>}
          {s.status === "sending" && <p className="text-muted">Delivery is in progress.</p>}
          <ul className="max-h-72 divide-y divide-ink/5 overflow-y-auto">{s.recipients.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2"><span>{r.name}</span>
              <span className="text-xs text-muted">{r.read_at ? `Opened ${fmtDate(r.read_at)}` : "Not opened"}{r.status && Object.values(r.status).includes("failed") ? " · some channels failed" : ""}</span></li>))}</ul>
          {s.status === "scheduled" && <button onClick={async () => { await api(`/send/messages/${id}`, { method: "DELETE" }); onDeleted(); }} className="text-red-700 hover:underline">Cancel this scheduled message</button>}
        </div>
      )}
    </Modal>
  );
}
