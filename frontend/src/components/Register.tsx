"use client";
import { useEffect, useState } from "react";
import { Avatar } from "./Avatar";
import { ST } from "./Analytics";
import { Alert, Empty, Spinner } from "./ui";
import { AskButton } from "./Camp";
import { api, API_URL, getToken } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Row = { id: number; name: string; avatar_url?: string | null; matric_no?: string | null; attendance_mode: string; phone?: string | null;
  status: Status | null; arrived_at?: string | null; note?: string | null; joined_online_at?: string | null;
  mark_id?: number | null; reason?: string | null; reason_requested_at?: string | null };
type Status = "present" | "late" | "absent" | "excused";
type Reg = { group: { id: number; name: string }; date: string; starts_at: string; late_after: string; is_saturday: boolean; students: Row[]; recent_days: string[] };
type Groups = { groups: { id: number; name: string; students_count: number }[] };

const STATUSES: Status[] = ["present", "late", "absent", "excused"];
const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function useGroupPicker() {
  const { data } = useApi<Groups>("/send/options");
  const [group, setGroup] = useState<number | null>(null);
  useEffect(() => { if (!group && data?.groups.length) setGroup(data.groups[0].id); }, [data, group]);
  const picker = data && data.groups.length > 1
    ? <select value={group ?? ""} onChange={(e) => setGroup(Number(e.target.value))} className="input w-56" aria-label="Group">{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
    : null;
  return { group, picker, none: data && !data.groups.length };
}

export function AttendanceRegister() {
  const { group, picker, none } = useGroupPicker();
  const [date, setDate] = useState<string>("");
  const [tab, setTab] = useState<"register" | "summary">("register");
  if (none) return <Empty>You do not oversee a group yet.</Empty>;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Attendance register</h1>
          <p className="text-muted">Tap once per student. Students arrive by 6:30 AM; anyone after the late time is marked late. Late still counts as attended.</p></div>
        <div className="flex flex-wrap gap-2">{picker}
          {(["register", "summary"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? "bg-wine text-cream" : "bg-white shadow-sm"}`}>{t === "register" ? "Take register" : "Records"}</button>)}</div>
      </div>
      {!group ? <Spinner /> : tab === "register" ? <RegisterDay group={group} date={date} setDate={setDate} /> : <RegisterSummary group={group} />}
    </div>
  );
}

function RegisterDay({ group, date, setDate }: { group: number; date: string; setDate: (d: string) => void }) {
  const { data, loading, setData, error } = useApi<Reg>(`/pastor/register?group_id=${group}${date ? `&date=${date}` : ""}`);
  const [saving, setSaving] = useState<number[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  if (error) return <Alert>{error}</Alert>;
  if (loading || !data) return <Spinner />;
  const rows = data.students.filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()));
  const counts = STATUSES.reduce((o, k) => ({ ...o, [k]: data.students.filter((s) => s.status === k).length }), {} as Record<Status, number>);
  const unmarked = data.students.filter((s) => !s.status).length;
  const attended = counts.present + counts.late;

  async function save(marks: { user_id: number; status: Status | null; arrived_at?: string | null }[]) {
    setErr(null); setSaving((x) => [...x, ...marks.map((m) => m.user_id)]);
    const before = data!.students;
    setData({ ...data!, students: data!.students.map((s) => { const m = marks.find((x) => x.user_id === s.id); return m ? { ...s, status: m.status, arrived_at: m.arrived_at ?? (m.status === "present" || m.status === "late" ? s.arrived_at : null) } : s; }) });
    try {
      const r = await api<{ saved: { user_id: number; status: Status | null; arrived_at: string | null }[] }>("/pastor/register", { method: "POST", json: { group_id: group, date: data!.date, marks } });
      setData((d) => d && ({ ...d, students: d.students.map((s) => { const m = r.saved.find((x) => x.user_id === s.id); return m ? { ...s, status: m.status, arrived_at: m.arrived_at } : s; }) }));
    } catch (x) { setErr((x as Error).message); setData({ ...data!, students: before }); }
    finally { setSaving((x) => x.filter((id) => !marks.some((m) => m.user_id === id))); }
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4">
        <div><label className="label" htmlFor="reg-date">Meeting day</label>
          <input id="reg-date" type="date" value={data.date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="input w-48" /></div>
        <div className="min-w-[18rem] flex-1"><p className="font-display text-2xl font-bold uppercase text-wine">{fmtDay(data.date)}</p>
          <p className="text-sm text-muted">{data.group.name} · arrive by {data.starts_at} · late after {data.late_after}{!data.is_saturday && " · not a Saturday (camp or special meeting)"}</p></div>
        <div className="flex w-full flex-wrap gap-2 border-t border-ink/5 pt-3 text-sm">
          {STATUSES.map((k) => <span key={k} className="flex items-center gap-1.5 rounded-full bg-sand px-3 py-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ST[k].color }} />{ST[k].icon} {ST[k].label} <strong>{counts[k]}</strong></span>)}
          <span className="rounded-full bg-sand px-3 py-1">Not marked <strong>{unmarked}</strong></span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student…" className="input w-full md:w-64" aria-label="Find a student" />
        <p className="text-sm text-muted"><strong className="text-ink">{attended}</strong> of {data.students.length} came{counts.late ? ` (${counts.late} late)` : ""}</p>
        {unmarked > 0 && <button onClick={() => save(data.students.filter((s) => !s.status).map((s) => ({ user_id: s.id, status: "absent" as Status })))} className="btn-ghost ml-auto">Mark the {unmarked} not marked as absent</button>}
      </div>
      {err && <Alert>{err}</Alert>}
      {!rows.length ? <Empty>No students.</Empty> : (
        <ul className="card divide-y divide-ink/5 p-0">{rows.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Avatar name={s.name} url={s.avatar_url} size={42} />
            <div className="min-w-[10rem] flex-1">
              <p className="font-semibold">{s.name}</p>
              <p className="text-xs text-muted">{s.matric_no}{s.attendance_mode === "online" ? " · online" : ""}{s.joined_online_at ? ` · joined the live class at ${s.joined_online_at}` : ""}</p>
              {s.status === "late" && (s.reason ? <p className="mt-1 text-xs text-ink/80">Reason: “{s.reason}”</p>
                : <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">No reason yet{s.mark_id && <AskButton type="class" id={s.mark_id} asked={s.reason_requested_at} />}</p>)}
            </div>
            <div className="flex w-full items-center gap-2 md:w-auto">
              <input type="time" value={s.arrived_at ?? ""} aria-label={`${s.name} arrived at`} title="Arrival time (optional): sets on time or late"
                onChange={(e) => e.target.value && save([{ user_id: s.id, status: "present", arrived_at: e.target.value }])}
                className="hidden w-[7.5rem] rounded-lg border border-ink/15 px-2 py-1.5 text-sm md:block" />
              <div className="grid flex-1 grid-cols-4 gap-1.5 md:flex md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-ink/10" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
                {STATUSES.map((k) => {
                  const on = s.status === k;
                  return <button key={k} role="radio" aria-checked={on} disabled={saving.includes(s.id)} onClick={() => save([{ user_id: s.id, status: on ? null : k }])}
                    className={`min-h-11 rounded-xl px-1 py-2 text-xs font-semibold transition md:min-h-0 md:min-w-[4.5rem] md:rounded-none md:px-2.5 ${on ? (k === "late" ? "text-ink" : "text-white") : "bg-purple-light/60 text-wine md:bg-white md:text-muted hover:bg-sand"}`}
                    style={on ? { background: ST[k].color } : undefined}>{ST[k].icon} {ST[k].label}</button>;
                })}
              </div>
            </div>
          </li>))}</ul>
      )}
      {data.recent_days.length > 0 && <p className="text-xs text-muted">Register taken on: {data.recent_days.map((d) => <button key={d} onClick={() => setDate(d)} className="mr-2 text-wine hover:underline">{new Date(d + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</button>)}</p>}
    </div>
  );
}

type Sum = { days: number; late_after: string; students: { id: number; name: string; avatar_url?: string | null; phone?: string | null; present: number; late: number; absent: number; excused: number; unmarked: number; attendance_rate: number | null; punctuality: number | null }[] };

function RegisterSummary({ group }: { group: number }) {
  const { data, loading } = useApi<Sum>(`/pastor/register/summary?group_id=${group}`);
  async function exportCsv() {
    const r = await fetch(`${API_URL}/pastor/register/export?group_id=${group}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = "attendance.csv"; a.click(); URL.revokeObjectURL(url);
  }
  if (loading || !data) return <Spinner />;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><p className="text-sm text-muted">{data.days} meeting day{data.days === 1 ? "" : "s"} recorded. Lowest attendance first, for follow-up.</p>
        <button onClick={exportCsv} className="btn-ghost">Download CSV</button></div>
      <div className="card overflow-x-auto p-0"><table className="table">
        <thead><tr><th>Student</th><th>{ST.present.icon} On time</th><th>{ST.late.icon} Late</th><th>{ST.absent.icon} Absent</th><th>Excused</th><th>Attendance</th><th>Punctuality</th></tr></thead>
        <tbody>{data.students.map((s) => (
          <tr key={s.id}>
            <td><div className="flex items-center gap-2"><Avatar name={s.name} url={s.avatar_url} size={30} /><span className="font-semibold">{s.name}</span>{s.phone && <a href={`tel:${s.phone}`} className="text-xs text-wine">Call</a>}</div></td>
            <td>{s.present}</td><td>{s.late}</td><td className={s.absent ? "font-semibold text-[#b42318]" : ""}>{s.absent}</td><td>{s.excused}</td>
            <td><div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-sand"><div className="h-full bg-[#0aac23]" style={{ width: `${s.attendance_rate ?? 0}%` }} /></div>{s.attendance_rate == null ? "—" : `${s.attendance_rate}%`}</div></td>
            <td>{s.punctuality == null ? "—" : `${s.punctuality}%`}</td>
          </tr>))}</tbody></table></div>
    </div>
  );
}

type Col = { items: Record<string, string>; students: { id: number; name: string; avatar_url?: string | null; matric_no?: string | null; collected: Record<string, string> }[]; totals: Record<string, number> };

export function Collectibles() {
  const { group, picker, none } = useGroupPicker();
  const { data, setData, loading } = useApi<Col>(group ? `/pastor/collectibles?group_id=${group}` : null);
  const [err, setErr] = useState<string | null>(null);
  if (none) return <Empty>You do not oversee a group yet.</Empty>;

  async function toggle(id: number, item: string, collected: boolean) {
    setErr(null);
    const apply = (on: boolean) => setData((d) => d && ({ ...d, totals: { ...d.totals, [item]: d.totals[item] + (on ? 1 : -1) },
      students: d.students.map((s) => s.id === id ? { ...s, collected: on ? { ...s.collected, [item]: new Date().toISOString() } : Object.fromEntries(Object.entries(s.collected).filter(([k]) => k !== item)) } : s) }));
    apply(collected);
    try { await api("/pastor/collectibles", { method: "POST", json: { group_id: group, user_id: id, item, collected } }); }
    catch (x) { apply(!collected); setErr((x as Error).message); }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Collectibles</h1><p className="text-muted">Tick what each student has collected: ID card, file and jotter.</p></div>{picker}</div>
      {err && <Alert>{err}</Alert>}
      {loading || !data ? <Spinner /> : (<>
        <div className="grid gap-3 sm:grid-cols-3">{Object.entries(data.items).map(([k, l]) => (
          <div key={k} className="card"><p className="text-xs font-semibold uppercase tracking-widest text-muted">{l}</p>
            <p className="font-display text-3xl font-bold text-wine">{data.totals[k]}<span className="text-lg text-muted">/{data.students.length}</span></p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full bg-[#5b2fd0]" style={{ width: `${data.students.length ? (data.totals[k] / data.students.length) * 100 : 0}%` }} /></div></div>))}</div>
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Student</th>{Object.values(data.items).map((l) => <th key={l} className="text-center">{l}</th>)}</tr></thead>
          <tbody>{data.students.map((s) => (
            <tr key={s.id}><td><div className="flex items-center gap-2"><Avatar name={s.name} url={s.avatar_url} size={30} /><span><span className="font-semibold">{s.name}</span><span className="block text-xs text-muted">{s.matric_no}</span></span></div></td>
              {Object.entries(data.items).map(([k, l]) => (
                <td key={k} className="text-center"><label className="inline-flex cursor-pointer flex-col items-center">
                  <input type="checkbox" checked={!!s.collected[k]} onChange={(e) => toggle(s.id, k, e.target.checked)} className="h-5 w-5 accent-wine" aria-label={`${s.name} collected ${l}`} />
                  {s.collected[k] && <span className="mt-0.5 text-[10px] text-muted">{new Date(s.collected[k]).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>}</label></td>))}
            </tr>))}</tbody></table></div>
      </>)}
    </div>
  );
}

type Cov = { poll: { id: number; about_date: string; options: { yes: string; no: string } } | null; polls: { id: number; about_date: string }[];
  students: { id: number; name: string; group?: string | null; phone?: string | null; avatar_url?: string | null; observed: boolean | null }[] };

export function CovenantResponses({ showGroup = false }: { showGroup?: boolean }) {
  const [poll, setPoll] = useState<number | null>(null);
  const { data, loading } = useApi<Cov>(`/pastor/covenant-poll${poll ? `?poll_id=${poll}` : ""}`);
  if (loading || !data) return <Spinner />;
  if (!data.poll) return <Empty>No Covenant time poll yet. It opens every day at the time set in Settings.</Empty>;
  const yes = data.students.filter((s) => s.observed === true), no = data.students.filter((s) => s.observed === false), none = data.students.filter((s) => s.observed === null);
  const col = (title: string, list: typeof yes, color: string, icon: string) => (
    <div className="card"><p className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{icon} {title} · {list.length}</p>
      <ul className="mt-3 space-y-2">{list.map((s) => <li key={s.id} className="flex items-center gap-2 text-sm"><Avatar name={s.name} url={s.avatar_url} size={28} /><span className="flex-1 truncate">{s.name}{showGroup && s.group ? <span className="text-xs text-muted"> · {s.group}</span> : null}</span>
        {s.phone && icon !== "✓" && <a href={`https://wa.me/${s.phone.replace(/\D/g, "")}`} className="text-xs text-wine">WhatsApp</a>}</li>)}</ul></div>);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Covenant time poll</h1><p className="text-muted">Who observed their Covenant time. Students answer on their dashboard each day.</p></div>
        <select value={data.poll.id} onChange={(e) => setPoll(Number(e.target.value))} className="input w-60" aria-label="Day">
          {data.polls.map((p) => <option key={p.id} value={p.id}>{new Date(p.about_date.slice(0, 10) + "T00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</option>)}</select>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {col("Observed", yes, ST.present.color, "✓")}{col("Did not observe", no, ST.absent.color, "✕")}{col("No answer yet", none, "#c2c2c2", "–")}
      </div>
    </div>
  );
}
