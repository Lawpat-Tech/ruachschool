"use client";
import { GetInvolved, JuniorCard, Photos, ProfileHeader, type Junior, type Req } from "@/components/StudentProfile";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

/** My profile: picture, introduction, photos, ways to serve and Ruach Junior. */
export default function Page() {
  const { refresh, on } = useAuth();
  const involvement = useApi<Record<string, Req>>("/me/involvement");
  const juniors = useApi<Junior[]>("/me/juniors");
  return (
    <div className="space-y-6">
      <ProfileHeader onChange={refresh} />
      {on("profile_photos") && <Photos onChange={refresh} />}
      <GetInvolved data={involvement.data ?? {}} reload={() => { involvement.reload(); refresh(); }} />
      <JuniorCard items={juniors.data ?? []} />
    </div>
  );
}
