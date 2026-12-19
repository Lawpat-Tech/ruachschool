"use client";
import DashboardShell from "@/components/DashboardShell";

const nav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/analytics", label: "Analytics", perm: "students.view_all" },
  { href: "/admin/engagement", label: "Engagement & certification", perm: "students.view_all" },
  { href: "/admin/camps", label: "Camp attendance", perm: "students.view_all" },
  { href: "/admin/reasons", label: "Lateness & absence reasons", perm: "students.view_all" },
  { href: "/admin/attendance", label: "Attendance register", perm: "students.view_all", feature: "attendance_register" },
  { href: "/admin/collectibles", label: "Collectibles", perm: "students.view_all", feature: "collectibles" },
  { href: "/admin/covenant", label: "Covenant time poll", perm: "students.view_all", feature: "covenant_poll" },
  { href: "/admin/giving", label: "Giving", perm: "giving.manage" },
  { href: "/admin/registrations", label: "Registrations & payments", perm: "registrations.view" },
  { href: "/admin/referrals", label: "Referrals", perm: "students.view_all" },
  { href: "/admin/users", label: "Students & ministers", perm: "users.view" },
  { href: "/admin/groups", label: "Groups", perm: "users.view" },
  { href: "/admin/messages", label: "Messages to students", perm: "messages.send_all" },
  { href: "/admin/quizzes", label: "Quizzes", perm: "messages.send_all", feature: "quizzes" },
  { href: "/admin/involvement", label: "Seraph, volunteers, baptism & ministers", perm: "involvement.manage" },
  { href: "/admin/junior", label: "Ruach Junior", perm: "junior.view" },
  { href: "/admin/roles", label: "Roles & permissions", perm: "roles.manage" },
  { href: "/admin/programme", label: "Cohorts & camps", perm: "content.manage" },
  { href: "/admin/classes", label: "Classes & recordings", perm: "content.manage" },
  { href: "/admin/audio", label: "Audio messages", perm: "content.manage" },
  { href: "/admin/devotionals", label: "Devotionals", perm: "content.manage" },
  { href: "/admin/testimonies", label: "Testimonies", perm: "testimonies.moderate" },
  { href: "/admin/community", label: "Communities" },
  { href: "/admin/settings", label: "Settings", perm: "settings.manage" },
  { href: "/admin/updates", label: "Site updates", perm: "site_updates.manage" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Back office" nav={nav} guard={(can) => can("dashboard.admin")}>{children}</DashboardShell>;
}
