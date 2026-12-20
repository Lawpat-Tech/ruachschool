"use client";
import { MorePage } from "@/components/mobile/More";
import { studentMobile, studentMoreExtra, studentNav } from "@/lib/nav";

export default function Page() {
  return <MorePage nav={studentNav} extra={studentMoreExtra} skip={[...studentMobile.tabs.map((t) => t.href), "/dashboard/devotional", "/dashboard/insights"]} />;
}
