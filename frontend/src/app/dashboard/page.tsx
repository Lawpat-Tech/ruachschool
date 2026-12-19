"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRef, useState } from "react";
import { MyAccountability, type AG } from "@/components/Accountability";
import { GroupBirthdays } from "@/components/Birthdays";
import { AttendanceCard, CovenantPollCard } from "@/components/StudentRecord";
import { LatestMessages } from "@/components/Messages";
import { Avatar } from "@/components/Avatar";
import { EngagementCard } from "@/components/Engagement";
import { InsightCard } from "@/components/Insight";
import { CampCard, ReasonsCard } from "@/components/Camp";
import { ReferralCard } from "@/components/Referral";
import { WhatsAppButton } from "@/components/WhatsApp";
import { Alert, Modal, Spinner } from "@/components/ui";
import { api, fmtDate, upload } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";

type O = {
  next_class: { id: number; title: string; held_on: string; minister: string } | null;
  today_devotional: { id: number; title: string; scripture: string } | null; devotional_done_today: boolean;
  classes_attended: number; devotionals_completed: number; audio_unlocked: number; audio_total: number;
};
type Req = { id: number; type: string; status: "pending" | "accepted" | "declined" | "completed"; details: Record<string, unknown>; admin_note?: string | null; created_at: string };
type Junior = { id: number; name: string; age: number; age_group: string; matric_no: string; school_class?: string | null; minister?: { name: string; phone?: string } | null };

