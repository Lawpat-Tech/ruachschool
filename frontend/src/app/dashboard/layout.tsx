"use client";
import DashboardShell from "@/components/DashboardShell";

const nav = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/messages", label: "Messages" },
  { href: "/dashboard/attendance", label: "My attendance", feature: "attendance_register" },
  { href: "/dashboard/giving", label: "Giving" },
  { href: "/dashboard/referrals", label: "Invite & sponsor" },
  { href: "/dashboard/classes", label: "Classes & recordings" },
  { href: "/dashboard/devotional", label: "Daily devotional" },
  { href: "/dashboard/insights", label: "Daily insight" },
  { href: "/dashboard/audio", label: "Audio messages" },
  { href: "/dashboard/quizzes", label: "Quizzes", feature: "quizzes" },
  { href: "/dashboard/testimonies", label: "My testimonies", feature: "testimonies" },
  { href: "/dashboard/uploads", label: "My videos" },
  { href: "/dashboard/community", label: "Community", feature: "community" },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Student" nav={nav} guard={(can, hasRole) => hasRole("student") || can("dashboard.admin")}>{children}</DashboardShell>;
}
