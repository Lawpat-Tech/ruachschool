"use client";
import Link from "next/link";
import { Spinner } from "@/components/ui";
import { naira } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type S = { students: number; online: number; onsite: number; countries: number; unassigned: number; pending_transfers: number; paid_total: number; pending_testimonies: number; by_country: { country: string; total: number }[] };

export default function AdminHome() {
  const { data, loading } = useApi<S>("/admin/stats");
  if (loading || !data) return <Spinner />;
  const max = Math.max(1, ...data.by_country.map((c) => c.total));
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">Overview</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={data.students} sub={`${data.online} online · ${data.onsite} onsite`} />
        <Stat label="Countries" value={data.countries} />
        <Stat label="Fees received" value={naira(data.paid_total)} />
        <Stat label="Without a pastor" value={data.unassigned} href="/admin/users?role=student" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/admin/registrations?status=awaiting_confirmation" className="card hover:ring-wine/30"><p className="font-serif text-4xl text-wine">{data.pending_transfers}</p><p className="text-sm text-muted">Bank transfers awaiting confirmation →</p></Link>
        <Link href="/admin/testimonies?status=pending" className="card hover:ring-wine/30"><p className="font-serif text-4xl text-wine">{data.pending_testimonies}</p><p className="text-sm text-muted">Testimonies awaiting review →</p></Link>
      </div>
      <div className="card"><h2 className="text-2xl font-semibold">Students by country</h2>
        <div className="mt-4 space-y-2">{data.by_country.map((c) => (
          <div key={c.country} className="flex items-center gap-3 text-sm"><span className="w-32 truncate">{c.country}</span>
            <div className="h-3 flex-1 rounded-full bg-sand"><div className="h-3 rounded-full bg-wine" style={{ width: `${(c.total / max) * 100}%` }} /></div><span className="w-10 text-right">{c.total}</span></div>))}
        </div></div>
    </div>
  );
}

function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  const inner = <><p className="font-serif text-4xl font-bold uppercase text-wine">{value}</p><p className="text-sm text-muted">{label}</p>{sub && <p className="text-xs text-muted">{sub}</p>}</>;
  return href ? <Link href={href} className="card hover:ring-wine/30">{inner}</Link> : <div className="card">{inner}</div>;
}
