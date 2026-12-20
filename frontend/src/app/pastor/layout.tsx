"use client";
import DashboardShell from "@/components/DashboardShell";
import { pastorMobile, pastorNav } from "@/lib/nav";

export default function PastorLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Ruach Pastor" nav={pastorNav} mobile={pastorMobile} guard={(can) => can("students.view_assigned") || can("students.view_all")}>{children}</DashboardShell>;
}
