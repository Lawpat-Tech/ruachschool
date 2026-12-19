"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, upload, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";
import { Avatar } from "./Avatar";
import { type Bday, when } from "./Birthdays";
import { Alert, Empty, Spinner } from "./ui";

type C = { id: number; name: string; slug?: string; description?: string; alumni_only: boolean; members_count: number; joined: boolean };
type Author = { id: number; name: string; country?: string | null; is_fellow: boolean; graduated_year?: number | null; role?: string | null; avatar_url?: string | null; teams?: string[] };
type Mention = { id: number; name: string };
type Comment = { id: number; body: string; user: Author; created_at: string; likes_count: number; liked: boolean; mentions?: Mention[] };
type Post = {
  id: number; body: string; category: string; is_pinned: boolean; created_at: string; image_url: string | null;
  likes_count: number; comments_count: number; liked: boolean; user: Author; comments: Comment[]; mentions?: Mention[];
  celebrants?: { id: number; name: string; day: string; avatar_url?: string | null }[] | null;
};
type Member = Author & { city?: string | null; bio?: string | null; first_attended_year?: number | null };

export const CATEGORIES: Record<string, { label: string; icon: string; tone: string }> = {
  general: { label: "General", icon: "💬", tone: "bg-sand text-ink" },
  testimony: { label: "Testimony", icon: "🙌", tone: "bg-gold-light text-ink" },
  walk: { label: "Walking with God", icon: "🕊️", tone: "bg-purple-light text-wine" },
  encouragement: { label: "Encouragement", icon: "🔥", tone: "bg-orange-100 text-orange-900" },
  meet: { label: "Meet & greet", icon: "👋", tone: "bg-sky-100 text-sky-900" },
};

/** Posted automatically each Saturday; not a type members pick. */
const BIRTHDAY = { label: "Birthday", icon: "🎂", tone: "bg-pink-100 text-pink-900" };

const ago = (d: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h`;
  const days = Math.round(h / 24); if (days < 7) return `${days}d`;
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

function AuthorTag({ a }: { a: Author }) {
  const tags: React.ReactNode[] = [];
  if (a.role && a.role !== "student") tags.push(<span key="m" className="badge bg-wine text-cream">Ruach minister</span>);
  else if (a.is_fellow) tags.push(<span key="f" className="badge bg-gold-light text-ink">Fellow{a.graduated_year ? ` ’${String(a.graduated_year).slice(2)}` : ""}</span>);
  if (a.teams?.includes("seraph")) tags.push(<span key="s" className="badge bg-orange-100 text-orange-900">Seraph</span>);
  if (a.teams?.includes("volunteer")) tags.push(<span key="v" className="badge bg-sky-100 text-sky-900">Volunteer</span>);
  return tags.length ? <>{tags}</> : null;
}

/** Shows the text with @mentions highlighted. */
function Body({ text, mentions, className = "" }: { text: string; mentions?: Mention[]; className?: string }) {
  if (!mentions?.length) return <p className={`whitespace-pre-line ${className}`}>{text}</p>;
  const names = mentions.map((m) => m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const parts = text.split(new RegExp(`(@(?:${names.join("|")}))`, "gi"));
  return <p className={`whitespace-pre-line ${className}`}>{parts.map((p, i) => (i % 2 ? <span key={i} className="rounded bg-purple-light px-1 font-semibold text-wine">{p}</span> : p))}</p>;
}

/**
 * Text box with @mention suggestions from the community's members.
 * Calls onMentions with the people chosen (only those whose @Name is still in the text are sent).
 */
function MentionBox({ community, value, onChange, mentions, onMentions, multiline, ...rest }: {
  community: string | number; value: string; onChange: (v: string) => void; mentions: Mention[]; onMentions: (m: Mention[]) => void; multiline?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [query, setQuery] = useState<{ q: string; at: number } | null>(null);
  const [options, setOptions] = useState<(Author & { avatar_url?: string | null })[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!query) { setOptions([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await api<Paginated<Author>>(`/communities/${community}/members?q=${encodeURIComponent(query.q)}`);
        setOptions(r.data.slice(0, 6)); setActive(0);
      } catch { setOptions([]); }
    }, 180);
    return () => clearTimeout(t);
  }, [query, community]);

  function detect(v: string, caret: number) {
    const before = v.slice(0, caret);
    const m = before.match(/(^|\s)@([^\s@]{0,20}(?: [^\s@]{0,20})?)$/);
    setQuery(m ? { q: m[2], at: caret - m[2].length - 1 } : null);
  }

  function choose(a: Author) {
    if (!query || !ref.current) return;
    const caret = ref.current.selectionStart ?? value.length;
    const next = `${value.slice(0, query.at)}@${a.name} ${value.slice(caret)}`;
    onChange(next);
    if (!mentions.some((m) => m.id === a.id)) onMentions([...mentions, { id: a.id, name: a.name }]);
    setQuery(null);
    const pos = query.at + a.name.length + 2;
    setTimeout(() => { ref.current?.focus(); ref.current?.setSelectionRange(pos, pos); }, 0);
  }

  const props = {
    ref, value, ...rest,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement & HTMLInputElement>) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart ?? e.target.value.length); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (!options.length || !query) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % options.length); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + options.length) % options.length); }
      else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); choose(options[active]); }
      else if (e.key === "Escape") setQuery(null);
    },
    onBlur: () => setTimeout(() => setQuery(null), 150),
  };
  return (
    <div className="relative flex-1">
      {multiline ? <textarea {...props} /> : <input {...props} />}
      {query && options.length > 0 && (
        <ul className="absolute left-0 top-full z-30 mt-1 w-72 overflow-hidden rounded-xl border border-ink/10 bg-white shadow-xl">
          <li className="px-3 py-1.5 text-xs text-muted">Mention someone</li>
          {options.map((o, i) => (
            <li key={o.id}><button type="button" onMouseDown={(e) => { e.preventDefault(); choose(o); }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === active ? "bg-purple-light" : "hover:bg-sand"}`}>
              <Avatar name={o.name} url={o.avatar_url} size={26} /><span className="font-semibold">{o.name}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