export default function Overview() {
  const { user, refresh, on } = useAuth();
  const { data, loading } = useApi<O>("/student/overview");
  const involvement = useApi<Record<string, Req>>("/me/involvement");
  const juniors = useApi<Junior[]>("/me/juniors");
  const acc = useApi<AG | null>("/me/accountability");
  if (loading || !data || !user) return <Spinner />;

  return (
    <div className="space-y-6">
      <ProfileHeader onChange={refresh} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon="📖" label="Classes attended" value={data.classes_attended} />
        <Stat icon="🕊️" label="Devotionals completed" value={data.devotionals_completed} />
        <Stat icon="🎧" label="Audio messages unlocked" value={`${data.audio_unlocked} / ${data.audio_total}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card">
              <p className="text-xs font-semibold uppercase tracking-widest text-flame">Next class</p>
              {data.next_class ? <>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase text-wine">{data.next_class.title}</h2>
                <p className="text-sm text-muted">{fmtDate(data.next_class.held_on)} · 6:30 AM – 12:00 PM{data.next_class.minister ? ` · ${data.next_class.minister}` : ""}</p>
                <Link href="/dashboard/classes" className="btn-primary mt-4">Go to classes</Link>
              </> : <p className="mt-2 text-muted">The next class will be announced soon.</p>}
            </div>
            <div className="card">
              <p className="text-xs font-semibold uppercase tracking-widest text-flame">Today&apos;s covenant time</p>
              {data.today_devotional ? <>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase text-wine">{data.today_devotional.title}</h2>
                <p className="text-sm text-muted">{data.today_devotional.scripture}</p>
                <Link href={`/dashboard/devotional/${data.today_devotional.id}`} className={data.devotional_done_today ? "btn-ghost mt-4" : "btn-gold mt-4"}>
                  {data.devotional_done_today ? "Completed ✓ — read again" : "Open today's devotional"}</Link>
              </> : <p className="mt-2 text-muted">Today&apos;s devotional hasn&apos;t been posted yet.</p>}
            </div>
          </div>
          <ReasonsCard />
          <InsightCard />
          {on("profile_photos") && <Photos onChange={refresh} />}
          <GetInvolved data={involvement.data ?? {}} reload={() => { involvement.reload(); refresh(); }} />
        </div>
        <div className="space-y-6">
          <CampCard />
          <EngagementCard />
          {on("covenant_poll") && <CovenantPollCard />}
          <AttendanceCard />
          <LatestMessages />
          <ReferralCard href="/dashboard/referrals" />
          <GroupCard />
          <div id="accountability" className="scroll-mt-24"><MyAccountability ag={acc.data?.members ? acc.data : null} /></div>
          {on("birthdays") && <GroupBirthdays />}
          <JuniorCard items={juniors.data ?? []} />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Profile header */

function ProfileHeader({ onChange }: { onChange: () => Promise<void> }) {
  const { user } = useAuth();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editBio, setEditBio] = useState(false);
  const [bio, setBio] = useState(user?.bio ?? "");
  const [occupation, setOccupation] = useState(user?.occupation ?? "");
  const [church, setChurch] = useState(user?.church ?? "");
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp ?? "");
  const [dob, setDob] = useState(user?.date_of_birth?.slice(0, 10) ?? "");
  if (!user) return null;

  async function pick(f: File | undefined) {
    if (!f) return; setErr(null); setBusy(true);
    const fd = new FormData(); fd.append("avatar", f);
    try { await upload("/me/avatar", fd); await onChange(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  const badges: [string, string][] = [];
  if (user.status === "fellow") badges.push([`Ruach Fellow${user.graduated_year ? ` · ${user.graduated_year}` : ""}`, "bg-gold text-ink"]);
  if (user.teams?.includes("seraph")) badges.push(["Ruach Seraph", "bg-flame text-white"]);
  if (user.teams?.includes("volunteer")) badges.push(["Ruach Volunteer", "bg-cross text-white"]);
  if (user.is_returning) badges.push([`Returning · since ${user.first_attended_year}`, "bg-white/15 text-cream"]);

  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
      <div className="relative h-36 bg-gradient-to-br from-wine-dark via-wine to-wine-dark md:h-44">
        <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-flame/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-32 w-32 rounded-full bg-gold/20 blur-3xl" />
        <img src="/brand/logo.png" alt="" className="absolute right-6 top-1/2 hidden h-28 w-28 -translate-y-1/2 opacity-25 md:block" />
        <div className="absolute left-6 top-5 flex flex-wrap gap-2 md:left-48">
          {badges.map(([t, c]) => <span key={t} className={`badge ${c}`}>{t}</span>)}
        </div>
      </div>
      <div className="relative px-6 pb-6 md:flex md:items-end md:gap-6">
        <div className="relative -mt-16 w-fit">
          <Avatar name={user.name} url={user.avatar_url} size={136} className="ring-4 ring-white shadow-lg" />
          <button onClick={() => file.current?.click()} disabled={busy} aria-label="Change profile picture"
            className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full bg-gold text-lg shadow ring-2 ring-white hover:bg-gold-light">
            {busy ? "…" : "📷"}</button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
        <div className="mt-3 min-w-0 flex-1">
          <h1 className="text-3xl font-bold uppercase text-wine md:text-4xl">{user.name}</h1>
          <p className="text-sm text-muted">
            {[user.matric_no, user.cohort?.name, user.camp?.name, `Level ${user.level}`, user.attendance_mode === "online" ? "Online student" : "Onsite student"].filter(Boolean).join(" · ")}
          </p>
          {!editBio ? (
            <div className="mt-2 max-w-2xl text-sm">
              {(occupation || church) && <p className="font-semibold text-ink/80">{[occupation && `💼 ${occupation}`, church && `⛪ ${church}`].filter(Boolean).join("   ")}</p>}
              <p className="mt-1">{bio || <span className="text-muted">Add your occupation, church or ministry and a short introduction, so your group can know you.</span>}{" "}
                <button onClick={() => setEditBio(true)} className="font-semibold text-wine hover:underline">Edit profile</button></p>
            </div>
          ) : (
            <form className="mt-3 grid max-w-2xl gap-2 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); await api("/auth/profile", { method: "PATCH", json: { bio, occupation, church, whatsapp: whatsapp || null, date_of_birth: dob || null } }); setEditBio(false); await onChange(); }}>
              <input value={occupation} onChange={(e) => setOccupation(e.target.value)} maxLength={120} className="input" aria-label="Occupation" placeholder="Occupation" />
              <input value={church} onChange={(e) => setChurch(e.target.value)} maxLength={160} className="input" aria-label="Church or ministry" placeholder="Church / ministry" />
              <label className="text-xs text-muted">WhatsApp number (for prayer intentions)<input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={30} className="input mt-1" placeholder={user?.phone ?? "+234…"} /></label>
              <label className="text-xs text-muted">Birthday (celebrated on Saturdays; the year is never shown)<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="input mt-1" /></label>
              <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={600} className="input sm:col-span-2" aria-label="Introduction" placeholder="A short introduction — what God is doing in your life…" />
              <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Save</button><button type="button" onClick={() => setEditBio(false)} className="btn-ghost">Cancel</button></div>
            </form>
          )}
          {err && <div className="mt-2"><Alert>{err}</Alert></div>}
        </div>
        {user.group && (
          <div className="mt-4 shrink-0 rounded-2xl bg-purple-light px-5 py-3 text-center md:mt-0">
            <p className="text-xs uppercase tracking-widest text-muted">Your group</p>
            <p className="font-display text-3xl font-bold text-wine">{user.group.number ? `#${user.group.number}` : user.group.name}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Photos (up to 4) */

function Photos({ onChange }: { onChange: () => Promise<void> }) {
  const { user } = useAuth();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<string | null>(null);
  const photos = user?.photos ?? [];

  async function add(f: File | undefined) {
    if (!f) return; setErr(null); setBusy(0);
    const fd = new FormData(); fd.append("photo", f);
    try { await upload("/me/photos", fd, setBusy); await onChange(); } catch (x) { setErr((x as Error).message); } finally { setBusy(null); if (file.current) file.current.value = ""; }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <div><h2 className="font-display text-xl font-bold uppercase text-wine">My photos</h2><p className="text-sm text-muted">Share up to 4 photos of your Ruach journey.</p></div>
        <span className="text-sm text-muted">{photos.length} / 4</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((p) => (
          <div key={p.id} className="group relative aspect-square overflow-hidden rounded-xl bg-sand">
            <button onClick={() => setView(p.url)} className="h-full w-full" aria-label="View photo"><img src={p.url} alt={p.caption ?? ""} className="h-full w-full object-cover transition group-hover:scale-105" /></button>
            <button onClick={async () => { if (confirm("Remove this photo?")) { await api(`/me/photos/${p.id}`, { method: "DELETE" }); await onChange(); } }}
              className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100">Remove</button>
          </div>
        ))}
        {photos.length < 4 && Array.from({ length: 4 - photos.length }).map((_, i) => (
          <button key={i} onClick={() => file.current?.click()} disabled={busy !== null}
            className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-dashed border-wine/25 text-wine transition hover:border-wine hover:bg-purple-light/40">
            {busy !== null && i === 0 ? <span className="text-sm">{busy}%</span> : <><span className="text-3xl leading-none">＋</span><span className="mt-1 text-xs font-semibold">Add photo</span></>}
          </button>
        ))}
      </div>
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => add(e.target.files?.[0])} />
      {err && <div className="mt-3"><Alert>{err}</Alert></div>}
      {view && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setView(null)}><img src={view} alt="" className="max-h-full max-w-full rounded-xl" /></div>}
    </section>
  );
}

