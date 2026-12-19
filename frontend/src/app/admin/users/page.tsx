"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AddStudentButton } from "@/components/StudentAdmin";
import { Alert, Empty, Modal, Spinner, StatusBadge } from "@/components/ui";
import { api, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type U = { id: number; name: string; email: string; matric_no?: string; country?: string; status: string; level: number; attendance_mode: string;
  roles: { name: string }[]; pastor?: { id: number; name: string } | null; cohort?: { name: string } | null;
  group?: { id: number; name: string } | null; is_returning?: boolean; first_attended_year?: number | null; graduated_year?: number | null };
type G = { id: number; name: string; pastor?: { name: string } | null };
type P = { id: number; name: string; students_count: number };

function Inner() {
  const { can, on, hasRole } = useAuth();
  const superAdmin = hasRole("super_admin");
  const staffRoles = [...(superAdmin || !on("minister_must_be_student") ? ["pastor", "junior_minister"] : []), "admin", "chancellor", ...(superAdmin ? ["super_admin"] : [])];
  const sp = useSearchParams();
  const [role, setRole] = useState(sp.get("role") ?? "");
  const [status, setStatus] = useState(sp.get("status") ?? "");
  const group = sp.get("group") ?? "";
  const [q, setQ] = useState(""); const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi<Paginated<U>>(`/admin/users?page=${page}&role=${role}&status=${status}&group_id=${group}&q=${encodeURIComponent(q)}`);
  const { data: pastors } = useApi<P[]>("/admin/pastors");
  const { data: groups } = useApi<G[]>("/admin/groups");
  const [selected, setSelected] = useState<number[]>([]);
  const [edit, setEdit] = useState<U | null>(null);
  const [creating, setCreating] = useState(false);
  const [minister, setMinister] = useState<U | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const manage = can("users.manage");

  async function assign(pastorId: string) {
    try { const r = await api<{ updated: number }>("/admin/users/assign-pastor", { method: "POST", json: { pastor_id: pastorId ? Number(pastorId) : null, student_ids: selected } });
      setMsg({ kind: "success", text: `${r.updated} student(s) assigned.` }); setSelected([]); reload(); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }

  async function toGroup(groupId: string) {
    try { const r = await api<{ updated: number }>(`/admin/groups/${groupId}/assign`, { method: "POST", json: { student_ids: selected } });
      setMsg({ kind: "success", text: `${r.updated} student(s) added to the group.` }); setSelected([]); reload(); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold uppercase text-wine">Students & Ruach ministers</h1>
        {manage && <AddStudentButton endpoint="/admin/students" groups={groups ?? []} onAdded={reload} />}
        {manage && <button onClick={() => setCreating(true)} className="btn-ghost">{superAdmin ? "+ Add pastor, minister or office account" : "+ Add office account"}</button>}
      </div>
      <div className="flex flex-wrap gap-3">
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="input w-48" aria-label="Role">
          <option value="">All users</option>{["student", "pastor", "junior_minister", "admin", "chancellor", "super_admin"].map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input w-44" aria-label="Status">
          <option value="">Any status</option>{["active", "pending", "fellow", "suspended"].map((s) => <option key={s} value={s}>{s === "fellow" ? "Fellows (graduates)" : s}</option>)}</select>
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search…" className="input w-64" aria-label="Search" />
        {manage && selected.length > 0 && !!groups?.length && (
          <select defaultValue="" onChange={(e) => e.target.value && toGroup(e.target.value)} className="input w-64" aria-label="Add to group">
            <option value="" disabled>Add {selected.length} selected to group…</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}{g.pastor ? ` (${g.pastor.name})` : ""}</option>)}</select>
        )}
        {manage && selected.length > 0 && (
          <select defaultValue="" onChange={(e) => e.target.value !== "" && assign(e.target.value === "none" ? "" : e.target.value)} className="input w-64" aria-label="Assign pastor">
            <option value="" disabled>Assign {selected.length} selected to pastor…</option>
            {pastors?.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.students_count})</option>)}<option value="none">— Remove pastor —</option></select>
        )}
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No users found.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr>{manage && <th />}<th>Name</th><th>Roles</th><th>Cohort / level</th><th>Group & pastor</th><th>Status</th><th /></tr></thead>
          <tbody>{data.data.map((u) => (
            <tr key={u.id}>
              {manage && <td><input type="checkbox" aria-label={`Select ${u.name}`} checked={selected.includes(u.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, u.id] : selected.filter((x) => x !== u.id))} className="accent-wine" /></td>}
              <td><p className="font-semibold">{u.name}</p><p className="text-xs text-muted">{u.email}{u.matric_no ? ` · ${u.matric_no}` : ""}{u.country ? ` · ${u.country}` : ""}</p></td>
              <td className="text-xs">{u.roles.map((r) => r.name.replace("_", " ")).join(", ")}</td>
              <td className="text-xs">{u.cohort?.name ?? "—"} · L{u.level}{u.is_returning && <p className="text-flame">Returning · first {u.first_attended_year}</p>}{u.graduated_year && <p className="text-muted">Fellow, class of {u.graduated_year}</p>}</td>
              <td className="text-xs">{u.group && <p className="font-semibold">{u.group.name}</p>}{u.pastor?.name ?? "—"}</td>
              <td><StatusBadge status={u.status} /></td>
              <td className="whitespace-nowrap">{manage && <button onClick={() => setEdit(u)} className="text-wine hover:underline">Edit</button>}
                {manage && (u.roles.some((r) => r.name === "student") || u.status === "fellow") && !u.roles.some((r) => r.name === "pastor") &&
                  <button onClick={() => setMinister(u)} className="ml-3 text-flame hover:underline">Make Ruach minister</button>}</td>
            </tr>))}</tbody></table></div>
      )}
      {data && data.last_page > 1 && <div className="flex gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}

      {edit && <Modal title={`Edit ${edit.name}`} onClose={() => setEdit(null)}>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          try { await api(`/admin/users/${edit.id}`, { method: "PATCH", json: { ...f, level: Number(f.level), pastor_id: f.pastor_id ? Number(f.pastor_id) : null, group_id: f.group_id ? Number(f.group_id) : null } }); setEdit(null); reload(); }
          catch (x) { alert((x as Error).message); } }}>
          <div><label className="label">Status</label><select name="status" defaultValue={edit.status} className="input">{["pending", "active", "suspended", "fellow"].map((s) => <option key={s} value={s}>{s === "fellow" ? "fellow (graduated)" : s}</option>)}</select></div>
          <div><label className="label">Level</label><input name="level" type="number" min={0} max={20} defaultValue={edit.level} className="input" /></div>
          <div><label className="label">Attendance</label><select name="attendance_mode" defaultValue={edit.attendance_mode} className="input"><option>online</option><option>onsite</option></select></div>
          <div><label className="label">Group</label><select name="group_id" defaultValue={edit.group?.id ?? ""} className="input"><option value="">—</option>{groups?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label className="label">Pastor</label><select name="pastor_id" defaultValue={edit.pastor?.id ?? ""} className="input"><option value="">—</option>{pastors?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <p className="text-xs text-muted sm:col-span-2">Joining a group sets the student&apos;s pastor to the group pastor. Set status to <strong>fellow</strong> when a student graduates — this makes them a Ruach Fellow and admits them to the Fellows community.</p>
          <button className="btn-primary sm:col-span-2">Save</button>
        </form></Modal>}

      {minister && <Modal title={`Make ${minister.name} a Ruach minister`} onClose={() => setMinister(null)}>
        <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          try { await api(`/admin/users/${minister.id}/make-minister`, { method: "POST", json: { role: f.role, group_id: f.group_id ? Number(f.group_id) : null, as: f.as, keep_student: f.keep_student === "on" } });
            setMsg({ kind: "success", text: `${minister.name} is now a Ruach minister.` }); setMinister(null); reload(); }
          catch (x) { alert((x as Error).message); } }}>
          <p className="text-sm text-muted">Ruach ministers are drawn from Ruach students and Fellows. Their student record and matric number are kept. They sign in as before and see the minister dashboard.</p>
          <div><label className="label" htmlFor="mm-role">Serve as</label><select id="mm-role" name="role" className="input"><option value="pastor">Group pastor / assistant</option><option value="junior_minister">Ruach Junior minister</option></select></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="mm-g">Group (optional)</label><select id="mm-g" name="group_id" className="input"><option value="">— Later —</option>{groups?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
            <div><label className="label" htmlFor="mm-as">Position</label><select id="mm-as" name="as" className="input"><option value="assistant">Assistant</option><option value="pastor">Group pastor</option></select></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="keep_student" className="accent-wine" />Still a student this intake (keep the student dashboard too)</label>
          <button className="btn-primary">Make Ruach minister</button>
        </form></Modal>}

      {creating && <Modal title={superAdmin ? "Add a Ruach pastor, minister or office account" : "Add office account"} onClose={() => setCreating(false)}>
        <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget);
          try { await api("/admin/users", { method: "POST", json: { name: fd.get("name"), email: fd.get("email"), phone: fd.get("phone"), password: fd.get("password"), roles: fd.getAll("roles") } }); setCreating(false); reload(); }
          catch (x) { alert((x as Error).message); } }}>
          <input name="name" required placeholder="Full name" className="input" aria-label="Full name" />
          <input name="email" type="email" required placeholder="Email" className="input" aria-label="Email" />
          <input name="phone" placeholder="Phone" className="input" aria-label="Phone" />
          <input name="password" type="password" minLength={8} required placeholder="Temporary password (min 8)" className="input" aria-label="Password" />
          <p className="text-xs text-muted">{superAdmin
            ? "As Super Admin you can add Ruach pastors (group pastors and assistants) and Junior ministers directly. Assign them to a group under Groups. Someone who was already a student is better made a minister from the list (“Make Ruach minister”) to keep their record."
            : <>For office staff. Group pastors and other Ruach ministers must first have been students: find them in the list and use “Make Ruach minister”{on("minister_must_be_student") ? "" : " (this rule is switched off at the moment)"}.</>}</p>
          <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="label">Roles</legend>
            {staffRoles.map((r) => <label key={r} className="flex items-center gap-2"><input type="checkbox" name="roles" value={r} className="accent-wine" />{r.replace("_", " ")}</label>)}</fieldset>
          <button className="btn-primary">Create account</button>
        </form></Modal>}
    </div>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
