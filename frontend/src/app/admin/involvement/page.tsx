"use client";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Empty, Modal, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Req = { id: number; type: string; status: string; details: Record<string, string | string[] | null>; admin_note?: string | null; created_at: string;
  user: { id: number; name: string; email: string; phone?: string; matric_no?: string; attendance_mode?: string; group?: { name: string } | null }; handler?: { name: string } | null };
type Res = { data: Req[]; counts: Record<string, Record<string, number>> };

const TABS = [
  { type: "seraph", label: "Ruach Seraph", icon: "🎺", note: "Ruach music ministers — singers and instrumentalists." },
  { type: "volunteer", label: "Ruach Volunteers", icon: "🤝", note: "The Ruach workforce." },
  { type: "baptism", label: "Baptism", icon: "💧", note: "Baptism holds after Alpha Camp." },
  { type: "minister", label: "Ruach minister", icon: "🔥", note: "Students and Fellows applying to serve. To appoint one, go to Students & ministers and use “Make Ruach minister”." },
];
const STATUS_TONE: Record<string, string> = { pending: "bg-gold-light text-ink", accepted: "bg-green-100 text-green-800", completed: "bg-green-100 text-green-800", declined: "bg-zinc-200 text-zinc-700" };
const LABEL: Record<string, string> = { role: "Wants to serve as", calling: "Calling", ministry_experience: "Experience", church: "Church", spiritual_gifts: "Gifts", referee_name: "Referee", referee_phone: "Referee phone", agree: "Commitment", area: "Ministers in", voice_part: "Voice part", instruments: "Instruments", experience: "Experience", areas: "Areas", availability: "Availability", skills: "Skills", previously_baptized: "Baptized before", note: "Note" };
const BAPT: Record<string, string> = { never: "No, never", infant: "As an infant", other: "In another way" };

export default function Involvement() {
  const [type, setType] = useState("seraph");
  const [status, setStatus] = useState("pending");
  const { data, loading, reload } = useApi<Res>(`/admin/involvement?type=${type}&status=${status}`);
  const [edit, setEdit] = useState<Req | null>(null);
  const tab = TABS.find((t) => t.type === type)!;

  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Seraph, volunteers, baptism & ministers</h1><p className="text-muted">Requests students send from their dashboards.</p></div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const pending = data?.counts?.[t.type]?.pending ?? 0;
          return <button key={t.type} onClick={() => setType(t.type)} className={`rounded-full px-4 py-2 text-sm font-semibold ${type === t.type ? "bg-wine text-cream" : "bg-white text-ink shadow-sm"}`}>
            {t.icon} {t.label}{pending ? <span className="ml-2 rounded-full bg-flame px-2 text-xs text-white">{pending}</span> : null}</button>;
        })}
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input ml-auto w-44" aria-label="Status">
          <option value="">All statuses</option>{["pending", "accepted", "completed", "declined"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
      </div>
      <p className="text-sm text-muted">{tab.note}</p>
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No {status || ""} {tab.label.toLowerCase()} requests.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.data.map((r) => (
            <div key={r.id} className="card">
              <div className="flex items-start gap-3">
                <Avatar name={r.user.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.user.name}</p>
                  <p className="text-xs text-muted">{[r.user.matric_no, r.user.group?.name, r.user.attendance_mode].filter(Boolean).join(" · ")}</p>
                  <p className="text-xs text-muted">{r.user.email}{r.user.phone ? ` · ${r.user.phone}` : ""}</p>
                </div>
                <span className={`badge ${STATUS_TONE[r.status]}`}>{r.status}</span>
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                {Object.entries(r.details ?? {}).filter(([, v]) => v && (!Array.isArray(v) || v.length)).map(([k, v]) => (
                  <div key={k} className="flex gap-2"><dt className="w-32 shrink-0 text-muted">{LABEL[k] ?? k}</dt>
                    <dd>{Array.isArray(v) ? v.join(", ") : k === "previously_baptized" ? BAPT[v as string] ?? v : String(v)}</dd></div>
                ))}
              </dl>
              {r.admin_note && <p className="mt-2 rounded-lg bg-sand p-2 text-xs">Note: {r.admin_note}</p>}
              <div className="mt-3 flex items-center justify-between text-xs text-muted">
                <span>Sent {fmtDate(r.created_at)}{r.handler ? ` · handled by ${r.handler.name}` : ""}</span>
                <button onClick={() => setEdit(r)} className="font-semibold text-wine hover:underline">Respond</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && (
        <Modal title={`Respond to ${edit.user.name}`} onClose={() => setEdit(null)}>
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
            await api(`/admin/involvement/${edit.id}`, { method: "PATCH", json: f }); setEdit(null); reload(); }}>
            <div><label className="label" htmlFor="st">Status</label>
              <select id="st" name="status" defaultValue={edit.status} className="input">
                <option value="pending">Pending</option><option value="accepted">Accepted{edit.type === "baptism" ? " — scheduled" : " — welcome to the team"}</option>
                {edit.type === "baptism" && <option value="completed">Completed — baptized</option>}<option value="declined">Declined</option></select></div>
            <div><label className="label" htmlFor="nt">Note to the student (optional)</label><textarea id="nt" name="admin_note" rows={3} defaultValue={edit.admin_note ?? ""} placeholder={edit.type === "baptism" ? "e.g. Baptism holds on Saturday 10 April after class. Bring a change of clothes." : "e.g. Rehearsals hold Fridays at 5 PM."} className="input" /></div>
            <p className="text-xs text-muted">The student gets a notification on their dashboard when the status changes.</p>
            <button className="btn-primary w-full">Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
