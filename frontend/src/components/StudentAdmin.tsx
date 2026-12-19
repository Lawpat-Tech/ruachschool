"use client";
import Link from "next/link";
import { useState } from "react";
import { Alert, Empty, Modal, Spinner } from "@/components/ui";
import { WhatsAppButton } from "@/components/WhatsApp";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

/* ------------------------------------------------------------------ Add a student by hand */

export function AddStudentButton({ endpoint, groups, onAdded, label = "+ Add student" }: {
  endpoint: string; groups?: { id: number; name: string }[]; onAdded?: () => void; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; matric_no: string; group?: { name: string } | null } | null>(null);
  const [managed, setManaged] = useState(true);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const json: Record<string, unknown> = { ...f, managed_by_pastor: managed };
    Object.keys(json).forEach((k) => json[k] === "" && delete json[k]);
    if (json.group_id) json.group_id = Number(json.group_id);
    try { setDone(await api(endpoint, { method: "POST", json })); onAdded?.(); } catch (x) { setErr((x as Error).message); }
  }
  return <>
    <button className="btn-primary" onClick={() => { setOpen(true); setDone(null); setErr(null); }}>{label}</button>
    {open && (
      <Modal title="Add a student" onClose={() => setOpen(false)}>
        {done ? <div className="space-y-4">
          <Alert kind="success"><strong>{done.name}</strong> is now a student{done.group ? ` in ${done.group.name}` : ""}. Matric number: <strong>{done.matric_no}</strong>.</Alert>
          {managed && <p className="text-sm text-muted">You manage this student&apos;s portal: open their profile to record paper insights, Covenant time and quiz scores.</p>}
          <div className="flex gap-3"><button className="btn-primary" onClick={() => setDone(null)}>Add another</button><button className="btn-ghost" onClick={() => setOpen(false)}>Close</button></div>
        </div> : (
          <form onSubmit={submit} className="space-y-3">
            <label className="flex items-start gap-3 rounded-xl bg-sand/70 p-3 text-sm">
              <input type="checkbox" checked={managed} onChange={(e) => setManaged(e.target.checked)} className="mt-1 accent-wine" />
              <span><strong>No smartphone: their group pastor manages this student&apos;s portal.</strong><br />
                <span className="text-muted">Their daily insight is submitted on paper and recorded by you. Email is then optional.</span></span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="as-name">Full name</label><input id="as-name" name="name" required className="input" /></div>
              <div><label className="label" htmlFor="as-phone">Phone</label><input id="as-phone" name="phone" required className="input" inputMode="tel" placeholder="0803 000 0000" /></div>
              <div><label className="label" htmlFor="as-email">Email{managed ? " (optional)" : ""}</label><input id="as-email" name="email" type="email" required={!managed} className="input" /></div>
              <div><label className="label" htmlFor="as-gender">Gender</label><select id="as-gender" name="gender" className="input"><option value="">—</option><option value="female">Female</option><option value="male">Male</option></select></div>
              <div><label className="label" htmlFor="as-dob">Date of birth</label><input id="as-dob" name="date_of_birth" type="date" className="input" /></div>
              <div><label className="label" htmlFor="as-city">Town / city</label><input id="as-city" name="city" className="input" /></div>
              <div><label className="label" htmlFor="as-church">Church</label><input id="as-church" name="church" className="input" /></div>
              {groups && groups.length > 0 && <div><label className="label" htmlFor="as-group">Group</label>
                <select id="as-group" name="group_id" className="input">{groups.length > 1 && <option value="">Place automatically</option>}{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>}
              <div><label className="label" htmlFor="as-mode">Attends</label><select id="as-mode" name="attendance_mode" className="input"><option value="onsite">Onsite</option><option value="online">Online</option></select></div>
              {!managed && <div className="sm:col-span-2"><label className="label" htmlFor="as-pass">Password (optional)</label><input id="as-pass" name="password" type="text" minLength={8} className="input" placeholder="Leave empty: they sign in with a code sent to their email" /></div>}
            </div>
            {err && <Alert>{err}</Alert>}
            <button className="btn-primary">Add student</button>
          </form>
        )}
      </Modal>
    )}
  </>;
}