const keepMentions = (text: string, ms: Mention[]) => ms.filter((m) => text.toLowerCase().includes(`@${m.name.toLowerCase()}`)).map((m) => m.id);

/* ----------------------------------------------------------------------------- List */

export function CommunityList({ base }: { base: string }) {
  const { data, loading, reload } = useApi<C[]>("/communities");
  if (loading) return <Spinner />;
  const sorted = [...(data ?? [])].sort((a, b) => Number(b.alumni_only) - Number(a.alumni_only));
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Community</h1>
        <p className="text-muted">Fellowship with your intake, and — after graduation — with the <strong>Ruach Fellows</strong>.</p></div>
      {!sorted.length ? <Empty>No communities available to you yet.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">{sorted.map((c) => (
          <div key={c.id} className={c.alumni_only ? "overflow-hidden rounded-2xl bg-wine-dark text-cream shadow-lg md:col-span-2" : "card"}>
            {c.alumni_only ? (
              <div className="relative p-7">
                <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-flame/25 blur-3xl" />
                <span className="badge bg-gold text-ink">For graduates & Ruach ministers</span>
                <h2 className="mt-3 text-4xl font-bold uppercase">{c.name}</h2>
                <p className="mt-2 max-w-2xl text-cream/80">{c.description}</p>
                <p className="mt-2 text-sm text-gold-light">{c.members_count} members</p>
                {c.joined ? <Link href={`${base}/${c.id}`} className="btn-gold mt-5">Enter the Fellows community</Link>
                  : <button className="btn-gold mt-5" onClick={async () => { await api(`/communities/${c.id}/join`, { method: "POST" }); reload(); }}>Join the Fellows</button>}
              </div>
            ) : (<>
              <h2 className="font-display text-2xl font-bold uppercase text-wine">{c.name}</h2>
              <p className="mt-1 text-sm text-muted">{c.description}</p>
              <p className="mt-2 text-xs text-muted">{c.members_count} members</p>
              {c.joined ? <Link href={`${base}/${c.id}`} className="btn-primary mt-4">Open</Link>
                : <button className="btn-ghost mt-4" onClick={async () => { await api(`/communities/${c.id}/join`, { method: "POST" }); reload(); }}>Join community</button>}
            </>)}
          </div>))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------- Feed */

