"use client";
import { useRouteId } from "@/lib/route";
import { CommunityFeed } from "@/components/Community";
function Page({ id }: { id: string }) {
  return <CommunityFeed id={id} back="/dashboard/community" />;
}

export default function View() {
  const id = useRouteId();
  return id ? <Page key={id} id={id} /> : null;
}
