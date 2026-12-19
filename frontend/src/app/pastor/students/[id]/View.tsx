"use client";
import { useRouteId } from "@/lib/route";
import Link from "next/link";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type S = { id: number; name: string; email: string; phone?: string; country?: string; city?: string; matric_no?: string; level: number; camp_id?: number; attendance_mode: string;
  attendance: { id: number; joined_at: string; class_session: { title: string; held_on: string } }[];
  devotionals: { id: number; journal?: string; completed_at: string; devotional: { title: string; date: string } }[] };
type Camp = { id: number; name: string };

function Student({ id }: { id: string }) {
  const { can } = useAuth();
  const { data, loading, reload } = useApi<S>(`/pastor/students/${id}`);
  const { data: info } = useApi<{ camps: Camp[] }>("/info");
  const [msg, setMsg] = useState<string | null>(null);

  if (loading || !data) return <Spinner />;
  return (
    <div className="space-y-6">
      <Link href="/pastor" className="text-sm text-wine">← My students</Link>
      <div className="card">
        <h1 className="text-4xl font-bold uppercase text-wine">{data.name}</h1>
        <p className="text-muted">{data.matric_no} · {data.email} · {data.phone} · {data.city ? `${data.city}, ` : ""}{data.country} · {data.attendance_mode}</p>
        {can("students.promote") && (
          <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
            await api(`/pastor/students/${id}/level`, { method: "PATCH", json: { level: Number(f.level), camp_id: f.camp_id ? Number(f.camp_id) : null } }); setMsg("Student progress updated."); reload(); }}>
            <div><label className="label" htmlFor="level">Level</label><input id="level" name="level" type="number" min={0} max={20} defaultValue={data.level} className="input w-24" /></div>
            <div><label className="label" htmlFor="camp_id">Camp</label><select id="camp_id" name="camp_id" defaultValue={data.camp_id ?? ""} className="input">
              <option value="">—</option>{info?.camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button className="btn-primary">Update progress</button>
          </form>
        )}
        {msg && <div className="mt-3"><Alert kind="success">{msg}</Alert></div>}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card"><h2 className="text-2xl font-semibold">Attendance ({data.attendance.length})</h2>
          <ul className="mt-3 space-y-2 text-sm">{data.attendance.map((a) => <li key={a.id}>{fmtDate(a.class_session.held_on)} — {a.class_session.title}</li>)}</ul></div>
        <div className="card"><h2 className="text-2xl font-semibold">Devotional journal</h2>
          <ul className="mt-3 space-y-3 text-sm">{data.devotionals.map((d) => <li key={d.id}><p className="font-semibold">{d.devotional.title} <span className="font-normal text-muted">· {fmtDate(d.devotional.date)}</span></p>{d.journal && <p className="text-muted">{d.journal}</p>}</li>)}</ul></div>
      </div>
    </div>
  );
}

export default function View() {
  const id = useRouteId();
  return id ? <Student key={id} id={id} /> : null;
}
