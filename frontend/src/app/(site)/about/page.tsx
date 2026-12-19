import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "About" };

const pillars = [
  ["Supernatural Encounters", "Meeting the Person of Jesus Christ and the presence of the Holy Spirit in worship, the Word and prayer."],
  ["Divine Transformation", "Yielding to the Spirit's process so that character, mind and walk with God are renewed."],
  ["Power Impartation", "Receiving the mantle and the power of the Spirit through ministry and the laying on of hands."],
  ["Manifest Dominion", "Demonstrating the Kingdom with authority in every sphere of life."],
];

export default function About() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-wine-dark py-24 text-cream">
        <Image src="/images/live/devotion.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-wine-dark/85" />
        <div className="mx-auto max-w-4xl px-5 text-center">
          <Image src="/brand/logo-192.png" alt="" width={80} height={80} className="mx-auto" />
          <h1 className="mt-6 text-5xl font-bold uppercase md:text-6xl">About Ruach School</h1>
          <p className="mt-3 font-display text-lg uppercase tracking-[0.25em] text-gold">of Supernatural Encounters</p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-5 py-20">
        <div className="space-y-5 text-lg leading-relaxed text-ink/85">
          <p><em>Ruach</em> is the Hebrew word for the Spirit, wind and breath of God. Ruach School of Supernatural Encounters is a place where you encounter Christ, submit yourself for transformation and prepare yourself to receive the mantle and power to dominate.</p>
        </div>
        <h2 className="mt-14 text-3xl font-bold uppercase text-wine">What we stand for</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {pillars.map(([t, d], i) => (
            <div key={t} className="card"><p className="font-display text-3xl font-bold text-gold">0{i + 1}</p><h3 className="mt-1 text-xl font-bold uppercase text-wine">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></div>
          ))}
        </div>
        <h2 className="mt-14 text-3xl font-bold uppercase text-wine">The programme</h2>
        <ul className="mt-5 list-disc space-y-2 pl-6 text-ink/85">
          <li>Six months, with three camps along the way: <strong>Alpha Camp</strong> (month 3), <strong>Kratos Camp</strong> (month 5) and <strong>Camp 3</strong>.</li>
          <li>Classes, revelation in the Word and prayer every <strong>Saturday, 6:30 AM – 12:00 PM</strong>.</li>
          <li>Ministered by God&apos;s Servant <strong>Fr. Patrick-Grace Henry</strong>.</li>
          <li>Open to onsite and online students from every continent.</li>
          <li>A daily devotional helps you connect with God and follow the process during your covenant time.</li>
        </ul>
        <h2 className="mt-14 text-3xl font-bold uppercase text-wine">Registration</h2>
        <p className="mt-4 text-ink/85">Everyone registers with a token of ₦10,000 for administration: files, ID card, printing of forms and other essential needs. Pay online with Paystack or by bank transfer.</p>
        <Link href="/register" className="btn-primary mt-10">Apply now</Link>
      </div>
    </>
  );
}
