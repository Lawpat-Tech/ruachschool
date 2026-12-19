"use client";
import { useEffect, useState } from "react";
import { fmt, MemberProfile, type AG, type Member } from "@/components/Accountability";
import { Avatar } from "@/components/Avatar";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type G = { id: number; name: string; number?: number | null; students_count: number; my_role?: string };
type Data = { group: { id: number; name: string }; unplaced: number; accountability_groups: AG[] };

export default function Accountability() {
  const { data: groups, loading } = useApi<G[]>("/pastor/groups");
  const [gid, setGid] = useState<number | null>(null);
  useEffect(() => { if (!gid && groups?.length) setGid(groups[0].id); }, [groups, gid]);
  const { data, loading: l2, reload } = useApi<Data>(gid ? `/pastor/groups/${gid}/accountability` : null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [profile, setProfile] = useState<Member | null>(null);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setMsg(null);
    try { await fn(); setMsg({ kind: "success", text: ok }); reload(); } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  };

  if (loading) return <Spinner />;
  if (!groups?.length) return <Empty>You don&apos;t oversee a group yet.</Empty>;
  const ags = data?.accountability_groups ?? [];
  const dueSoon = (d: string | null) => !!d && new Date(d).getTime() - Date.now() < 3 * 86400000;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold uppercase text-wine">Accountability groups</h1>
          <p className="max-w-2xl text-muted">Each group is divided into accountability groups of about 5. The accountability leader makes sure members reach out, connect and pray together, and changes automatically every 4 weeks.</p>
        </div>
        {groups.length > 1 && (
          <select value={gid ?? ""} onChange={(e) => setGid(Number(e.target.value))} className="input w-60" aria-label="Group">
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name} · {g.students_count} students</option>)}
          </select>
        )}
      </div>

      {data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card"><p className="font-display text-3xl font-bold text-wine">{ags.length}</p><p className="text-sm text-muted">Accountability groups</p></div>
          <div className="card"><p className="font-display text-3xl font-bold text-wine">{ags.reduce((n, a) => n + a.members.length, 0)}</p><p className="text-sm text-muted">Students placed</p></div>
          <div className="card flex items-center justify-between gap-3">
            <div><p className="font-display text-3xl font-bold text-wine">{data.unplaced}</p><p className="text-sm text-muted">Not yet placed</p></div>
            {data.unplaced > 0 && <button className="btn-primary" onClick={() => act(() => api(`/pastor/groups/${gid}/accountability/form`, { method: "POST" }), "Students placed into accountability groups.")}>Place them</button>}
          </div>
        </div>
      )}
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      {l2 ? <Spinner /> : !ags.length ? <Empty>No accountability groups yet.</Empty> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {ags.map((ag) => {
            const leader = ag.members.find((m) => m.is_leader);
            return (
              <div key={ag.id} className="card flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-xl font-bold uppercase text-wine">{ag.name}</h2>
                  <span className="badge bg-purple-light text-wine">{ag.members.length} members</span>
                </div>
                {leader ? (
                  <button onClick={() => setProfile(leader)} className="mt-3 flex items-center gap-3 rounded-2xl bg-gold-light p-3 text-left">
                    <Avatar name={leader.name} url={leader.avatar_url} size={44} />
                    <span className="min-w-0"><span className="block text-xs font-semibold uppercase tracking-widest text-ink/60">Leader</span>
                      <span className="block font-semibold">{leader.name}</span>
                      <span className="block text-xs text-ink/60">Since {fmt(ag.leader_since)} · changes {fmt(ag.next_rotation)}{dueSoon(ag.next_rotation) ? " (soon)" : ""}</span></span>
                  </button>
                ) : <p className="mt-3 text-sm text-muted">No leader yet.</p>}
                <ul className="mt-3 flex-1 space-y-1">
                  {ag.members.filter((m) => !m.is_leader).map((m) => (
                    <li key={m.id} className="flex items-center gap-2">
                      <button onClick={() => setProfile(m)} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left hover:bg-sand">
                        <Avatar name={m.name} url={m.avatar_url} size={30} />
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold">{m.name}</span><span className="block truncate text-xs text-muted">{m.occupation ?? ""}</span></span>
                      </button>
                      <select value="" onChange={(e) => {
                        const v = e.target.value; if (!v) return;
                        if (v === "lead") act(() => api(`/pastor/accountability/${ag.id}/leader`, { method: "POST", json: { user_id: m.id } }), `${m.name} now leads ${ag.name}.`);
                        else act(() => api(`/pastor/accountability/${v}/move`, { method: "POST", json: { user_id: m.id } }), `${m.name} moved.`);
                      }} className="w-24 rounded-lg border border-ink/15 bg-white px-1 py-1 text-xs" aria-label={`Actions for ${m.name}`}>
                        <option value="">Actions…</option><option value="lead">Make leader</option>
                        {ags.filter((x) => x.id !== ag.id).map((x) => <option key={x.id} value={x.id}>Move to #{x.number}</option>)}
                      </select>
                    </li>
                  ))}
                </ul>
                {ag.history.length > 1 && <p className="mt-3 text-xs text-muted">Past leaders: {ag.history.slice(1, 4).map((h) => h.name).join(", ")}</p>}
                {ag.members.length > 1 && <button className="btn-ghost mt-4 text-sm" onClick={() => act(() => api(`/pastor/accountability/${ag.id}/rotate`, { method: "POST" }), `Leadership of ${ag.name} passed on.`)}>Pass leadership on now</button>}
              </div>
            );
          })}
        </div>
      )}
      {profile && <MemberProfile m={profile} onClose={() => setProfile(null)} />}
    </div>
  );
}
