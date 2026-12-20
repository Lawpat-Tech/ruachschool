"use client";
import Link from "next/link";
import { useState } from "react";
import { AbsenceAlerts, AddStudentButton } from "@/components/StudentAdmin";
import { ReferralCard } from "@/components/Referral";
import { Empty, Spinner, StatusBadge } from "@/components/ui";
import type { Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useMobile } from "@/lib/useMobile";
import { PastorHome } from "@/components/mobile/PastorHome";
import { useApi } from "@/lib/hooks";

type S = { id: number; name: string; email: string; phone?: string; country?: string; matric_no?: string; level: number; status: string; attendance_mode: string;
  camp?: { name: string }; cohort?: { name: string }; pastor?: { name: string }; group?: { name: string } | null; attendances_count: number; devotional_entries_count: number;
  insights_count: number; meetings_attended: number; managed_by_pastor: boolean; withdrawn_at?: string | null };

export default function Page() {
  return useMobile() ? <PastorHome /> : <MyStudents />;
}

function MyStudents() {
  const { can } = useAuth();
  const [q, setQ] = useState(""); const [all, setAll] = useState(false); const [page, setPage] = useState(1);
  const [group, setGroup] = useState("");
  const [view, setView] = useState<"" | "managed" | "withdrawn">("");
  const { data, loading, reload } = useApi<Paginated<S>>(`/pastor/students?page=${page}&group_id=${group}&q=${encodeURIComponent(q)}${all ? "&all=1" : ""}${view ? `&${view}=1` : ""}`);
  const { data: groups } = useApi<{ id: number; name: string; students_count: number; cohort?: { name: string } | null }[]>("/pastor/groups");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold uppercase text-wine">{all ? "All students" : "My students"}</h1><p className="text-muted">{data?.total ?? 0} students</p></div>
        <div className="flex flex-wrap items-center gap-3">
          <AddStudentButton endpoint="/pastor/students" groups={groups ?? []} onAdded={reload} />
          <select value={view} onChange={(e) => { setView(e.target.value as typeof view); setPage(1); }} className="input w-auto" aria-label="Which students">
            <option value="">Current students</option><option value="managed">Managed by me (no smartphone)</option><option value="withdrawn">Withdrawn</option></select>
          {can("students.view_all") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setPage(1); }} className="accent-wine" />Show all</label>}
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name, email, matric…" className="input w-64" aria-label="Search" />
        </div>
      </div>
      <AbsenceAlerts link={(id) => `/pastor/students/${id}`} />
      {!all && <ReferralCard href="/pastor/referrals" />}
      {!!groups?.length && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <button key={g.id} onClick={() => { setGroup(group === String(g.id) ? "" : String(g.id)); setPage(1); }}
              className={`card text-left transition ${group === String(g.id) ? "ring-2 ring-wine" : "hover:shadow-md"}`}>
              <p className="text-xs uppercase tracking-widest text-flame">{(g as { my_role?: string }).my_role ?? "Your group"}</p>
              <p className="font-display text-xl font-bold uppercase text-wine">{g.name}</p>
              <p className="text-sm text-muted">{g.students_count} student{g.students_count === 1 ? "" : "s"}{g.cohort ? ` · ${g.cohort.name}` : ""}</p>
            </button>))}
        </div>
      )}
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No students assigned to you yet.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Student</th><th>Group</th><th>Country</th><th>Mode</th><th>Camp / Level</th><th>Meetings</th><th>Insights</th><th>Status</th></tr></thead>
          <tbody>{data.data.map((s) => (
            <tr key={s.id}>
              <td><Link href={`/pastor/students/${s.id}`} className="font-semibold text-wine hover:underline">{s.name}</Link><p className="text-xs text-muted">{s.matric_no}{s.email ? ` · ${s.email}` : ""}{s.managed_by_pastor ? " · 📄 managed by pastor" : ""}</p></td>
              <td className="text-xs">{s.group?.name ?? "—"}</td><td>{s.country}</td><td>{s.attendance_mode}</td><td>{s.camp?.name ?? "—"} · L{s.level}</td>
              <td>{s.meetings_attended}</td><td>{s.insights_count}</td><td><StatusBadge status={s.status} /></td>
            </tr>))}</tbody></table></div>
      )}
      {data && data.last_page > 1 && <div className="flex gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
