"use client";
import Link from "next/link";
import { Empty, Spinner } from "@/components/ui";
import { fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type D = { id: number; date: string; title: string; scripture: string; completed: boolean };

export default function Devotionals() {
  const { data, loading } = useApi<D[]>("/student/devotionals");
  if (loading) return <Spinner />;
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Daily devotional</h1><p className="text-muted">Connect with God and follow the process during your daily covenant time.</p></div>
      {!data?.length ? <Empty>No devotionals yet.</Empty> : (
        <div className="space-y-2">{data.map((d) => (
          <Link key={d.id} href={`/dashboard/devotional/${d.id}`} className="card flex items-center justify-between py-4 hover:ring-wine/30">
            <div><p className="text-xs text-muted">{fmtDate(d.date)}</p><p className="font-semibold">{d.title}</p><p className="text-sm text-muted">{d.scripture}</p></div>
            {d.completed ? <span className="badge bg-emerald-100 text-emerald-800">Completed</span> : <span className="text-wine">Read →</span>}
          </Link>))}
        </div>
      )}
    </div>
  );
}
