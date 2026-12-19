"use client";
import { CampSheet } from "@/components/Camp";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Camp attendance</h1><p className="text-muted">Mark each student morning and evening on every camp day, group by group, and see who said they are coming.</p></div>
      <CampSheet />
    </div>
  );
}
