"use client";
import { use } from "react";
import { CommunityFeed } from "@/components/Community";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <CommunityFeed id={id} back="/dashboard/community" />;
}
