"use client";
import { useState } from "react";
import { RankingTable } from "@/components/Engagement";
import { useApi } from "@/lib/hooks";

export default function Page() {
  const { data: cohorts } = useApi<{ id: number; name: string; is_active: boolean }[]>("/admin/cohorts");
  const { data: groups } = useApi<{ id: number; name: string }[]>("/admin/groups");
  const [cohort, setCohort] = useState("");
  const current = cohort || String(cohorts?.find((c) => c.is_active)?.id ?? cohorts?.[0]?.id ?? "");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Engagement &amp; certification</h1>
          <p className="text-muted">Every student ranked by engagement. Those at or above the pass mark qualify for the certificate.</p></div>
        {!!cohorts?.length && <div><label className="label" htmlFor="cohort">Intake</label>
          <select id="cohort" className="input" value={current} onChange={(e) => setCohort(e.target.value)}>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
      </div>
      {current && <RankingTable key={current} path={`/admin/engagement?cohort_id=${current}`} csvPath={`/admin/engagement?cohort_id=${current}&format=csv`}
        studentLink={(id) => `/pastor/students/${id}`} groups={groups ?? undefined} />}
    </div>
  );
}