/* ------------------------------------------------------------------ Absence alerts */

type Absentee = { id: number; name: string; matric_no?: string; phone?: string | null; group?: string | null; missed_in_a_row: number; last_attended?: string | null };

export function AbsenceAlerts({ link }: { link: (id: number) => string }) {
  const { data } = useApi<{ weeks: number; students: Absentee[] }>("/pastor/alerts");
  if (!data?.students.length) return null;
  return (
    <div className="card border-l-4 border-[#dc3c3d]">
      <h2 className="text-xl font-semibold">⚠ {data.students.length} student{data.students.length === 1 ? " has" : "s have"} missed {data.weeks} or more meetings in a row</h2>
      <p className="text-sm text-muted">Reach out to them. If someone has stopped coming, you can withdraw them from their profile.</p>
      <ul className="mt-3 divide-y divide-black/5">
        {data.students.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
            <Link href={link(s.id)} className="font-semibold text-wine hover:underline">{s.name}</Link>
            <span className="text-sm text-muted">{s.group} · missed {s.missed_in_a_row} in a row · last came {s.last_attended ? fmtDate(s.last_attended) : "never"}</span>
            <span className="ml-auto flex gap-2">
              {s.phone && <a href={`tel:${s.phone}`} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wine">Call</a>}
              <WhatsAppButton phone={s.phone} text={`Hello ${s.name.split(" ")[0]}, we have missed you at Ruach School these past Saturdays. How are you? `} />
            </span>
          </li>))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ Camp attendance */

type CampSheetData = { camps: { id: number; name: string }[]; groups: { id: number; name: string }[]; camp_id: number; group_id: number | null;
  students: { id: number; name: string; matric_no?: string; managed_by_pastor: boolean; attended: boolean | null }[] };

export function CampSheet() {
  const [camp, setCamp] = useState(""); const [group, setGroup] = useState("");
  const { data, loading, setData } = useApi<CampSheetData>(`/pastor/camps?camp_id=${camp}&group_id=${group}`);
  const [err, setErr] = useState<string | null>(null);
  async function mark(userId: number, attended: boolean | null) {
    if (!data) return;
    setErr(null);
    setData({ ...data, students: data.students.map((s) => (s.id === userId ? { ...s, attended } : s)) });
    try { await api(`/pastor/camps/${data.camp_id}/attendance`, { method: "POST", json: { user_id: userId, attended } }); } catch (x) { setErr((x as Error).message); }
  }
  if (loading || !data) return <Spinner />;
  const went = data.students.filter((s) => s.attended === true).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="cs-camp">Camp</label><select id="cs-camp" className="input" value={data.camp_id} onChange={(e) => setCamp(e.target.value)}>{data.camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="cs-group">Group</label><select id="cs-group" className="input" value={data.group_id ?? ""} onChange={(e) => setGroup(e.target.value)}>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
        <p className="pb-2 text-sm text-muted"><strong className="text-ink">{went}</strong> of {data.students.length} attended</p>
      </div>
      {err && <Alert>{err}</Alert>}
      {!data.students.length ? <Empty>No students in this group.</Empty> : (
        <div className="card divide-y divide-black/5 p-0">
          {data.students.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1"><p className="font-semibold">{s.name}</p><p className="text-xs text-muted">{s.matric_no}</p></div>
              <div role="radiogroup" aria-label={`${s.name} at the camp`} className="flex gap-2">
                {([[true, "✓ Attended", "bg-[#0aac23] text-white"], [false, "✗ Did not", "bg-[#dc3c3d] text-white"]] as const).map(([v, label, on]) => (
                  <button key={label} role="radio" aria-checked={s.attended === v} onClick={() => mark(s.id, s.attended === v ? null : v)}
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${s.attended === v ? on : "bg-sand text-ink hover:bg-purple-light"}`}>{label}</button>))}
              </div>
            </div>))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Managed portal: Covenant time and quiz scores */

export function CovenantDays({ studentId }: { studentId: string }) {
  const { data, setData } = useApi<{ about: string; observed: boolean | null; by_pastor: boolean }[]>(`/pastor/students/${studentId}/covenant`);
  const [err, setErr] = useState<string | null>(null);
  async function set(about: string, observed: boolean | null) {
    if (!data) return;
    setData(data.map((d) => (d.about === about ? { ...d, observed, by_pastor: true } : d)));
    try { await api(`/pastor/students/${studentId}/covenant`, { method: "POST", json: { date: about, observed } }); } catch (x) { setErr((x as Error).message); }
  }
  if (!data) return null;
  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">Covenant time</h2>
      <p className="text-sm text-muted">Record from their paper or a call. Tap again to clear.</p>
      {err && <div className="mt-2"><Alert>{err}</Alert></div>}
      {!data.length ? <p className="mt-3 text-sm text-muted">No daily polls yet.</p> : (
        <ul className="mt-3 max-h-80 divide-y divide-black/5 overflow-y-auto">
          {data.map((d) => (
            <li key={d.about} className="flex items-center gap-3 py-2 text-sm">
              <span className="flex-1">{new Date(`${d.about}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
              {([[true, "✓ Observed"], [false, "✗ Did not"]] as const).map(([v, label]) => (
                <button key={label} onClick={() => set(d.about, d.observed === v ? null : v)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${d.observed === v ? (v ? "bg-[#0aac23] text-white" : "bg-[#dc3c3d] text-white") : "bg-sand"}`}>{label}</button>))}
            </li>))}
        </ul>
      )}
    </div>
  );
}

export function QuizScores({ studentId }: { studentId: string }) {
  const { data, reload } = useApi<{ id: number; title: string; audience: string; questions: number; score: number | null; total: number | null; by_pastor: boolean }[]>(`/pastor/students/${studentId}/quizzes`);
  const [err, setErr] = useState<string | null>(null);
  if (!data) return null;
  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">Quiz scores</h2>
      <p className="text-sm text-muted">Enter the score of a quiz they did on paper.</p>
      {err && <div className="mt-2"><Alert>{err}</Alert></div>}
      {!data.length ? <p className="mt-3 text-sm text-muted">No quizzes yet.</p> : (
        <ul className="mt-3 divide-y divide-black/5">
          {data.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1 font-medium">{q.title}{q.score !== null && <span className="ml-2 text-muted">{q.score}/{q.total}{q.by_pastor ? " (paper)" : ""}</span>}</span>
              {q.audience === "students" && (
                <form className="flex items-center gap-1" onSubmit={async (e) => {
                  e.preventDefault(); setErr(null); const f = new FormData(e.currentTarget);
                  try { await api(`/pastor/students/${studentId}/quiz-score`, { method: "POST", json: { quiz_id: q.id, score: Number(f.get("score")), total: Number(f.get("total")) } }); reload(); }
                  catch (x) { setErr((x as Error).message); }
                }}>
                  <label className="sr-only" htmlFor={`qs-${q.id}`}>Score</label>
                  <input id={`qs-${q.id}`} name="score" type="number" min={0} defaultValue={q.score ?? ""} className="input w-16 py-1" required />
                  <span>/</span>
                  <label className="sr-only" htmlFor={`qt-${q.id}`}>Out of</label>
                  <input id={`qt-${q.id}`} name="total" type="number" min={1} defaultValue={q.total ?? (q.questions || "")} className="input w-16 py-1" required />
                  <button className="btn-ghost py-1">Save</button>
                </form>)}
            </li>))}
        </ul>
      )}
    </div>
  );
}
