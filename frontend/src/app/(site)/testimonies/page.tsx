"use client";
import { useState } from "react";
import { Empty, Player, Spinner, type Playback } from "@/components/ui";
import { fmtDate, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type T = { id: number; name: string; location?: string; type: "article" | "video"; title: string; body?: string; is_featured: boolean; created_at: string; video?: Playback };

export default function Testimonies() {
  const [type, setType] = useState<"" | "article" | "video">("");
  const [page, setPage] = useState(1);
  const { data, loading } = useApi<Paginated<T>>(`/testimonies?page=${page}${type ? `&type=${type}` : ""}`);
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="text-5xl font-bold uppercase text-wine">Testimonies</h1>
      <p className="mt-3 text-muted">What God is doing in the lives of Ruach students.</p>
      <div className="mt-8 flex gap-2">
        {([["", "All"], ["article", "Written"], ["video", "Video"]] as const).map(([v, l]) => (
          <button key={v} onClick={() => { setType(v); setPage(1); }} className={type === v ? "btn-primary" : "btn-ghost"}>{l}</button>
        ))}
      </div>
      {loading ? <Spinner /> : !data?.data.length ? <div className="mt-8"><Empty>No testimonies yet.</Empty></div> : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {data.data.map((t) => (
            <article key={t.id} className="card">
              {t.is_featured && <span className="badge mb-3 bg-gold-light text-ink">Featured</span>}
              {t.type === "video" && t.video && <div className="mb-4"><Player playback={t.video} /></div>}
              <h2 className="text-2xl font-semibold text-wine">{t.title}</h2>
              <p className="mt-1 text-xs text-muted">{t.name}{t.location ? ` · ${t.location}` : ""} · {fmtDate(t.created_at)}</p>
              {t.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{t.body}</p>}
            </article>
          ))}
        </div>
      )}
      {data && data.last_page > 1 && (
        <div className="mt-8 flex justify-center gap-3">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn-ghost" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
