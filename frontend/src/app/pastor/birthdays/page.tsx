"use client";
import { useState } from "react";
import { BirthdayList, type Bday } from "@/components/Birthdays";
import { Spinner } from "@/components/ui";
import { useApi } from "@/lib/hooks";

export default function Page() {
  const [days, setDays] = useState(30);
  const { data, loading } = useApi<Bday[]>(`/send/birthdays?days=${days}`);
  const week = data?.filter((b) => b.days_away <= 6) ?? [];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Birthdays</h1><p className="text-muted">Upcoming birthdays of the students in your group. Birthdays are celebrated every Saturday.</p></div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input w-48" aria-label="Range">
          <option value={7}>Next 7 days</option><option value={30}>Next 30 days</option><option value={90}>Next 3 months</option></select>
      </div>
      {loading ? <Spinner /> : (
        <div className="grid gap-5 md:grid-cols-3">
          <div className="card bg-gradient-to-br from-wine to-wine-dark text-cream md:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">This Saturday we celebrate</p>
            <p className="mt-2 font-display text-5xl font-bold">{week.length}</p>
            <ul className="mt-3 space-y-1 text-sm">{week.map((b) => <li key={b.id}>🎂 {b.name} · {b.day}</li>)}</ul>
          </div>
          <div className="card md:col-span-2"><BirthdayList items={data ?? []} showGroup /></div>
        </div>
      )}
    </div>
  );
}
