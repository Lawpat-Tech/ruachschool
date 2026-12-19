"use client";
import DashboardShell from "@/components/DashboardShell";

const nav = [{ href: "/junior", label: "Ruach Junior roll" }];

export default function JuniorLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell title="Ruach Junior" nav={nav} guard={(can) => can("junior.view")}>{children}</DashboardShell>;
}
