"use client";
import { CampCard } from "@/components/Camp";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Camps</h1>
        <p className="text-muted">Every camp session counts toward your engagement. If you miss one, your Attendance page will ask you for a reason.</p></div>
      <CampCard />
    </div>
  );
}
