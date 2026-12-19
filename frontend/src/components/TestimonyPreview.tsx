"use client";
import Link from "next/link";
import type { Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type T = { id: number; name: string; location?: string; type: "article" | "video"; title: string; body?: string };

/** Shows the latest approved testimonies. Never shows made-up ones: empty state invites students to share. */
export default function TestimonyPreview() {
  const { data, loading } = useApi<Paginated<T>>("/testimonies");
  const items = data?.data.slice(0, 3) ?? [];

  if (loading) return <div className="mt-12 grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-white/10" />)}</div>;

  if (!items.length)
    return (
      <div className="mt-12 rounded-2xl border border-cream/15 bg-white/5 p-10 text-center backdrop-blur">
        <p className="font-display text-2xl font-semibold uppercase">Testimonies are coming in</p>
        <p className="mx-auto mt-2 max-w-lg text-cream/75">Students share what God has done through Ruach from their dashboards. Approved testimonies appear here.</p>
        <Link href="/login" className="btn-gold mt-6">Share your testimony</Link>
      </div>
    );

  return (
    <div className="mt-12 grid gap-6 md:grid-cols-3">
      {items.map((t) => (
        <figure key={t.id} className="flex flex-col rounded-2xl bg-white p-7 text-ink shadow-xl">
          <span className="font-serif text-6xl leading-none text-gold" aria-hidden>&ldquo;</span>
          <h3 className="text-xl font-bold uppercase text-wine">{t.title}</h3>
          <blockquote className="mt-3 line-clamp-5 flex-1 text-sm leading-relaxed text-muted">{t.body ?? (t.type === "video" ? "Watch the video testimony." : "")}</blockquote>
          <figcaption className="mt-5 border-t border-ink/10 pt-4 text-sm font-semibold">{t.name}{t.location && <span className="font-normal text-muted"> · {t.location}</span>}</figcaption>
        </figure>
      ))}
    </div>
  );
}
