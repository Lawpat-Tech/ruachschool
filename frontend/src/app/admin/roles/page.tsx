"use client";
import { useState } from "react";
import { Alert, Spinner } from "@/components/ui";
import { api, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Role = { id: number; name: string; permissions: { name: string }[] };
type U = { id: number; name: string; email: string; roles: { name: string }[] };

const describe: Record<string, string> = {
  "dashboard.admin": "Open the back office", "registrations.view": "View registrations", "registrations.manage": "Confirm / reject payments",
  "users.view": "View users", "users.manage": "Edit users, add Ruach ministers, assign pastors", "roles.manage": "Manage roles & permissions",
  "students.view_all": "See all students", "students.view_assigned": "See assigned students (pastor)", "students.promote": "Change student level / camp",
  "content.manage": "Classes, audio, devotionals, cohorts", "testimonies.moderate": "Approve testimonies", "community.moderate": "Moderate communities",
  "settings.manage": "Payment, bank & YouTube settings", "site_updates.manage": "Upload / roll back site updates",
};

export default function Roles() {
  const { data, loading, reload } = useApi<{ roles: Role[]; permissions: string[] }>("/admin/roles");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [q, setQ] = useState("");
  const { data: users } = useApi<Paginated<U>>(q.length > 1 ? `/admin/users?q=${encodeURIComponent(q)}` : null);

  async function toggle(role: Role, perm: string) {
    const has = role.permissions.some((p) => p.name === perm);
    const permissions = has ? role.permissions.map((p) => p.name).filter((p) => p !== perm) : [...role.permissions.map((p) => p.name), perm];
    try { await api(`/admin/roles/${role.id}/permissions`, { method: "PUT", json: { permissions } }); reload(); } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }
  async function setUserRoles(u: U, roles: string[]) {
    try { await api(`/admin/users/${u.id}/access`, { method: "PUT", json: { roles } }); setMsg({ kind: "success", text: `Roles updated for ${u.name}.` }); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }

  if (loading || !data) return <Spinner />;
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Roles & permissions</h1><p className="text-muted">Tick a box to grant a permission to every user with that role. Super Admin always has full access.</p></div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="card overflow-x-auto p-0"><table className="table">
        <thead><tr><th>Permission</th>{data.roles.map((r) => <th key={r.id} className="text-center capitalize">{r.name.replace("_", " ")}</th>)}</tr></thead>
        <tbody>{data.permissions.map((p) => (
          <tr key={p}><td><p className="font-medium">{describe[p] ?? p}</p><p className="font-mono text-xs text-muted">{p}</p></td>
            {data.roles.map((r) => <td key={r.id} className="text-center">
              <input type="checkbox" aria-label={`${p} for ${r.name}`} className="h-4 w-4 accent-wine" disabled={r.name === "super_admin"}
                checked={r.name === "super_admin" || r.permissions.some((x) => x.name === p)} onChange={() => toggle(r, p)} /></td>)}
          </tr>))}</tbody></table></div>

      <form className="card flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name"));
        try { await api("/admin/roles", { method: "POST", json: { name } }); reload(); } catch (x) { setMsg({ kind: "error", text: (x as Error).message }); } }}>
        <div><label className="label" htmlFor="rname">New role name</label><input id="rname" name="name" required pattern="[a-z_\-]+" placeholder="e.g. registrar" className="input" /></div>
        <button className="btn-ghost">Create role</button>
      </form>

      <div className="card space-y-4">
        <h2 className="text-2xl font-semibold">Assign roles to a user</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a user by name or email…" className="input" aria-label="Find user" />
        {users?.data.map((u) => (
          <form key={u.id} className="flex flex-wrap items-center gap-4 border-t border-ink/5 pt-3" onSubmit={(e) => { e.preventDefault(); setUserRoles(u, new FormData(e.currentTarget).getAll("roles") as string[]); }}>
            <div className="w-56"><p className="font-semibold">{u.name}</p><p className="text-xs text-muted">{u.email}</p></div>
            {data.roles.map((r) => <label key={r.id} className="flex items-center gap-1.5 text-sm capitalize"><input type="checkbox" name="roles" value={r.name} defaultChecked={u.roles.some((x) => x.name === r.name)} className="accent-wine" />{r.name.replace("_", " ")}</label>)}
            <button className="btn-primary py-1.5">Save</button>
          </form>))}
      </div>
    </div>
  );
}
