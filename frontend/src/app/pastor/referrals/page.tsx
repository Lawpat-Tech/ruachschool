"use client";
import { GroupReferrals, MyReferrals } from "@/components/Referral";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Referrals</h1>
        <p className="text-muted">Your own referral link, the students in your groups who were referred (and by whom), and the top referrers.</p></div>
      <MyReferrals />
      <GroupReferrals />
    </div>
  );
}
