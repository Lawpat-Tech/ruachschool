"use client";
import { MyReferrals } from "@/components/Referral";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Invite &amp; sponsor</h1>
        <p className="text-muted">Share your link so others can join Ruach School. You can also pay for someone you invited who cannot pay.</p></div>
      <MyReferrals />
    </div>
  );
}
