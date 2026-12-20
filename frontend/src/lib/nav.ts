import type { NavItem } from "@/components/DashboardShell";
import type { MobileConfig } from "@/components/mobile/AppShell";
import { greeting } from "@/components/mobile/AppShell";

/* Sidebar on computers; the More tab and page titles on phones. */

export const studentNav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "home" },
  { href: "/dashboard/messages", label: "Messages", icon: "mail", sub: "Announcements and prayer" },
  { href: "/dashboard/attendance", label: "My attendance", feature: "attendance_register", icon: "calendar" },
  { href: "/dashboard/giving", label: "Giving", icon: "gift", sub: "Sow into the school" },
  { href: "/dashboard/referrals", label: "Invite & sponsor", icon: "share", sub: "Bring someone to Ruach" },
  { href: "/dashboard/classes", label: "Classes & recordings", icon: "play", sub: "Every Saturday's recording" },
  { href: "/dashboard/devotional", label: "Daily devotional", icon: "book", sub: "All past devotionals" },
  { href: "/dashboard/insights", label: "Daily insight", icon: "spark", sub: "Everything you have written" },
  { href: "/dashboard/audio", label: "Audio messages", icon: "headphones", sub: "Teachings from your pastor" },
  { href: "/dashboard/quizzes", label: "Quizzes", feature: "quizzes", icon: "quiz", sub: "Take your group quizzes" },
  { href: "/dashboard/testimonies", label: "My testimonies", feature: "testimonies", icon: "star", sub: "Share what God did" },
  { href: "/dashboard/uploads", label: "My videos", icon: "video", sub: "Videos you uploaded" },
  { href: "/dashboard/community", label: "Community", feature: "community", icon: "community", sub: "Chat with your intake" },
];

export const studentMobile: MobileConfig = {
  home: "/dashboard",
  tabs: [
    { href: "/dashboard", label: "Home", icon: "home" },
    { href: "/dashboard/covenant", label: "Covenant", icon: "book", title: "Covenant time", sub: "Devotional · poll · daily insight", also: ["/dashboard/devotional", "/dashboard/insights"] },
    { href: "/dashboard/attendance", label: "Attendance", icon: "calendar", title: "My attendance", sub: "Every Saturday · arrive by 06:30", feature: "attendance_register" },
    { href: "/dashboard/group", label: "Group", icon: "group", title: "My group" },
    { href: "/dashboard/more", label: "More", icon: "grid" },
  ],
  homeTitle: (u) => ({ title: `${greeting()}, ${u.name.split(" ")[0]}`, sub: [u.group?.name, u.matric_no].filter(Boolean).join(" · ") }),
  titles: {
    "/dashboard/camps": { title: "Camps", sub: "Every session counts toward your engagement" },
    "/dashboard/engagement": { title: "My engagement", sub: "The basis for your certificate" },
    "/dashboard/profile": { title: "My profile" },
  },
};

export const studentMoreExtra: NavItem[] = [
  { href: "/dashboard/camps", label: "Camps", icon: "camp", sub: "Are you coming?" },
  { href: "/dashboard/engagement", label: "My engagement", icon: "chart", sub: "Score and certificate" },
  { href: "/dashboard/profile", label: "My profile", icon: "user", sub: "Photo, introduction, serve" },
];

export const pastorNav: NavItem[] = [
  { href: "/pastor/analytics", label: "Overview", icon: "chart", sub: "Your group at a glance" },
  { href: "/pastor/register", label: "Attendance register", feature: "attendance_register", icon: "register" },
  { href: "/pastor/collectibles", label: "Collectibles", feature: "collectibles", icon: "gift", sub: "What students have collected" },
  { href: "/pastor/covenant", label: "Covenant time poll", feature: "covenant_poll", icon: "book", sub: "Who kept covenant time" },
  { href: "/pastor", label: "My students", icon: "students" },
  { href: "/pastor/engagement", label: "Engagement & ranking", icon: "spark", sub: "Certificate mark" },
  { href: "/pastor/camps", label: "Camp attendance", icon: "camp", sub: "Mark camp sessions" },
  { href: "/pastor/reasons", label: "Lateness & absence reasons", icon: "chat" },
  { href: "/pastor/referrals", label: "Referrals", icon: "share", sub: "Who your students invited" },
  { href: "/pastor/accountability", label: "Accountability groups", feature: "accountability", icon: "shield", sub: "Partners and leaders" },
  { href: "/pastor/messages", label: "Send a message", icon: "mail", sub: "To your group" },
  { href: "/pastor/audio", label: "Group audio", feature: "pastor_audio", icon: "headphones", sub: "Teachings for your group" },
  { href: "/pastor/quizzes", label: "Quizzes", feature: "quizzes", icon: "quiz", sub: "Set and mark quizzes" },
  { href: "/pastor/birthdays", label: "Birthdays", feature: "birthdays", icon: "cake", sub: "This month" },
  { href: "/pastor/community", label: "Community", feature: "community", icon: "community", sub: "Your group's chat" },
];

export const pastorMobile: MobileConfig = {
  home: "/pastor",
  tabs: [
    { href: "/pastor", label: "Home", icon: "home" },
    { href: "/pastor/register", label: "Register", icon: "register", title: "Attendance register", sub: "Tap once per student", feature: "attendance_register" },
    { href: "/pastor/reasons", label: "Reasons", icon: "chat", title: "Lateness and absence", sub: "Reasons from your students" },
    { href: "/pastor/students", label: "Students", icon: "students", title: "My students", sub: "Ranked by engagement" },
    { href: "/pastor/more", label: "More", icon: "grid" },
  ],
  homeTitle: (u) => ({ title: u.name, sub: u.roles.includes("pastor") ? "Group pastor" : "Ruach minister" }),
  titles: { "/pastor/students": { title: "Student" } },
};
