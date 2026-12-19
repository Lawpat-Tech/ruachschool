"use client";
import { RankingTable } from "@/components/Engagement";
import { useApi } from "@/lib/hooks";

export default function Page() {
  const { data: groups } = useApi<{ id: number; name: string }[]>("/pastor/groups");
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Engagement &amp; ranking</h1>
        <p className="text-muted">Your students ranked by engagement: attendance, Covenant time, daily insight, camps and quizzes. This is the basis for certification.</p></div>
      <RankingTable path="/pastor/engagement" studentLink={(id) => `/pastor/students/${id}`} groups={groups ?? undefined} />
    </div>
  );
}
