"use client";
import Link from "next/link";
import { useState } from "react";
import { Alert, Empty, Spinner } from "@/components/ui";
import { WhatsAppButton } from "@/components/WhatsApp";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Day = { day: number; name: string; date: string | null };
export type CampInfo = {
  id: number; name: string; days: number; first_day: string; month?: number | null; starts_on: string | null; ends_on: string | null;
  schedule: Day[]; past: boolean;
};
type MyCamp = CampInfo & {
  response: { coming: boolean; reason?: string | null } | null;
  marks: { id: number; day: number; session: "morning" | "evening"; status: Status; reason?: string | null }[];
  attended: number; sessions: number;
};
type Status = "present" | "late" | "absent";
export type ReasonItem = {
  type: "class" | "camp"; id: number; status: "late" | "absent"; date: string | null; label: string; reason?: string | null;
  requested_at?: string | null; student?: { id: number; name: string; matric_no?: string; phone?: string | null; group?: string | null };
};

const day = (d: string) => new Date(`${d}T12:00:00`);
const fmtDay = (d: string) => day(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const campDays = (c: CampInfo) => c.schedule.map((d) => d.name).join(", ");
export const campWhen = (c: CampInfo) =>
  c.starts_on && c.ends_on ? `${fmtDay(c.starts_on)} – ${fmtDay(c.ends_on)}` : `${campDays(c)}${c.month ? ` in month ${c.month}` : ""} · date to be announced`;

const STATUS: Record<Status, { icon: string; label: string; on: string }> = {
  present: { icon: "✓", label: "Present", on: "bg-[#0aac23] text-white" },
  late: { icon: "◷", label: "Late", on: "bg-[#fbb315] text-ink" },
  absent: { icon: "✗", label: "Absent", on: "bg-[#dc3c3d] text-white" },
};

/* ------------------------------------------------------------------ Student: reasons */

function ReasonForm({ item, onSaved, min }: { item: ReasonItem; onSaved: () => void; min: number }) {
  const [text, setText] = useState(item.reason ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="mt-2 space-y-2" onSubmit={async (e) => {
      e.preventDefault(); setErr(null); setBusy(true);
      try { await api("/me/reasons", { method: "POST", json: { type: item.type, id: item.id, reason: text } }); onSaved(); }
      catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
    }}>
      <label className="sr-only" htmlFor={`r-${item.type}-${item.id}`}>Reason for {item.label}</label>
      <textarea id={`r-${item.type}-${item.id}`} rows={2} className="input" value={text} onChange={(e) => setText(e.target.value)}
        placeholder={item.status === "late" ? "Why were you late?" : "Why were you absent?"} />
      <div className="flex items-center gap-3">
        <button className="btn-primary py-1.5" disabled={busy || text.trim().length < min}>{busy ? "Sending…" : "Send reason"}</button>
        {err && <span className="text-sm text-red-700">{err}</span>}
      </div>
    </form>
  );
}

/** Dashboard: lateness and camp absences still waiting for a reason. Hidden when there are none. */
export function ReasonsCard() {
  const { data, reload } = useApi<{ missing: ReasonItem[]; given: ReasonItem[]; min_length: number }>("/me/reasons");
  if (!data?.missing.length) return null;
  return (
    <div id="reasons" className="card scroll-mt-24 border-l-4 border-[#fbb315]">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">Reasons needed</p>
      <h2 className="mt-1 font-display text-2xl font-bold uppercase text-wine">Please explain {data.missing.length === 1 ? "this" : `these ${data.missing.length}`}</h2>
      <p className="text-sm text-muted">Every lateness and every camp session missed needs your reason. Your group pastor sees it.</p>
      <ul className="mt-4 space-y-4">
        {data.missing.map((i) => (
          <li key={`${i.type}-${i.id}`} className="rounded-xl bg-sand/60 p-3">
            <p className="text-sm font-semibold">{STATUS[i.status].icon} {i.status === "late" ? "Late" : "Absent"}: {i.label}</p>
            {i.requested_at && <p className="text-xs text-muted">Your pastor asked for this reason.</p>}
            <ReasonForm item={i} onSaved={reload} min={data.min_length} />
          </li>))}
      </ul>
    </div>
  );
}

/** My attendance page: every reason, given or missing. */
export function MyReasons() {
  const { data, reload } = useApi<{ missing: ReasonItem[]; given: ReasonItem[]; min_length: number }>("/me/reasons");
  const [editing, setEditing] = useState<string | null>(null);
  if (!data) return null;
  if (!data.missing.length && !data.given.length) return null;
  return (
    <div id="my-reasons" className="card scroll-mt-24">
      <h2 className="text-2xl font-semibold">Reasons for lateness and camp absence</h2>
      <ul className="mt-3 divide-y divide-black/5">
        {[...data.missing, ...data.given].map((i) => {
          const k = `${i.type}-${i.id}`;
          return (
            <li key={k} className="py-3">
              <p className="text-sm font-semibold">{STATUS[i.status].icon} {i.status === "late" ? "Late" : "Absent"}: {i.label}</p>
              {i.reason && editing !== k ? <p className="mt-1 text-sm text-ink/80">“{i.reason}” <button className="ml-2 text-xs text-wine underline" onClick={() => setEditing(k)}>Edit</button></p>
                : <ReasonForm item={i} min={data.min_length} onSaved={() => { setEditing(null); reload(); }} />}
            </li>);
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ Student: camp reply */

export function CampCard() {
  const { data, reload } = useApi<{ camps: MyCamp[]; next_id: number | null }>("/me/camps");
  const [declining, setDeclining] = useState(false);
  const [changing, setChanging] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!data) return null;
  const c = data.camps.find((x) => x.id === data.next_id);
  const done = data.camps.filter((x) => x.sessions > 0);
  if (!c && !done.length) return null;
  async function reply(coming: boolean) {
    if (!c) return;
    setErr(null);
    try { await api(`/me/camps/${c.id}/response`, { method: "POST", json: { coming, reason: coming ? null : reason } }); setDeclining(false); setChanging(false); reload(); }
    catch (x) { setErr((x as Error).message); }
  }
  return (
    <div id="camp" className="card scroll-mt-24">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">Camp</p>
      {c && <>
        <h2 className="mt-1 font-display text-2xl font-bold uppercase text-wine">{c.name}</h2>
        <p className="text-sm text-muted">{campWhen(c)} · attendance is taken morning and evening each day</p>
        {c.response && !changing ? (
          <div className="mt-4 rounded-xl bg-sand/70 p-3 text-sm">
            {c.response.coming ? <p><strong>✓ You said you are coming.</strong> See you there!</p>
              : <p><strong>✗ You said you cannot come.</strong> Reason: “{c.response.reason}”</p>}
            <button className="mt-2 text-xs font-semibold text-wine underline" onClick={() => { setChanging(true); setReason(c.response?.reason ?? ""); setDeclining(!c.response?.coming); }}>Change my reply</button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm font-semibold">Are you coming?</p>
            {!declining ? (
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" onClick={() => reply(true)}>Yes, I&apos;m coming</button>
                <button className="btn-ghost" onClick={() => setDeclining(true)}>I can&apos;t come</button>
              </div>
            ) : (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); reply(false); }}>
                <label className="label" htmlFor="camp-reason">Why can&apos;t you come? Give a genuine reason.</label>
                <textarea id="camp-reason" rows={3} className="input" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={15} />
                <div className="flex gap-2"><button className="btn-primary" disabled={reason.trim().length < 15}>Send</button>
                  <button type="button" className="btn-ghost" onClick={() => setDeclining(false)}>Back</button></div>
              </form>
            )}
            {err && <Alert>{err}</Alert>}
          </div>
        )}
      </>}
      {done.length > 0 && (
        <ul className={`${c ? "mt-4 border-t border-black/5 pt-3" : "mt-2"} space-y-1 text-sm`}>
          {done.map((x) => <li key={x.id} className="flex justify-between"><span>{x.name}</span><span className="text-muted">{x.attended} of {x.sessions} sessions</span></li>)}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Pastor / office: camp sheet */

type Sheet = {
  camps: CampInfo[]; groups: { id: number; name: string }[]; camp_id: number; group_id: number | null; day: number; session: "morning" | "evening";
  replies: { coming: number; not_coming: number; no_reply: number };
  students: { id: number; name: string; matric_no?: string; phone?: string | null; managed_by_pastor: boolean; mark_id: number | null; status: Status | null;
    reason?: string | null; reminded_at?: string | null; attended_sessions: number; marked_sessions: number; response: { coming: boolean; reason?: string | null } | null }[];
};

export function AskButton({ type, id, asked, onDone }: { type: "class" | "camp"; id: number; asked?: string | null; onDone?: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "already">("idle");
  if (state === "sent") return <span className="text-xs text-[#08711a]">✓ Asked</span>;
  if (state === "already") return <span className="text-xs text-muted">Asked recently</span>;
  return (
    <button className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wine hover:bg-purple-light" disabled={state === "busy"}
      title={asked ? `Last asked ${new Date(asked).toLocaleString("en-GB")}` : undefined}
      onClick={async () => { setState("busy"); const r = await api<{ sent: number }>("/pastor/reasons/request", { method: "POST", json: { type, id } }); setState(r.sent ? "sent" : "already"); onDone?.(); }}>
      🔔 Ask for reason</button>
  );
}

export function CampSheet() {
  const [q, setQ] = useState<{ camp?: number; group?: number; day?: number; session?: string }>({});
  const params = new URLSearchParams(Object.entries({ camp_id: q.camp, group_id: q.group, day: q.day, session: q.session }).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
  const { data, loading, setData, reload } = useApi<Sheet>(`/pastor/camps?${params}`);
  const [err, setErr] = useState<string | null>(null);
  if (loading || !data) return <Spinner />;
  const camp = data.camps.find((c) => c.id === data.camp_id)!;
  async function mark(userId: number, status: Status | null) {
    if (!data) return;
    setErr(null);
    setData({ ...data, students: data.students.map((s) => (s.id === userId ? { ...s, status } : s)) });
    try {
      const r = await api<{ reason?: string | null }>(`/pastor/camps/${data.camp_id}/attendance`, { method: "POST", json: { user_id: userId, day: data.day, session: data.session, status } });
      if (r.reason) setData((d) => d && ({ ...d, students: d.students.map((s) => (s.id === userId ? { ...s, reason: r.reason } : s)) }));
    } catch (x) { setErr((x as Error).message); reload(); }
  }
  const marked = data.students.filter((s) => s.status).length;
  const here = data.students.filter((s) => s.status === "present" || s.status === "late").length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="cs-camp">Camp</label>
          <select id="cs-camp" className="input" value={data.camp_id} onChange={(e) => setQ({ ...q, camp: Number(e.target.value), day: 1 })}>{data.camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        {data.groups.length > 1 && <div><label className="label" htmlFor="cs-group">Group</label>
          <select id="cs-group" className="input" value={data.group_id ?? ""} onChange={(e) => setQ({ ...q, group: Number(e.target.value) })}>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>}
      </div>
      <p className="text-sm text-muted">{campWhen(camp)}</p>

      <div className="card grid grid-cols-3 gap-3 p-4 text-center">
        <div><p className="font-display text-3xl font-bold text-wine">{data.replies.coming}</p><p className="text-xs text-muted">✓ coming</p></div>
        <div><p className="font-display text-3xl font-bold text-wine">{data.replies.not_coming}</p><p className="text-xs text-muted">✗ not coming (with reason)</p></div>
        <div><p className="font-display text-3xl font-bold text-wine">{data.replies.no_reply}</p><p className="text-xs text-muted">no reply yet</p></div>
      </div>

      <div role="tablist" aria-label="Camp session" className="flex flex-wrap gap-2">
        {camp.schedule.flatMap((d) => (["morning", "evening"] as const).map((s) => {
          const on = data.day === d.day && data.session === s;
          return <button key={`${d.day}-${s}`} role="tab" aria-selected={on} onClick={() => setQ({ ...q, camp: data.camp_id, day: d.day, session: s })}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${on ? "bg-wine text-white" : "bg-sand text-ink hover:bg-purple-light"}`}>
            {d.name.slice(0, 3)}{d.date ? ` ${day(d.date).getDate()}` : ""} · {s === "morning" ? "Morning" : "Evening"}</button>;
        }))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm"><strong>{here}</strong> of {data.students.length} here · {data.students.length - marked} not marked</p>
        {marked < data.students.length && data.group_id && (
          <button className="btn-ghost" onClick={async () => {
            if (!confirm(`Mark the ${data.students.length - marked} unmarked student(s) absent for this session? They will be asked for a reason.`)) return;
            await api(`/pastor/camps/${data.camp_id}/attendance/rest`, { method: "POST", json: { group_id: data.group_id, day: data.day, session: data.session } }); reload();
          }}>Mark the rest absent</button>)}
      </div>
      {err && <Alert>{err}</Alert>}

      {!data.students.length ? <Empty>No students in this group.</Empty> : (
        <div className="card divide-y divide-black/5 p-0">
          {data.students.map((s) => (
            <div key={s.id} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/pastor/students/${s.id}`} className="font-semibold text-wine hover:underline">{s.name}</Link>
                  <p className="text-xs text-muted">{s.matric_no} · {s.attended_sessions} of {s.marked_sessions} sessions ·{" "}
                    {s.response ? (s.response.coming ? "✓ said coming" : s.reason === s.response.reason ? "✗ said not coming" : `✗ said not coming: “${s.response.reason}”`) : "no reply"}</p>
                </div>
                <div role="radiogroup" aria-label={`${s.name} this session`} className="flex gap-1.5">
                  {(Object.keys(STATUS) as Status[]).map((k) => (
                    <button key={k} role="radio" aria-checked={s.status === k} onClick={() => mark(s.id, s.status === k ? null : k)}
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${s.status === k ? STATUS[k].on : "bg-sand text-ink hover:bg-purple-light"}`}>{STATUS[k].icon} {STATUS[k].label}</button>))}
                </div>
              </div>
              {(s.status === "late" || s.status === "absent") && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  {s.reason ? <span className="text-ink/80">Reason: “{s.reason}”</span> : <>
                    <span className="text-muted">No reason yet.</span>
                    {s.mark_id && <AskButton type="camp" id={s.mark_id} asked={s.reminded_at} />}
                    <WhatsAppButton phone={s.phone} text={`Hello ${s.name.split(" ")[0]}, we missed you at ${camp.name}. Please give your reason in your Ruach dashboard. `} />
                  </>}
                </div>
              )}
            </div>))}
        </div>
      )}
      <p className="text-xs text-muted">Students marked late or absent are notified to give a reason in their dashboard, and reminded every 2 days until they do. A student who said they are not coming has that reason used.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Pastor / office: all reasons */

export function ReasonsBoard({ studentLink = (id: number) => `/pastor/students/${id}` }: { studentLink?: (id: number) => string }) {
  const [missing, setMissing] = useState(true);
  const { data, loading, reload } = useApi<{ missing: number; items: ReasonItem[] }>(`/pastor/reasons${missing ? "?missing=1" : ""}`);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="rb-show">Show</label>
          <select id="rb-show" className="input" value={missing ? "missing" : "all"} onChange={(e) => setMissing(e.target.value === "missing")}>
            <option value="missing">Reason not given yet</option><option value="all">All lateness and camp absences</option></select></div>
        {!!data?.missing && <button className="btn-primary max-md:w-full" onClick={async () => {
          const r = await api<{ sent: number }>("/pastor/reasons/request", { method: "POST", json: { all: true } });
          setMsg(r.sent ? `Asked ${r.sent} time${r.sent === 1 ? "" : "s"}. Students get a notification.` : "Everyone has been asked in the last 12 hours."); reload();
        }}>🔔 Ask everyone for missing reasons ({data.missing})</button>}
      </div>
      {msg && <Alert kind="success">{msg}</Alert>}
      {loading || !data ? <Spinner /> : !data.items.length ? <Empty>{missing ? "Every lateness and camp absence has a reason. 🙌" : "No lateness or camp absence yet."}</Empty> : (
        <div className="card divide-y divide-black/5 p-0">
          {data.items.map((i) => (
            <div key={`${i.type}-${i.id}`} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 md:px-5">
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${STATUS[i.status].on}`} aria-hidden>{STATUS[i.status].icon}</span>
              <div className="min-w-[12rem] flex-1">
                <p className="text-sm"><Link href={studentLink(i.student!.id)} className="font-semibold text-wine hover:underline">{i.student!.name}</Link>
                  <span className="text-muted"> · {i.student!.group} · {i.status === "late" ? "late" : "absent"}: {i.label}</span></p>
                {i.reason ? <p className="mt-1 text-sm text-ink/80">“{i.reason}”</p> : <p className="mt-1 text-sm text-muted">No reason yet{i.requested_at ? ` · last asked ${new Date(i.requested_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}</p>}
              </div>
              {!i.reason && <div className="ml-10 flex gap-2 md:ml-0"><AskButton type={i.type} id={i.id} asked={i.requested_at} />
                <WhatsAppButton phone={i.student!.phone} text={`Hello ${i.student!.name.split(" ")[0]}, please give the reason for: ${i.label}, in your Ruach dashboard. `} /></div>}
            </div>))}
        </div>
      )}
    </div>
  );
}
