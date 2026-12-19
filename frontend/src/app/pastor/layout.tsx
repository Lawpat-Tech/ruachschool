"use client";
import DashboardShell from "@/components/DashboardShell";

const nav = [
  { href: "/pastor/analytics", label: "Overview" },
  { href: "/pastor/register", label: "Attendance register", feature: "attendance_register" },
  { href: "/pastor/collectibles", label: "Collectibles", feature: "collectibles" },
  { href: "/pastor/covenant", label: "Covenant time poll", feature: "covenant_poll" },
  { href: "/pastor", label: "My students" },
  { href: "/pastor/engagement", label: "Engagement & ranking" },
  { href: "/pastor/camps", label: "Camp attendance" },
  { href: "/pastor/reasons", label: "Lateness & absence reasons" },
  { href: "/pastor/referrals", label: "Referrals" },
  { href: "/pastor/accountability", label: "Accountability groups", feature: "accountability" },
  { href: "/pastor/messages", label: "Send a message" },
  { href: "/pastor/audio", label: "Group audio", feature: "pastor_audio" },
  { href: "/pastor/quizzes", label: "Quizzes", feature: "quizzes" },
  { href: "/pastor/birthdays", label: "Birthdays", feature: "birthdays" },
  { href: "/pastor/community", label: "Community", feature: "community" },
];

export default function PastorLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Ruach Pastor" nav={nav} guard={(can) => can("students.view_assigned") || can("students.view_all")}>{children}</DashboardShell>;
}
