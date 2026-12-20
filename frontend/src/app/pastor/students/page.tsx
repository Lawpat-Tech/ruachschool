"use client";
import { StudentList } from "@/components/mobile/PastorHome";
import { RankingTable } from "@/components/Engagement";
import { useMobile } from "@/lib/useMobile";

/** My students ranked by engagement (the Students tab on phones). */
export default function Page() {
  const mobile = useMobile();
  if (mobile) return <StudentList />;
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">My students by engagement</h1>
      <RankingTable path="/pastor/engagement" studentLink={(id) => `/pastor/students/${id}`} />
    </div>
  );
}
