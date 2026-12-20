"use client";
import Link from "next/link";
import { MyAccountability, type AG } from "@/components/Accountability";
import { GroupBirthdays } from "@/components/Birthdays";
import { AttendanceCard, CovenantPollCard } from "@/components/StudentRecord";
import { LatestMessages } from "@/components/Messages";
import { EngagementCard } from "@/components/Engagement";
import { InsightCard } from "@/components/Insight";
import { CampCard, ReasonsCard } from "@/components/Camp";
import { ReferralCard } from "@/components/Referral";
import { GetInvolved, GroupCard, JuniorCard, Photos, ProfileHeader, Stat, type Junior, type Req } from "@/components/StudentProfile";
import { StudentHome } from "@/components/mobile/StudentHome";
import { Spinner } from "@/components/ui";
import { fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";
import { useMobile } from "@/lib/useMobile";

export default function Page() {
  return useMobile() ? <StudentHome /> : <Overview />;
}

type O = {
  next_class: { id: number; title: string; held_on: string; minister: string } | null;
  today_devotional: { id: number; title: string; scripture: string } | null; devotional_done_today: boolean;
  classes_attended: number; devotionals_completed: number; audio_unlocked: number; audio_total: number;
};

function Overview() {
  const { user, refresh, on } = useAuth();
  const { data, loading } = useApi<O>("/student/overview");
  const involvement = useApi<Record<string, Req>>("/me/involvement");
  const juniors = useApi<Junior[]>("/me/juniors");
  const acc = useApi<AG | null>("/me/accountability");
  if (loading || !data || !user) return <Spinner />;

  return (
    <div className="space-y-6">
      <ProfileHeader onChange={refresh} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon="📖" label="Classes attended" value={data.classes_attended} />
        <Stat icon="🕊️" label="Devotionals completed" value={data.devotionals_completed} />
        <Stat icon="🎧" label="Audio messages unlocked" value={`${data.audio_unlocked} / ${data.audio_total}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card">
              <p className="text-xs font-semibold uppercase tracking-widest text-flame">Next class</p>
              {data.next_class ? <>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase text-wine">{data.next_class.title}</h2>
                <p className="text-sm text-muted">{fmtDate(data.next_class.held_on)} · 6:30 AM – 12:00 PM{data.next_class.minister ? ` · ${data.next_class.minister}` : ""}</p>
                <Link href="/dashboard/classes" className="btn-primary mt-4">Go to classes</Link>
              </> : <p className="mt-2 text-muted">The next class will be announced soon.</p>}
            </div>
            <div className="card">
              <p className="text-xs font-semibold uppercase tracking-widest text-flame">Today&apos;s covenant time</p>
              {data.today_devotional ? <>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase text-wine">{data.today_devotional.title}</h2>
                <p className="text-sm text-muted">{data.today_devotional.scripture}</p>
                <Link href={`/dashboard/devotional/${data.today_devotional.id}`} className={data.devotional_done_today ? "btn-ghost mt-4" : "btn-gold mt-4"}>
                  {data.devotional_done_today ? "Completed ✓ — read again" : "Open today's devotional"}</Link>
              </> : <p className="mt-2 text-muted">Today&apos;s devotional hasn&apos;t been posted yet.</p>}
            </div>
          </div>
          <ReasonsCard />
          <InsightCard />
          {on("profile_photos") && <Photos onChange={refresh} />}
          <GetInvolved data={involvement.data ?? {}} reload={() => { involvement.reload(); refresh(); }} />
        </div>
        <div className="space-y-6">
          <CampCard />
          <EngagementCard />
          {on("covenant_poll") && <CovenantPollCard />}
          <AttendanceCard />
          <LatestMessages />
          <ReferralCard href="/dashboard/referrals" />
          <GroupCard />
          <div id="accountability" className="scroll-mt-24"><MyAccountability ag={acc.data?.members ? acc.data : null} /></div>
          {on("birthdays") && <GroupBirthdays />}
          <JuniorCard items={juniors.data ?? []} />
        </div>
      </div>
    </div>
  );
}

