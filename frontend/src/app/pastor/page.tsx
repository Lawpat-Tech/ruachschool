"use client";
import Link from "next/link";
import { useState } from "react";
import { Empty, Spinner, StatusBadge } from "@/components/ui";
import type { Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type S = { id: number; name: string; email: string; phone?: string; country?: string; matric_no?: string; level: number; status: string; attendance_mode: string;
  camp?: { name: string }; cohort?: { name: string }; pastor?: { name: string }; group?: { name: string } | null; attendances_count: number; devotional_entries_count: number };

export default function MyStudents() {
  const { can } = useAuth();
  const [q, setQ] = useState(""); const [all, setAll] = useState(false); const [page, setPage] = useState(1);
  const [group, setGroup] = useState("");
  const { data, loading } = useApi<Paginated<S>>(`/pastor/students?page=${page}&group_id=${group}&q=${encodeURIComponent(q)}${all ? "&all=1" : ""}`);
  const { data: groups } = useApi<{ id: number; name: string; students_count: number; cohort?: { name: string } | null }[]>("/pastor/groups");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold uppercase text-wine">{all ? "All students" : "My students"}</h1><p className="text-muted">{data?.total ?? 0} students</p></div>
        <div className="flex items-center gap-3">
          {can("students.view_all") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setPage(1); }} className="accent-wine" />Show all</label>}
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name, email, matric…" className="input w-64" aria-label="Search" />
        </div>
      </div>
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
          <thead><tr><th>Student</th><th>Group</th><th>Country</th><th>Mode</th><th>Camp / Level</th><th>Classes</th><th>Devotionals</th><th>Status</th></tr></thead>
          <tbody>{data.data.map((s) => (
            <tr key={s.id}>
              <td><Link href={`/pastor/students/${s.id}`} className="font-semibold text-wine hover:underline">{s.name}</Link><p className="text-xs text-muted">{s.matric_no} · {s.email}</p></td>
              <td className="text-xs">{s.group?.name ?? "—"}</td><td>{s.country}</td><td>{s.attendance_mode}</td><td>{s.camp?.name ?? "—"} · L{s.level}</td>
              <td>{s.attendances_count}</td><td>{s.devotional_entries_count}</td><td><StatusBadge status={s.status} /></td>
            </tr>))}</tbody></table></div>
      )}
      {data && data.last_page > 1 && <div className="flex gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
