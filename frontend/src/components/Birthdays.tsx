"use client";
import { Avatar } from "./Avatar";
import { Spinner } from "./ui";
import { useApi } from "@/lib/hooks";

export type Bday = { id: number; name: string; avatar_url?: string | null; occupation?: string | null; day: string; weekday: string; days_away: number; is_today: boolean; group?: string | null };

export function when(b: Bday) { return b.is_today ? "Today! 🎉" : b.days_away === 1 ? "Tomorrow" : b.days_away < 7 ? b.weekday : b.day; }

export function BirthdayList({ items, showGroup = false, empty = "No birthdays in the next 30 days." }: { items: Bday[]; showGroup?: boolean; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">{items.map((b) => (
      <li key={b.id} className={`flex items-center gap-3 ${b.is_today ? "rounded-xl bg-gold-light/60 p-2" : ""}`}>
        <Avatar name={b.name} url={b.avatar_url} size={38} />
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{b.name}</p><p className="truncate text-xs text-muted">{showGroup && b.group ? `${b.group} · ` : ""}{b.day}</p></div>
        <span className={`shrink-0 text-xs font-semibold ${b.is_today ? "text-flame" : "text-wine"}`}>{when(b)}</span>
      </li>))}</ul>
  );
}

/** Dashboard card: birthdays in my group. */
export function GroupBirthdays() {
  const { data, loading } = useApi<Bday[]>("/me/birthdays");
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">🎂 Upcoming birthdays · my group</p>
      <p className="mb-3 text-xs text-muted">Birthdays are celebrated every Saturday.</p>
      {loading ? <Spinner /> : <BirthdayList items={(data ?? []).slice(0, 6)} />}
    </div>
  );
}
