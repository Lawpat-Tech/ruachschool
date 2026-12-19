"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

export type User = {
  id: number; name: string; email: string; phone?: string; country?: string; attendance_mode: "online" | "onsite";
  status: string; matric_no?: string; level: number; roles: string[]; permissions: string[];
  pastor?: { id: number; name: string; email: string; phone?: string } | null;
  group?: { id: number; name: string; number?: number | null } | null; avatar_url?: string | null;
  photos?: { id: number; url: string; caption?: string | null }[]; teams?: string[]; group_assistants?: { id: number; name: string; phone?: string | null }[]; is_returning?: boolean; first_attended_year?: number | null; graduated_year?: number | null; bio?: string | null; occupation?: string | null; church?: string | null; whatsapp?: string | null; date_of_birth?: string | null; features?: Record<string, boolean>;
  cohort?: { id: number; name: string } | null; camp?: { id: number; name: string } | null;
};

type Ctx = {
  user: User | null; loading: boolean;
  setSession: (token: string, user: User) => void;
  logout: () => Promise<void>; refresh: () => Promise<void>;
  can: (perm: string) => boolean; hasRole: (...roles: string[]) => boolean;
  /** Is an optional feature switched on (Admin → Settings → Features)? */
  on: (feature: string) => boolean;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem("ruach_token")) { setUser(null); setLoading(false); return; }
    try { setUser(await api<User>("/auth/me")); }
    catch { localStorage.removeItem("ruach_token"); setUser(null); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const setSession = (token: string, u: User) => { localStorage.setItem("ruach_token", token); setUser(u); };
  const logout = async () => { try { await api("/auth/logout", { method: "POST" }); } catch {} localStorage.removeItem("ruach_token"); setUser(null); };
  const can = (p: string) => !!user && (user.permissions.includes("*") || user.permissions.includes(p));
  const hasRole = (...roles: string[]) => !!user && roles.some((r) => user.roles.includes(r));
  const on = (f: string) => user?.features?.[f] !== false;

  return <AuthContext.Provider value={{ user, loading, setSession, logout, refresh, can, hasRole, on }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Where a user lands after login. */
export function homeFor(u: User) {
  if (u.permissions.includes("*") || u.permissions.includes("dashboard.admin")) return "/admin";
  if (u.roles.includes("pastor")) return "/pastor";
  if (u.roles.includes("junior_minister")) return "/junior";
  return "/dashboard";
}
