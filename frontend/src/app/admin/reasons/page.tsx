"use client";
import { ReasonsBoard } from "@/components/Camp";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Lateness &amp; absence reasons</h1>
        <p className="text-muted">Students give a reason in their dashboard for every lateness (Saturday class or camp) and every camp session they miss. Ask for any reason that is missing: they get a notification.</p></div>
      <ReasonsBoard />
    </div>
  );
}
