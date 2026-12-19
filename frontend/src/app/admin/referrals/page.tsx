"use client";
import { OfficeReferrals } from "@/components/Referral";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Referrals</h1>
        <p className="text-muted">Who invited whom, who paid for whom, and the top referrers for recognition.</p></div>
      <OfficeReferrals />
    </div>
  );
}
