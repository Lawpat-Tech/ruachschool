"use client";
import { EngagementCard } from "@/components/Engagement";

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">My engagement</h1>
      <EngagementCard />
    </div>
  );
}
