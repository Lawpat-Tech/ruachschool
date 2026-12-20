"use client";
import { useRouteId } from "@/lib/route";
import Link from "next/link";
import { useState } from "react";
import { EngagementBreakdown, Qualifies, type Engagement } from "@/components/Engagement";
import { PastorInsights } from "@/components/Insight";
import { AskButton } from "@/components/Camp";
import { CovenantDays, QuizScores } from "@/components/StudentAdmin";
import { WhatsAppButton } from "@/components/WhatsApp";
import { Alert, Modal, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type Mark = { id: number; date: string; status: "present" | "late" | "absent" | "excused"; arrived_at?: string | null; reason?: string | null; reason_requested_at?: string | null };
type S = {
  id: number; name: string; email?: string | null; phone?: string | null; country?: string; city?: string; matric_no?: string; level: number; camp_id?: number;
  attendance_mode: string; status: string; managed_by_pastor: boolean; withdrawn_at?: string | null; withdrawn_reason?: string | null;
  group?: { id: number; name: string } | null; withdrawn_from_group?: { id: number; name: string } | null;
  attendance_stats: { attended: number; days: number; late: number; absent: number; attendance_rate: number | null };
  marks: Mark[];
  accountability: { id: number; name?: string | null; number: number; leader_id: number | null; members: { id: number; name: string; phone?: string | null }[] } | null;
};
type Camp = { id: number; name: string };

const MARK: Record<Mark["status"], [string, string]> = {
  present: ["✓", "bg-[#0aac23] text-white"], late: ["◷", "bg-[#fbb315] text-ink"], absent: ["✗", "bg-[#dc3c3d] text-white"], excused: ["–", "bg-[#c2c2c2] text-ink"],
};

function Student({ id }: { id: string }) {
  const { user, can } = useAuth();
  const { data, loading, reload } = useApi<S>(`/pastor/students/${id}`);
  const eng = useApi<Engagement>(`/pastor/students/${id}/engagement`);
  const { data: info } = useApi<{ camps: Camp[] }>("/info");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  if (loading || !data) return <Spinner />;
  const first = data.name.split(" ")[0];
  const act = async (fn: () => Promise<unknown>, done: string) => { setErr(null); setMsg(null); try { await fn(); setMsg(done); reload(); eng.reload(); } catch (x) { setErr((x as Error).message); } };

  return (
    <div className="space-y-6">
      <Link href="/pastor" className="text-sm text-wine">← My students</Link>

      {data.withdrawn_at && (
        <Alert kind="info">Withdrawn on {fmtDate(data.withdrawn_at)}{data.withdrawn_from_group ? ` from ${data.withdrawn_from_group.name}` : ""}: {data.withdrawn_reason}.{" "}
          <button className="font-semibold text-wine underline" onClick={() => act(() => api(`/pastor/students/${id}/restore`, { method: "POST" }), `${first} has been restored to their group.`)}>Restore</button></Alert>
      )}

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 data-keep className="text-4xl font-bold uppercase text-wine max-md:text-3xl">{data.name}</h1>
            <p className="text-muted">{data.matric_no}{data.group ? ` · ${data.group.name}` : ""} · {data.attendance_mode}{data.city ? ` · ${data.city}` : ""}</p>
            <p className="mt-1 text-sm">{data.phone ?? "No phone"}{data.email ? ` · ${data.email}` : " · no email"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.phone && <a href={`tel:${data.phone}`} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wine">Call</a>}
              <WhatsAppButton phone={data.phone} text={`Hello ${first}, this is ${user?.name ?? "your group pastor"} from Ruach School. `} />
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <label className="flex items-center gap-2 rounded-xl bg-sand/70 px-3 py-2 text-sm">
              <input type="checkbox" checked={data.managed_by_pastor} className="accent-wine"
                onChange={(e) => act(() => api(`/pastor/students/${id}/managed`, { method: "PATCH", json: { managed_by_pastor: e.target.checked } }), e.target.checked ? "You now manage this student's portal." : "The student manages their own portal.")} />
              No smartphone: I manage this portal
            </label>
            {!data.withdrawn_at && <button className="text-sm text-red-700 hover:underline" onClick={() => setWithdrawing(true)}>Withdraw student…</button>}
          </div>
        </div>
        {can("students.promote") && (
          <form className="mt-5 flex flex-wrap items-end gap-3 border-t border-black/5 pt-4" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
            await act(() => api(`/pastor/students/${id}/level`, { method: "PATCH", json: { level: Number(f.level), camp_id: f.camp_id ? Number(f.camp_id) : null } }), "Student progress updated."); }}>
            <div><label className="label" htmlFor="level">Level</label><input id="level" name="level" type="number" min={0} max={20} defaultValue={data.level} className="input w-24" /></div>
            <div><label className="label" htmlFor="camp_id">Camp</label><select id="camp_id" name="camp_id" defaultValue={data.camp_id ?? ""} className="input">
              <option value="">—</option>{info?.camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button className="btn-ghost">Update progress</button>
          </form>
        )}
        {msg && <div className="mt-3"><Alert kind="success">{msg}</Alert></div>}
        {err && <div className="mt-3"><Alert>{err}</Alert></div>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {eng.data && (
          <div className="card">
            <div className="flex items-end justify-between gap-3">
              <div><h2 className="text-2xl font-semibold">Engagement</h2>
                {eng.data.rank_in_group && <p className="text-sm text-muted">#{eng.data.rank_in_group} of {eng.data.group_size} in the group</p>}</div>
              <p className="font-display text-4xl font-bold text-wine">{eng.data.score ?? "—"}%</p>
            </div>
            <div className="mt-2"><Qualifies ok={eng.data.qualifies} score={eng.data.score} threshold={eng.data.threshold} /></div>
            <div className="mt-4"><EngagementBreakdown e={eng.data} /></div>
          </div>
        )}
        <div className="card">
          <h2 className="text-2xl font-semibold">Attendance</h2>
          <p className="text-sm text-muted">{data.attendance_stats.attended} of {data.attendance_stats.days} meetings · {data.attendance_stats.late} late · {data.attendance_stats.absent} absent</p>
          {data.marks.length ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {data.marks.slice().reverse().map((m) => (
                <li key={m.date} title={`${fmtDate(m.date)}: ${m.status}${m.arrived_at ? ` at ${m.arrived_at.slice(0, 5)}` : ""}`}
                  className={`flex h-10 w-12 flex-col items-center justify-center rounded-lg text-xs font-semibold ${MARK[m.status][1]}`}>
                  <span>{MARK[m.status][0]}</span><span className="text-[10px] font-normal">{new Date(`${m.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                </li>))}
            </ul>) : <p className="mt-3 text-sm text-muted">No register marks yet.</p>}
          <p className="mt-3 text-xs text-muted">✓ present · ◷ late · ✗ absent · – excused (oldest first)</p>
          {data.marks.some((m) => m.status === "late") && (
            <ul className="mt-4 space-y-2 border-t border-black/5 pt-3 text-sm">
              {data.marks.filter((m) => m.status === "late").map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Late {new Date(`${m.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}:</span>
                  {m.reason ? <span className="text-ink/80">“{m.reason}”</span> : <><span className="text-muted">no reason yet</span><AskButton type="class" id={m.id} asked={m.reason_requested_at} /></>}
                </li>))}
            </ul>)}
        </div>
      </div>

      {data.accountability && (
        <div className="card">
          <h2 className="text-2xl font-semibold">{data.accountability.name ?? `Accountability group ${data.accountability.number}`}</h2>
          <ul className="mt-3 divide-y divide-black/5">
            {data.accountability.members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="min-w-0 flex-1 font-medium">{m.name}{m.id === data.accountability!.leader_id && <span className="ml-2 rounded-full bg-gold/30 px-2 py-0.5 text-xs font-semibold">★ Leader</span>}</span>
                {m.id !== data.accountability!.leader_id && (
                  <button className="text-sm font-semibold text-wine hover:underline"
                    onClick={() => act(() => api(`/pastor/accountability/${data.accountability!.id}/leader`, { method: "POST", json: { user_id: m.id } }), `${m.name} is now the accountability leader.`)}>
                    Make leader</button>)}
              </li>))}
          </ul>
        </div>
      )}

      {data.managed_by_pastor && <Alert kind="info">You manage {first}&apos;s portal. Record their paper insights, Covenant time and quiz scores below.</Alert>}
      <PastorInsights studentId={id} name={first} />
      <div className="grid gap-6 lg:grid-cols-2">
        <CovenantDays studentId={id} />
        <QuizScores studentId={id} />
      </div>

      {withdrawing && (
        <Modal title={`Withdraw ${data.name}`} onClose={() => setWithdrawing(false)}>
          <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason"));
            setWithdrawing(false); await act(() => api(`/pastor/students/${id}/withdraw`, { method: "POST", json: { reason } }), `${first} has been withdrawn.`); }}>
            <p className="text-sm text-muted">They leave the group and their accountability group, and are signed out. Their records are kept, and you can restore them later.</p>
            <label className="label" htmlFor="reason">Reason</label>
            <select id="reason" name="reason" className="input" required>
              <option value="Stopped coming">Stopped coming</option><option value="Not keeping up">Not keeping up</option>
              <option value="Asked to leave the programme">Asked to leave the programme</option><option value="Relocated">Relocated</option><option value="Other">Other</option>
            </select>
            <button className="btn-primary bg-red-700">Withdraw</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function View() {
  const id = useRouteId();
  return id ? <Student key={id} id={id} /> : null;
}
