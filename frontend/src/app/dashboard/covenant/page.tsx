"use client";
import { Devotional } from "../devotional/[id]/View";
import { InsightCard } from "@/components/Insight";
import { CovenantPollCard } from "@/components/StudentRecord";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

/** Covenant time in one place: today's devotional, the poll and the daily insight. */
export default function Page() {
  const { on } = useAuth();
  const { data, loading } = useApi<{ today_devotional: { id: number } | null }>("/student/overview");
  if (loading || !data) return <Spinner />;
  const dev = data.today_devotional;
  return (
    <div className="space-y-6">
      {dev ? <Devotional id={String(dev.id)} /> : <InsightCard />}
      {on("covenant_poll") && <div className="mx-auto max-w-2xl"><CovenantPollCard /></div>}
    </div>
  );
}