export function CommunityFeed({ id, back }: { id: string; back: string }) {
  const { data: community, error } = useApi<C>(`/communities/${id}`);
  const [tab, setTab] = useState<"feed" | "members" | "birthdays">("feed");
  const { on } = useAuth();
  const [draft, setDraft] = useState<{ body: string; category: string } | null>(null);

  if (error) return <Alert>{error}</Alert>;
  if (!community) return <Spinner />;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={back} className="text-sm text-wine">← Communities</Link>
      <header className={`overflow-hidden rounded-2xl p-6 ${community.alumni_only ? "bg-wine-dark text-cream" : "bg-white shadow-sm"}`}>
        <h1 className={`text-3xl font-bold uppercase ${community.alumni_only ? "" : "text-wine"}`}>{community.name}</h1>
        <p className={`mt-1 text-sm ${community.alumni_only ? "text-cream/75" : "text-muted"}`}>{community.description}</p>
        <div className="mt-4 flex gap-2">
          {(["feed", "members", ...(on("birthdays") ? ["birthdays" as const] : [])] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === t
              ? (community.alumni_only ? "bg-gold text-ink" : "bg-wine text-cream")
              : (community.alumni_only ? "bg-white/10 text-cream" : "bg-sand text-ink")}`}>
              {t === "feed" ? "Feed" : t === "birthdays" ? "🎂 Birthdays" : `Members · ${community.members_count}`}
            </button>))}
        </div>
      </header>
      {tab === "birthdays" ? <CommunityBirthdays id={id} onBless={(b) => { setDraft({ body: `Happy birthday @${b.name}! 🎂 `, category: "encouragement" }); setTab("feed"); }} />
        : tab === "feed"
        ? <Feed id={id} draft={draft} clearDraft={() => setDraft(null)} />
        : <Members id={id} onGreet={(m) => { setDraft({ body: `Hello ${m.name.split(" ")[0]}! 👋 `, category: "meet" }); setTab("feed"); }} />}
    </div>
  );
}

function Feed({ id, draft, clearDraft }: { id: string; draft: { body: string; category: string } | null; clearDraft: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [incoming, setIncoming] = useState<Post[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const postsRef = useRef<Post[]>([]);
  postsRef.current = posts;

  const load = useCallback(async (p: number, cat: string) => {
    setLoading(true);
    try {
      const r = await api<Paginated<Post>>(`/communities/${id}/posts?page=${p}${cat ? `&category=${cat}` : ""}`);
      setPosts((prev) => (p === 1 ? r.data : [...prev, ...r.data.filter((x) => !prev.some((y) => y.id === x.id))]));
      setPage(p); setLastPage(r.last_page);
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { setIncoming([]); load(1, category); }, [load, category]);

  // A shared link (?post=ID) brings that post to the top and highlights it.
  useEffect(() => {
    const pid = Number(new URLSearchParams(window.location.search).get("post"));
    if (!pid) return;
    api<Post>(`/posts/${pid}`).then((p) => {
      setPosts((prev) => [p, ...prev.filter((x) => x.id !== p.id)]); setHighlight(p.id);
      setTimeout(() => setHighlight(null), 4000);
    }).catch(() => {});
  }, []);

  // Live updates without a live connection (works on shared hosting): new posts every 5s, likes/comments every 12s.
  useEffect(() => {
    const t1 = setInterval(async () => {
      if (document.hidden) return;
      const maxId = Math.max(0, ...postsRef.current.map((p) => p.id)); // 0 = empty feed: pick up the first post too
      try {
        const r = await api<{ data: Post[] }>(`/communities/${id}/posts?after=${maxId}${category ? `&category=${category}` : ""}`);
        if (r.data.length) setIncoming((prev) => [...r.data.filter((n) => !prev.some((x) => x.id === n.id)), ...prev]);
      } catch {}
    }, 5000);
    const t2 = setInterval(async () => {
      if (document.hidden || !postsRef.current.length) return;
      try {
        const ids = postsRef.current.slice(0, 40).map((p) => p.id).join(",");
        const c = await api<Record<string, { likes_count: number; comments_count: number }>>(`/communities/${id}/counters?ids=${ids}`);
        const changed = postsRef.current.filter((p) => c[p.id] && c[p.id].comments_count > p.comments.length);
        setPosts((prev) => prev.map((p) => (c[p.id] ? { ...p, likes_count: c[p.id].likes_count, comments_count: c[p.id].comments_count } : p)));
        for (const p of changed.slice(0, 5)) {
          const fresh = await api<Post>(`/posts/${p.id}`);
          setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, comments: fresh.comments, comments_count: fresh.comments_count } : x)));
        }
      } catch {}
    }, 12000);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [id, category]);

  const update = (pid: number, fn: (p: Post) => Post) => setPosts((prev) => prev.map((p) => (p.id === pid ? fn(p) : p)));

  return (
    <div className="space-y-5">
      <Composer id={id} draft={draft} clearDraft={clearDraft} onPosted={(p) => setPosts((prev) => [p, ...prev])} />

      <div className="flex gap-2 overflow-x-auto pb-1">
        <Chip on={category === ""} onClick={() => setCategory("")}>All</Chip>
        {Object.entries(CATEGORIES).map(([k, c]) => <Chip key={k} on={category === k} onClick={() => setCategory(k)}>{c.icon} {c.label}</Chip>)}
        <Chip on={category === "birthday"} onClick={() => setCategory("birthday")}>{BIRTHDAY.icon} Birthdays</Chip>
      </div>

      {incoming.length > 0 && (
        <button onClick={() => { setPosts((prev) => [...incoming.filter((n) => !prev.some((x) => x.id === n.id)), ...prev]); setIncoming([]); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          className="sticky top-20 z-10 mx-auto block rounded-full bg-wine px-5 py-2 text-sm font-semibold text-cream shadow-lg">
          ↑ {incoming.length} new post{incoming.length === 1 ? "" : "s"}
        </button>
      )}

      {loading && !posts.length ? <Spinner /> : !posts.length ? <Empty>No posts here yet. Be the first to share!</Empty>
        : posts.map((p) => <PostCard key={p.id} community={id} post={p} highlight={highlight === p.id} update={(fn) => update(p.id, fn)} remove={() => setPosts((prev) => prev.filter((x) => x.id !== p.id))} />)}

      {page < lastPage && <button className="btn-ghost w-full" disabled={loading} onClick={() => load(page + 1, category)}>{loading ? "Loading…" : "Load more"}</button>}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${on ? "border-wine bg-wine text-cream" : "border-ink/15 bg-white text-ink hover:border-wine"}`}>{children}</button>;
}

