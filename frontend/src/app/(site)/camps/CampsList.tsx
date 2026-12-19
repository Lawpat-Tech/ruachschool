"use client";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";

type Camp = { id: number; name: string; position: number; month: number | null; description: string | null };

export default function CampsList() {
  const [camps, setCamps] = useState<Camp[]>([]);
  useEffect(() => {
    fetch(`${API_URL}/info`, { headers: { Accept: "application/json" } })
      .then((r) => r.json()).then((d) => setCamps(d.camps ?? [])).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-5 py-16">
      <h1 className="text-5xl font-bold uppercase text-wine">The Camps</h1>
      <p className="mt-4 text-muted">Six months of Saturday classes, marked by three camps held during the programme. Each camp builds on the last, and your level grows as you progress, unlocking deeper audio messages.</p>
      <div className="mt-10 space-y-6">
        {camps.map((c) => (
          <div key={c.id} className="card flex gap-6">
            <span className="font-serif text-6xl leading-none text-gold">{["I", "II", "III", "IV"][c.position - 1] ?? c.position}</span>
            <div><p className="text-xs font-semibold uppercase tracking-widest text-flame">{c.month ? `Month ${c.month} of 6` : "Date to be announced"}</p><h2 className="text-3xl font-bold uppercase text-wine">{c.name}</h2><p className="mt-2 text-muted">{c.description}</p></div>
          </div>
        ))}
        {!camps.length && <p className="text-muted">Camp details will appear here soon.</p>}
      </div>
    </div>
  );
}
