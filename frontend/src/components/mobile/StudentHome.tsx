"use client";
import Link from "next/link";
import { Spinner } from "../ui";
import { useApi } from "@/lib/hooks";
import { Icon } from "./Icons";

type Overview = {
  next_class: { id: number; title: string; held_on: string; minister?: string | null } | null;
  today_devotional: { id: number; title: string; scripture: string } | null; devotional_done_today: boolean;
};
type Reasons = { missing: { requested_at?: string | null }[] };
type Eng = { score: number | null; qualifies: boolean; threshold: number };
type Ins = { done_today: boolean; total: number };
type Camps = { next_id: number | null; camps: { id: number; name: string; starts_on: string | null; response: { coming: boolean } | null }[] };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (s: string) => new Date(s.slice(0, 10) + "T00:00");

/** The student home on phones, laid out like the Ruach School app. */
export function StudentHome() {
  const ov = useApi<Overview>("/student/overview");
  const reasons = useApi<Reasons>("/me/reasons");
  const eng = useApi<Eng>("/me/engagement");
  const ins = useApi<Ins>("/me/insights");
  const camps = useApi<Camps>("/me/camps");
  if (!ov.data) return <Spinner />;

  const dev = ov.data.today_devotional;
  const next = ov.data.next_class;
  const missing = reasons.data?.missing ?? [];
  const asked = missing.filter((m) => m.requested_at).length;
  const camp = camps.data?.camps.find((c) => c.id === camps.data?.next_id);

  return (
    <div className="space-y-3.5">
      <section className="rounded-2xl bg-gradient-to-br from-wine to-wine-dark p-5 text-white shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold">Today&apos;s Covenant time</p>
        {dev ? <>
          <h2 className="mt-1.5 font-display text-3xl font-bold uppercase leading-tight">{dev.title}</h2>
          <p className="text-sm italic text-white/85">{dev.scripture}</p>
          <Link href="/dashboard/covenant" className="mt-4 flex h-12 items-center justify-center rounded-xl bg-gold font-semibold text-wine-dark">
            {ov.data.devotional_done_today ? "Read again" : "Open today's devotional"}</Link>
        </> : <p className="mt-2 text-white/90">Today&apos;s devotional hasn&apos;t been posted yet.</p>}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile href="/dashboard/covenant" label="Daily insight"
          value={ins.data?.done_today ? "Done ✓" : String(ins.data?.total ?? "–")}
          sub={ins.data?.done_today ? "Submitted today" : "Write today's insight"} subClass={ins.data?.done_today ? "text-emerald-700" : "text-[#a3780a]"} />
        <Tile href="/dashboard/engagement" label="Engagement"
          value={eng.data ? `${eng.data.score ?? 0}%` : "–"}
          sub={eng.data ? (eng.data.qualifies ? "On track ✓" : `Below ${eng.data.threshold}%`) : ""} subClass={eng.data?.qualifies ? "text-emerald-700" : "text-[#c2410c]"} />
      </div>

      {missing.length > 0 && (
        <Link href="/dashboard/attendance" className="block rounded-2xl border border-[#f2c46b] bg-[#fffaf0] p-4">
          <div className="flex items-center justify-between"><Label>Reasons needed</Label><span className="rounded-full bg-[#c2410c] px-2.5 py-0.5 text-xs font-bold text-white">{missing.length}</span></div>
          <p className="mt-1.5 font-bold">Please explain {missing.length === 1 ? "this one" : `these ${missing.length}`}</p>
          <p className="mt-0.5 text-sm text-muted">{asked > 0 ? `Your pastor asked for ${asked === 1 ? "one of these" : `${asked} of these`}.` : "Every lateness and missed camp session needs your reason."}</p>
        </Link>
      )}

      {next && (
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
          <Label>Next class</Label>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex h-14 w-13 shrink-0 flex-col items-center justify-center rounded-xl bg-purple-light px-2">
              <span className="text-[11px] font-bold uppercase text-wine">{MONTHS[day(next.held_on).getMonth()]}</span>
              <span className="font-display text-2xl font-bold leading-none">{day(next.held_on).getDate()}</span>
            </div>
            <div className="min-w-0">
              <p className="font-bold">{next.title}</p>
              <p className="text-sm text-muted">{day(next.held_on).toLocaleDateString(undefined, { weekday: "long" })} · 06:30 AM</p>
              {next.minister && <p className="text-sm text-muted">{next.minister}</p>}
            </div>
          </div>
        </section>
      )}

      {camp && (
        <Link href="/dashboard/camps" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-light text-wine"><Icon name="camp" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{camp.name}</span>
            <span className="block text-sm text-muted">{!camp.response ? "Tell your pastor if you are coming" : camp.response.coming ? "You're coming" : "You can't come"}</span>
          </span>
          <Icon name="chevron" className="text-muted" size={20} />
        </Link>
      )}
    </div>
  );
}

export function Label({ children, className = "text-[#8a6d0a]" }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-[11px] font-bold uppercase tracking-[0.14em] ${className}`}>{children}</p>;
}

function Tile({ href, label, value, sub, subClass }: { href: string; label: string; value: string; sub: string; subClass: string }) {
  return (
    <Link href={href} className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
      <Label>{label}</Label>
      <p className="mt-1 font-display text-3xl font-bold text-wine">{value}</p>
      <p className={`truncate text-sm font-semibold ${subClass}`}>{sub}</p>
    </Link>
  );
}