function Composer({ id, draft, clearDraft, onPosted }: { id: string; draft: { body: string; category: string } | null; clearDraft: () => void; onPosted: (p: Post) => void }) {
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [category, setCategory] = useState("general");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!draft) return;
    setBody(draft.body); setCategory(draft.category); clearDraft();
    setTimeout(() => (document.querySelector('[aria-label="New post"]') as HTMLTextAreaElement | null)?.focus(), 50);
  }, [draft, clearDraft]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!body.trim()) return;
    setErr(null); setBusy(true); setPct(0);
    const fd = new FormData(); fd.append("body", body); fd.append("category", category); if (file) fd.append("image", file);
    keepMentions(body, mentions).forEach((m) => fd.append("mentions[]", String(m)));
    try {
      const p = await upload<Post>(`/communities/${id}/posts`, fd, setPct);
      onPosted(p); setBody(""); setMentions([]); setFile(null); setCategory("general");
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <div className="flex gap-3">
        {user && <Avatar name={user.name} url={user.avatar_url} />}
        <MentionBox community={id} multiline value={body} onChange={setBody} mentions={mentions} onMentions={setMentions} rows={3} maxLength={5000}
          placeholder="Share a testimony, what walking with God means to you, or a word of encouragement… Type @ to mention someone." className="input w-full" aria-label="New post" />
      </div>
      {file && <p className="text-xs text-muted">📷 {file.name} <button type="button" onClick={() => setFile(null)} className="text-red-700">Remove</button></p>}
      {busy && file && <div className="h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full bg-wine transition-all" style={{ width: `${pct}%` }} /></div>}
      {err && <Alert>{err}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input w-auto py-1.5 text-sm" aria-label="Post type">
            {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.icon} {c.label}</option>)}
          </select>
          <label className="cursor-pointer rounded-full border border-ink/15 px-3 py-1.5 text-sm hover:border-wine">📷 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        </div>
        <button className="btn-primary" disabled={busy || !body.trim()}>{busy ? "Posting…" : "Post"}</button>
      </div>
    </form>
  );
}