/* ---------------------------------------------------------------- Group */

function GroupCard() {
  const { user } = useAuth();
  if (!user) return null;
  if (!user.group) return (
    <div className="card"><p className="text-xs font-semibold uppercase tracking-widest text-flame">Your group</p>
      <p className="mt-2 text-sm text-muted">You&apos;ll be placed in a group once your registration is confirmed. Your group pastor and assistants will appear here.</p></div>
  );
  const people = [
    ...(user.pastor ? [{ ...user.pastor, role: "Group pastor" }] : []),
    ...(user.group_assistants ?? []).map((a) => ({ ...a, email: "", role: "Assistant" })),
  ];
  return (
    <div className="card">
      <p className="text-xs font-semibold uppercase tracking-widest text-flame">Your group</p>
      <h2 className="mt-1 font-display text-2xl font-bold uppercase text-wine">{user.group.name}</h2>
      <ul className="mt-4 space-y-3">
        {people.length ? people.map((p) => (
          <li key={`${p.role}-${p.id}`} className="flex items-center gap-3">
            <Avatar name={p.name} size={40} />
            <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}</p><p className="text-xs text-muted">{p.role}</p></div>
            {p.phone && <a href={`tel:${p.phone}`} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wine hover:bg-purple-light" aria-label={`Call ${p.name}`}>Call</a>}
            <WhatsAppButton phone={p.phone} text={`Hello ${p.role === "Group pastor" && !/^(pastor|pst|rev|fr|father|bishop|apostle|evang|dr|minister|prophet)\b/i.test(p.name) ? "Pastor " : ""}${p.name}, I am ${user.name}${user.matric_no ? ` (${user.matric_no})` : ""}, a student in ${user.group!.name} of Ruach School of Supernatural Encounters. `} />
          </li>
        )) : <li className="text-sm text-muted">Your group pastor will be announced soon.</li>}
      </ul>
      {people.some((p) => p.phone) && <p className="mt-3 text-xs text-muted">WhatsApp opens with a short introduction already typed. Add your message after it.</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- Ruach Junior */

function JuniorCard({ items }: { items: Junior[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-flame to-orange-600 p-6 text-white shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/80">Ruach Junior · ages 9–20</p>
      <h2 className="mt-1 font-display text-2xl font-bold uppercase">Bring your children</h2>
      <p className="mt-1 text-sm text-white/85">While you are in the main auditorium, your children are trained in the Ruach Junior section by Ruach Junior ministers.</p>
      {items.length > 0 && (
        <ul className="mt-4 space-y-2">
          {items.map((j) => (
            <li key={j.id} className="rounded-xl bg-white/15 px-3 py-2 text-sm">
              <p className="font-semibold">{j.name} <span className="font-normal text-white/80">· {j.age} yrs · {j.matric_no}</span></p>
              <p className="text-xs text-white/80">Ages {j.age_group}{j.school_class ? ` · ${j.school_class}` : ""}{j.minister ? ` · Minister: ${j.minister.name}` : ""}</p>
            </li>
          ))}
        </ul>
      )}
      <Link href="/register/junior" className="btn mt-4 bg-white text-orange-700 hover:bg-cream">{items.length ? "Register another child" : "Register a child"}</Link>
    </div>
  );
}

/* ---------------------------------------------------------------- Get involved */

const STATUS: Record<string, [string, string]> = {
  pending: ["Request received — awaiting review", "bg-gold-light text-ink"],
  accepted: ["Accepted", "bg-green-100 text-green-800"],
  completed: ["Completed", "bg-green-100 text-green-800"],
  declined: ["Not taken forward", "bg-zinc-200 text-zinc-700"],
};

function GetInvolved({ data, reload }: { data: Record<string, Req>; reload: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const { on } = useAuth();
  const all = [
    { type: "seraph", icon: "🎺", title: "Ruach Seraph", text: "Ruach music ministers — singers and instrumentalists who lead worship.", cta: "Indicate interest" },
    { type: "volunteer", icon: "🤝", title: "Ruach Volunteer", text: "Join the Ruach workforce: ushering, protocol, media, technical, prayer and more.", cta: "Volunteer" },
    { type: "baptism", icon: "💧", title: "Water baptism", text: "Baptism holds after Alpha Camp. Let us know you would like to be baptized.", cta: "I want to be baptized" },
    { type: "minister", icon: "🔥", title: "Ruach minister", text: "Called to serve as a group pastor, assistant or Ruach Junior minister? Apply here. Every Ruach minister was first a Ruach student.", cta: "Apply" },
  ];
  const cards = all.filter((c) => on(c.type === "minister" ? "minister_applications" : c.type));
  if (!cards.length) return null;
  return (
    <section id="get-involved" className="card scroll-mt-24">
      <h2 className="font-display text-xl font-bold uppercase text-wine">Get involved</h2>
      <p className="text-sm text-muted">Serve in the Ruach workforce, or take your next step of obedience.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {cards.map((c) => {
          const req = data[c.type];
          return (
            <div key={c.type} className="flex flex-col rounded-2xl border border-ink/10 p-5">
              <span className="text-3xl">{c.icon}</span>
              <h3 className="mt-2 font-display text-lg font-bold uppercase text-wine">{c.title}</h3>
              <p className="mt-1 flex-1 text-sm text-muted">{c.text}</p>
              {req ? (
                <div className="mt-3 space-y-2">
                  <span className={`badge ${STATUS[req.status][1]}`}>{STATUS[req.status][0]}</span>
                  {req.admin_note && <p className="text-xs text-muted">Note: {req.admin_note}</p>}
                  {req.status === "pending" && <div className="flex gap-3 text-xs">
                    <button onClick={() => setOpen(c.type)} className="font-semibold text-wine hover:underline">Edit</button>
                    <button onClick={async () => { if (confirm("Withdraw this request?")) { await api(`/me/involvement/${c.type}`, { method: "DELETE" }); reload(); } }} className="text-red-700 hover:underline">Withdraw</button>
                  </div>}
                  {req.status === "declined" && <button onClick={() => setOpen(c.type)} className="text-xs font-semibold text-wine hover:underline">Apply again</button>}
                </div>
              ) : <button onClick={() => setOpen(c.type)} className="btn-primary mt-4 w-full">{c.cta}</button>}
            </div>
          );
        })}
      </div>
      {open && <InvolvementForm type={open} existing={data[open]} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }} />}
    </section>
  );
}

const VOLUNTEER_AREAS = ["Ushering", "Protocol", "Media & photography", "Technical & sound", "Prayer", "Sanctuary keeping", "Welfare & hospitality", "Ruach Junior (children)", "Registration & admin", "Follow-up"];

function InvolvementForm({ type, existing, onClose, onSaved }: { type: string; existing?: Req; onClose: () => void; onSaved: () => void }) {
  const d = (existing?.details ?? {}) as Record<string, string | string[]>;
  const [area, setArea] = useState((d.area as string) ?? "singing");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(null); setBusy(true);
    const fd = new FormData(e.currentTarget);
    const json: Record<string, unknown> = Object.fromEntries(fd);
    if (type === "volunteer") json.areas = fd.getAll("areas");
    try { await api(`/me/involvement/${type}`, { method: "PUT", json }); onSaved(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  const title = { seraph: "Join Ruach Seraph", volunteer: "Join Ruach Volunteers", baptism: "Request water baptism", minister: "Apply to be a Ruach minister" }[type];
  return (
    <Modal title={title ?? ""} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {type === "seraph" && <>
          <p className="text-sm text-muted">Ruach Seraph are Ruach music ministers. Tell us how you minister in music.</p>
          <div className="grid grid-cols-3 gap-2">
            {[["singing", "🎤 Singing"], ["instrument", "🎹 Instrument"], ["both", "🎶 Both"]].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center justify-center rounded-xl border border-ink/15 p-3 text-sm font-semibold has-[:checked]:border-wine has-[:checked]:bg-purple-light">
                <input type="radio" name="area" value={v} checked={area === v} onChange={() => setArea(v)} className="sr-only" />{l}</label>
            ))}
          </div>
          {area !== "instrument" && <div><label className="label" htmlFor="voice_part">Voice part</label>
            <select id="voice_part" name="voice_part" defaultValue={(d.voice_part as string) ?? ""} className="input"><option value="">Not sure</option>{["Soprano", "Alto", "Tenor", "Bass"].map((v) => <option key={v}>{v}</option>)}</select></div>}
          {area !== "singing" && <div><label className="label" htmlFor="instruments">Instrument(s) you play *</label>
            <input id="instruments" name="instruments" required defaultValue={(d.instruments as string) ?? ""} placeholder="e.g. Keyboard, drums, bass guitar, saxophone" className="input" /></div>}
          <div><label className="label" htmlFor="experience">Experience</label>
            <textarea id="experience" name="experience" rows={3} defaultValue={(d.experience as string) ?? ""} placeholder="Where have you ministered? For how long?" className="input" /></div>
        </>}
        {type === "volunteer" && <>
          <p className="text-sm text-muted">Where would you like to serve? Choose one or more.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {VOLUNTEER_AREAS.map((a) => (
              <label key={a} className="flex items-center gap-2 rounded-lg border border-ink/10 px-3 py-2 text-sm has-[:checked]:border-wine has-[:checked]:bg-purple-light">
                <input type="checkbox" name="areas" value={a} defaultChecked={(d.areas as string[] | undefined)?.includes(a)} className="accent-wine" />{a}</label>
            ))}
          </div>
          <div><label className="label" htmlFor="availability">Availability</label><input id="availability" name="availability" defaultValue={(d.availability as string) ?? ""} placeholder="e.g. Every Saturday from 6:00 AM" className="input" /></div>
          <div><label className="label" htmlFor="skills">Skills or experience</label><textarea id="skills" name="skills" rows={2} defaultValue={(d.skills as string) ?? ""} className="input" /></div>
        </>}
        {type === "baptism" && <>
          <p className="rounded-xl bg-purple-light p-3 text-sm">Water baptism holds <strong>after Alpha Camp</strong>. The office will contact you with the date and preparation class.</p>
          <div><label className="label" htmlFor="previously_baptized">Have you been baptized before?</label>
            <select id="previously_baptized" name="previously_baptized" required defaultValue={(d.previously_baptized as string) ?? "never"} className="input">
              <option value="never">No, never</option><option value="infant">Yes, as an infant (sprinkling)</option><option value="other">Yes, in another way</option></select></div>
          <div><label className="label" htmlFor="note">Anything you&apos;d like us to know?</label><textarea id="note" name="note" rows={3} defaultValue={(d.note as string) ?? ""} className="input" /></div>
        </>}
        {type === "minister" && <>
          <p className="rounded-xl bg-purple-light p-3 text-sm">Ruach ministers serve as group pastors, assistants and Ruach Junior ministers. Every Ruach minister must first have been a Ruach student. The office will pray over your application and contact you.</p>
          <div><label className="label" htmlFor="m-role">I would like to serve as</label>
            <select id="m-role" name="role" required defaultValue={(d.role as string) ?? "assistant"} className="input">
              <option value="assistant">Assistant group pastor</option><option value="group_pastor">Group pastor</option><option value="junior_minister">Ruach Junior minister (children 9–20)</option><option value="any">Wherever I am needed</option></select></div>
          <div><label className="label" htmlFor="m-calling">Tell us about your calling</label><textarea id="m-calling" name="calling" rows={4} minLength={20} required defaultValue={(d.calling as string) ?? ""} className="input" placeholder="How has God been leading you to serve?" /></div>
          <div><label className="label" htmlFor="m-exp">Ministry experience</label><textarea id="m-exp" name="ministry_experience" rows={3} defaultValue={(d.ministry_experience as string) ?? ""} className="input" placeholder="Where and how you have served before" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="m-church">Home church</label><input id="m-church" name="church" defaultValue={(d.church as string) ?? ""} className="input" /></div>
            <div><label className="label" htmlFor="m-gifts">Spiritual gifts</label><input id="m-gifts" name="spiritual_gifts" defaultValue={(d.spiritual_gifts as string) ?? ""} className="input" placeholder="e.g. teaching, intercession" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="m-av">Availability</label><input id="m-av" name="availability" required defaultValue={(d.availability as string) ?? ""} className="input" placeholder="e.g. Saturdays and Wednesday evenings" /></div>
            <div><label className="label" htmlFor="m-ref">Referee (pastor or minister)</label><input id="m-ref" name="referee_name" defaultValue={(d.referee_name as string) ?? ""} className="input" /></div>
            <div><label className="label" htmlFor="m-refp">Referee&apos;s phone</label><input id="m-refp" name="referee_phone" defaultValue={(d.referee_phone as string) ?? ""} className="input" /></div>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="agree" value="1" required className="mt-1 accent-wine" />I commit to serve faithfully under the leadership of Ruach School and to keep the students in my care in prayer.</label>
        </>}
        {err && <Alert>{err}</Alert>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : type === "minister" ? "Send application" : "Send request"}</button>
      </form>
    </Modal>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string | number }) {
  return (
    <div className="card flex items-center gap-4">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-light text-2xl">{icon}</span>
      <div><p className="font-display text-3xl font-bold text-wine">{value}</p><p className="text-sm text-muted">{label}</p></div>
    </div>
  );
}
