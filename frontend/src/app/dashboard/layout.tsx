"use client";
import DashboardShell from "@/components/DashboardShell";
import { studentMobile, studentNav } from "@/lib/nav";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Student" nav={studentNav} mobile={studentMobile} guard={(can, hasRole) => hasRole("student") || can("dashboard.admin")}>{children}</DashboardShell>;
}
