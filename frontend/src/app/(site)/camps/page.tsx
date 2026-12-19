import { API_URL } from "@/lib/api";

export const metadata = { title: "The Camps" };
export const revalidate = 300;

type Camp = { id: number; name: string; position: number; month: number | null; description: string | null };

export default async function Camps() {
  let camps: Camp[] = [];
  try { camps = (await (await fetch(`${API_URL}/info`, { next: { revalidate: 300 } })).json()).camps ?? []; } catch {}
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
        {!camps.length && <p className="text-muted">Camp details will appear here once the server is running.</p>}
      </div>
    </div>
  );
}
