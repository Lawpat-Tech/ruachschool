"use client";
import { MyAccountability, type AG } from "@/components/Accountability";
import { GroupBirthdays } from "@/components/Birthdays";
import { GroupCard } from "@/components/StudentProfile";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

/** My group: group pastor and assistants, accountability partners and birthdays. */
export default function Page() {
  const { on } = useAuth();
  const acc = useApi<AG | null>("/me/accountability");
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold uppercase text-wine">My group</h1>
      <GroupCard />
      <div id="accountability" className="scroll-mt-24"><MyAccountability ag={acc.data?.members ? acc.data : null} /></div>
      {on("birthdays") && <GroupBirthdays />}
    </div>
  );
}