function PostCard({ community, post: p, highlight, update, remove }: { community: string; post: Post; highlight: boolean; update: (fn: (p: Post) => Post) => void; remove: () => void }) {
  const { user, can } = useAuth();
  const mod = can("community.moderate");
  const [open, setOpen] = useState(p.comments.length > 0 && p.comments.length <= 3);
  const [comment, setComment] = useState("");
  const [cMentions, setCMentions] = useState<Mention[]>([]);
  const [shared, setShared] = useState(false);
  const [pop, setPop] = useState(false);
  const cat = p.category === "birthday" ? BIRTHDAY : CATEGORIES[p.category] ?? CATEGORIES.general;

  async function like() {
    const was = p.liked;
    update((x) => ({ ...x, liked: !was, likes_count: x.likes_count + (was ? -1 : 1) }));
    if (!was) { setPop(true); setTimeout(() => setPop(false), 300); }
    try { const r = await api<{ liked: boolean; likes_count: number }>(`/posts/${p.id}/like`, { method: "POST" }); update((x) => ({ ...x, ...r })); }
    catch { update((x) => ({ ...x, liked: was, likes_count: x.likes_count + (was ? 1 : -1) })); }
  }

  async function sendComment(e: React.FormEvent) {
    e.preventDefault(); const b = comment.trim(); if (!b || !user) return;
    const temp: Comment = { id: -Date.now(), body: b, created_at: new Date().toISOString(), likes_count: 0, liked: false, mentions: cMentions,
      user: { id: user.id, name: user.name, is_fellow: user.status === "fellow", avatar_url: user.avatar_url } };
    const ids = keepMentions(b, cMentions);
    setComment(""); setCMentions([]); update((x) => ({ ...x, comments: [...x.comments, temp], comments_count: x.comments_count + 1 }));
    try {
      const c = await api<Comment & { comments_count: number }>(`/posts/${p.id}/comments`, { method: "POST", json: { body: b, mentions: ids } });
      update((x) => ({ ...x, comments: x.comments.map((y) => (y.id === temp.id ? c : y)), comments_count: c.comments_count }));
    } catch { update((x) => ({ ...x, comments: x.comments.filter((y) => y.id !== temp.id), comments_count: x.comments_count - 1 })); setComment(b); }
  }

  async function likeComment(c: Comment) {
    const was = c.liked;
    const set = (liked: boolean, n: number) => update((x) => ({ ...x, comments: x.comments.map((y) => (y.id === c.id ? { ...y, liked, likes_count: n } : y)) }));
    set(!was, c.likes_count + (was ? -1 : 1));
    try { const r = await api<{ liked: boolean; likes_count: number }>(`/comments/${c.id}/like`, { method: "POST" }); set(r.liked, r.likes_count); }
    catch { set(was, c.likes_count); }
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}?post=${p.id}`;
    const text = `${p.user.name} on Ruach: "${p.body.slice(0, 120)}${p.body.length > 120 ? "…" : ""}"`;
    try {
      if (navigator.share) await navigator.share({ title: "Ruach School of Supernatural Encounters", text, url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2500); }
    } catch {}
  }

  return (
    <article className={`card space-y-3 transition ${highlight ? "ring-2 ring-gold" : ""} ${p.is_pinned ? "border-l-4 border-gold" : ""}`}>
      <div className="flex items-start gap-3">
        <Avatar name={p.user.name} url={p.user.avatar_url} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{p.user.name}</p><AuthorTag a={p.user} />
            {p.is_pinned && <span className="text-xs text-gold">📌 Pinned</span>}</div>
          <p className="text-xs text-muted">{ago(p.created_at)}{p.user.country ? ` · ${p.user.country}` : ""} · <span className={`badge ${cat.tone} px-2 py-0`}>{cat.icon} {cat.label}</span></p>
        </div>
        <div className="flex gap-3 text-xs">
          {mod && <button className="text-muted hover:text-wine" onClick={async () => { const r = await api<{ is_pinned: boolean }>(`/posts/${p.id}/pin`, { method: "POST" }); update((x) => ({ ...x, ...r })); }}>{p.is_pinned ? "Unpin" : "Pin"}</button>}
          {(mod || p.user.id === user?.id) && <button className="text-red-700" onClick={async () => { if (confirm("Delete this post?")) { await api(`/posts/${p.id}`, { method: "DELETE" }); remove(); } }}>Delete</button>}
        </div>
      </div>

      {p.celebrants?.length ? (
        <div className="rounded-2xl bg-gradient-to-br from-wine via-wine-dark to-flame/80 p-5 text-center text-cream">
          <p className="font-display text-2xl font-bold uppercase tracking-wide">🎉 Happy birthday! 🎉</p>
          <div className="mt-4 flex flex-wrap justify-center gap-5">{p.celebrants.map((c) => (
            <div key={c.id} className="w-28">
              <Avatar name={c.name} url={c.avatar_url} size={96} className="mx-auto ring-4 ring-gold" />
              <p className="mt-2 text-sm font-semibold leading-tight">{c.name}</p><p className="text-xs text-gold">{c.day}</p>
            </div>))}</div>
        </div>) : null}
      <Body text={p.body} mentions={p.mentions} className="text-[15px] leading-relaxed" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.image_url && <img src={p.image_url} alt="" className="max-h-[28rem] w-full rounded-xl object-cover" loading="lazy" />}

      {(p.likes_count > 0 || p.comments_count > 0) && (
        <div className="flex justify-between text-xs text-muted">
          <span>{p.likes_count > 0 && <>❤️ {p.likes_count}</>}</span>
          {p.comments_count > 0 && <button onClick={() => setOpen(!open)} className="hover:underline">{p.comments_count} comment{p.comments_count === 1 ? "" : "s"}</button>}
        </div>
      )}

      <div className="grid grid-cols-3 border-y border-ink/5 py-1 text-sm font-semibold text-muted">
        <button onClick={like} aria-pressed={p.liked} className={`flex items-center justify-center gap-1.5 rounded-lg py-2 hover:bg-sand ${p.liked ? "text-flame" : ""}`}>
          <span className={`inline-block transition-transform ${pop ? "scale-150" : ""}`}>{p.liked ? "❤️" : "🤍"}</span> {p.liked ? "Liked" : "Like"}
        </button>
        <button onClick={() => setOpen(true)} className="flex items-center justify-center gap-1.5 rounded-lg py-2 hover:bg-sand">💬 Comment</button>
        <button onClick={share} className="flex items-center justify-center gap-1.5 rounded-lg py-2 hover:bg-sand">{shared ? "✓ Link copied" : "↗ Share"}</button>
      </div>

      {open && (
        <div className="space-y-3">
          {p.comments.map((c) => (
            <div key={c.id} className="flex gap-2">
              <Avatar name={c.user.name} url={c.user.avatar_url} size={30} />
              <div className="min-w-0">
                <div className="rounded-2xl bg-sand px-3.5 py-2">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">{c.user.name} <AuthorTag a={c.user} /></p>
                  <Body text={c.body} mentions={c.mentions} className="text-sm" />
                </div>
                <div className="mt-0.5 flex items-center gap-3 px-2 text-xs text-muted">
                  <span>{c.id < 0 ? "sending…" : ago(c.created_at)}</span>
                  {c.id > 0 && <button onClick={() => likeComment(c)} className={`font-semibold hover:underline ${c.liked ? "text-flame" : ""}`}>{c.liked ? "Liked" : "Like"}</button>}
                  {c.likes_count > 0 && <span>❤️ {c.likes_count}</span>}
                </div>
              </div>
            </div>))}
          <form onSubmit={sendComment} className="flex gap-2">
            {user && <Avatar name={user.name} url={user.avatar_url} size={30} />}
            <MentionBox community={community} value={comment} onChange={setComment} mentions={cMentions} onMentions={setCMentions} maxLength={2000} placeholder="Write a comment… (@ to mention)" className="input w-full rounded-full py-1.5" aria-label="Comment" />
            <button className="btn-primary py-1.5" disabled={!comment.trim()}>Send</button>
          </form>
        </div>
      )}
    </article>
  );
}

/* ----------------------------------------------------------------------------- Members */

function Members({ id, onGreet }: { id: string; onGreet: (m: Member) => void }) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading } = useApi<Paginated<Member>>(`/communities/${id}/members?page=${page}&q=${encodeURIComponent(q)}`);
  return (
    <div className="space-y-4">
      {user && <MyProfile />}
      <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Find people by name, city or country…" className="input" aria-label="Search members" />
      {loading ? <Spinner /> : !data?.data.length ? <Empty>No members found.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2">{data.data.map((m) => (
          <div key={m.id} className="card flex gap-3">
            <Avatar name={m.name} url={m.avatar_url} size={48} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{m.name}</p>
              <div className="mt-0.5"><AuthorTag a={m} /></div>
              <p className="mt-1 text-xs text-muted">{[m.city, m.country].filter(Boolean).join(", ")}</p>
              {m.bio && <p className="mt-1 line-clamp-3 text-sm">{m.bio}</p>}
              {m.id !== user?.id && <button onClick={() => onGreet(m)} className="mt-2 text-sm font-semibold text-wine hover:underline">👋 Say hello</button>}
            </div>
          </div>))}
        </div>
      )}
      {data && data.last_page > 1 && <div className="flex gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}

function MyProfile() {
  const { user } = useAuth();
  const [bio, setBio] = useState(user?.bio ?? "");
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!user) return null;
  return (
    <div className="card bg-purple-light/60">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm"><strong>Your introduction</strong> — tell others who you are{user.graduated_year ? ` (Fellow, class of ${user.graduated_year})` : ""}.</p>
        {!editing && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-wine hover:underline">{bio ? "Edit" : "Add"}</button>}
      </div>
      {!editing ? (bio ? <p className="mt-2 text-sm">{bio}</p> : null) : (
        <form className="mt-3 space-y-2" onSubmit={async (e) => { e.preventDefault(); await api("/auth/profile", { method: "PATCH", json: { bio } }); setEditing(false); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={600} rows={3} className="input" aria-label="Your introduction" placeholder="Your city, your church, what God is doing in your life…" />
          <button className="btn-primary py-1.5">Save</button>
        </form>
      )}
      {saved && <p className="mt-1 text-xs text-green-700">Saved.</p>}
    </div>
  );
}

/* ----------------------------------------------------------------------------- Birthdays */

function CommunityBirthdays({ id, onBless }: { id: string; onBless: (b: Bday) => void }) {
  const { data, loading } = useApi<Bday[]>(`/communities/${id}/birthdays?days=45`);
  const { can } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);
  if (loading) return <Spinner />;
  const items = data ?? [];
  return (
    <div className="space-y-4">
      <div className="card">
        <p className="text-sm text-muted">Birthdays are celebrated every Saturday. The week&apos;s celebrants are posted in the feed with their pictures, so everyone can bless them.</p>
        {can("community.moderate") && <button onClick={async () => { try { await api(`/communities/${id}/birthdays/celebrate`, { method: "POST" }); setMsg("This week's celebration is posted in the feed."); } catch (e) { setMsg((e as Error).message); } }}
          className="btn-ghost mt-3">Post this week&apos;s celebration now</button>}
        {msg && <p className="mt-2 text-sm text-wine">{msg}</p>}
      </div>
      {!items.length ? <Empty>No birthdays in the next 45 days.</Empty> : (
        <ul className="card divide-y divide-ink/5 p-0">{items.map((b) => (
          <li key={b.id} className={`flex items-center gap-3 px-5 py-3 ${b.is_today ? "bg-gold-light/50" : ""}`}>
            <Avatar name={b.name} url={b.avatar_url} size={44} />
            <div className="min-w-0 flex-1"><p className="font-semibold">{b.name}</p><p className="text-xs text-muted">{b.day}{b.occupation ? ` · ${b.occupation}` : ""}</p></div>
            <span className={`text-sm font-semibold ${b.is_today ? "text-flame" : "text-wine"}`}>{when(b)}</span>
            <button onClick={() => onBless(b)} className="rounded-full bg-wine px-3 py-1 text-xs font-semibold text-cream">Bless 🎂</button>
          </li>))}</ul>
      )}
    </div>
  );
}
