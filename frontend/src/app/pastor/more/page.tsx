"use client";
import { MorePage } from "@/components/mobile/More";
import { pastorMobile, pastorNav } from "@/lib/nav";

export default function Page() {
  return <MorePage nav={pastorNav} skip={pastorMobile.tabs.map((t) => t.href)} />;
}
