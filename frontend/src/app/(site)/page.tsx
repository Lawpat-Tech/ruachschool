import Image from "next/image";
import Link from "next/link";
import TestimonyPreview from "@/components/TestimonyPreview";

const pillars = [
  {
    n: "01", title: "Supernatural Encounters", img: "/images/live/surrender.jpg",
    text: "Come face to face with the Person of Jesus Christ. Every Saturday is an altar where heaven meets earth through worship, the Word and prayer.",
  },
  {
    n: "02", title: "Divine Transformation", img: "/images/live/prayer-joy.jpg",
    text: "Submit yourself to the Holy Spirit's process. Character, mindset and walk with God are reshaped, week by week, through teaching and daily covenant time.",
  },
  {
    n: "03", title: "Power Impartation", img: "/images/live/impartation.jpg",
    text: "Receive the mantle. Through the laying on of hands and the ministry of the Spirit, students are prepared to carry the fire and power of God.",
  },
  {
    n: "04", title: "Manifest Dominion", img: "/images/live/minister-praise.jpg",
    text: "Rise and reign. Graduates go out to demonstrate the Kingdom with authority — in their homes, ministries, workplaces and nations.",
  },
];

const moments: { src: string; alt: string; span?: string; pos?: string }[] = [
  { src: "/images/live/minister-sunday.jpg", alt: "Fr. Patrick-Grace Henry ministering", span: "row-span-2", pos: "top" },
  { src: "/images/live/thanksgiving.jpg", alt: "Worship on the Goshen stage", span: "col-span-2" },
  { src: "/images/live/seraph.jpg", alt: "A Seraph leading worship", pos: "top" },
  { src: "/images/live/crying-out.jpg", alt: "A worshipper crying out to God", pos: "top" },
  { src: "/images/live/blessing.jpg", alt: "Fr. Patrick-Grace Henry greeting a member", pos: "top" },
  { src: "/images/live/listening.jpg", alt: "A man lost in worship", span: "row-span-2", pos: "top" },
  { src: "/images/live/devotion.jpg", alt: "A man in prayer", span: "row-span-2", pos: "top" },
  { src: "/images/live/choir.jpg", alt: "The choir in worship", span: "col-span-2" },
];

const camps = [
  { name: "Alpha Camp", months: "Month 3", text: "Encounter Christ, consecrate your life and build the altar of daily covenant time with God." },
  { name: "Kratos Camp", months: "Month 5", text: "Kratos — dominion power. A season of submission, transformation and growing spiritual authority." },
  { name: "Camp 3", months: "Date to be announced", text: "The mantle. Impartation, commissioning and preparation to walk in manifest dominion." },
];

const benefits = [
  { t: "Live Saturday classes", d: "Classes, revelation in the Word and prayer — onsite or streamed live to you anywhere in the world." },
  { t: "Recorded sessions", d: "Missed a class or want to go deeper? Every session is available on your student dashboard." },
  { t: "Daily devotional", d: "A guided devotional for your covenant time with God, with a private journal to track what He is saying." },
  { t: "Audio messages that unlock", d: "A growing library of teachings. Deeper messages unlock as you progress through the camps." },
  { t: "A pastor beside you", d: "Every student is assigned a Ruach pastor who follows up on their growth throughout the programme." },
  { t: "Community", d: "Fellowship with your intake, and lifelong connection with the Ruach Fellows — graduates worldwide." },
];

const faqs = [
  { q: "Who can join Ruach School?", a: "Any believer hungry for a deeper walk with God. Students join from every continent, onsite or online." },
  { q: "What does the ₦10,000 registration cover?", a: "It is a token for administration: your student file, ID card, printing of forms and other essential administrative needs." },
  { q: "Where do onsite classes hold?", a: "At Goshen, Kilometer 14 Nwaniba Road (Ekamba Nsukara), Uyo, Akwa Ibom State. Call +234 703 235 7745 or +234 818 043 3225." },
  { q: "How do online students join the live class?", a: "Sign in with your email. A one-time code is sent to you; enter it and the live class opens on your dashboard every Saturday." },
  { q: "Can I pay by bank transfer?", a: "Yes. Choose bank transfer on the application form, make the transfer, and upload your proof of payment. The office confirms it and activates your account." },
  { q: "What if I miss a Saturday?", a: "Recordings are available on your dashboard, and your pastor will follow up with you." },
];

function Check() {
  return <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-gold" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.7-9.3a1 1 0 00-1.4-1.4L9 10.6 7.7 9.3a1 1 0 00-1.4 1.4l2 2a1 1 0 001.4 0l4-4z" clipRule="evenodd" /></svg>;
}

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="relative isolate min-h-[88vh] overflow-hidden bg-wine-dark text-cream">
        <Image src="/images/live/congregation-worship.jpg" alt="The congregation in worship at Goshen, Uyo" fill priority sizes="100vw" className="-z-20 object-cover object-center" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-wine-dark via-wine-dark/85 to-wine/40" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-wine-dark to-transparent" />
        <div className="mx-auto flex min-h-[88vh] max-w-7xl flex-col justify-center px-5 py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-3 rounded-full border border-gold/40 bg-white/5 py-1.5 pl-1.5 pr-4 backdrop-blur">
              <Image src="/brand/logo-192.png" alt="" width={32} height={32} className="h-8 w-8" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Ruach School of Supernatural Encounters</span>
            </div>
            <h1 className="mt-8 text-5xl font-bold uppercase leading-[1.02] sm:text-6xl lg:text-7xl">
              Encounter the Spirit.<br />Be transformed.<br /><span className="text-gold">Walk in dominion.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-relaxed text-cream/85">
              A six-month school of the Holy Spirit where you encounter Christ, submit yourself for transformation and prepare to receive the mantle and power to dominate.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/register" className="btn-gold px-8 py-3.5 text-base">Apply now</Link>
              <Link href="#pillars" className="btn border border-cream/40 px-8 py-3.5 text-base text-cream hover:bg-cream/10">Discover Ruach</Link>
            </div>
          </div>
          <dl className="mt-16 grid max-w-4xl grid-cols-2 gap-6 border-t border-cream/15 pt-8 md:grid-cols-4">
            {[["6 months", "3 camps"], ["Saturdays", "6:30 AM – 12 PM"], ["Onsite & online", "Every continent"], ["₦10,000", "Registration token"]].map(([a, b]) => (
              <div key={a}><dt className="font-display text-2xl font-semibold text-gold">{a}</dt><dd className="text-sm text-cream/70">{b}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      {/* SCRIPTURE BAND */}
      <section className="bg-wine py-10 text-center text-cream">
        <p className="mx-auto max-w-3xl px-5 font-serif text-2xl italic leading-snug md:text-3xl">&ldquo;Not by might, nor by power, but by My Spirit, says the Lord of hosts.&rdquo;</p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.3em] text-gold">Zechariah 4:6</p>
      </section>

      {/* PILLARS */}
      <section id="pillars" className="scroll-mt-20 bg-cream py-24">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-flame">What Ruach stands for</p>
            <h2 className="mt-3 text-4xl font-bold uppercase text-wine md:text-5xl">Four marks of a Ruach student</h2>
            <p className="mt-4 text-muted">Everything we teach, pray and impart flows toward these four outcomes.</p>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {pillars.map((p) => (
              <article key={p.title} className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-xl">
                <div className="relative h-52 overflow-hidden">
                  <Image src={p.img} alt="" fill sizes="(min-width:1024px) 25vw, (min-width:768px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-wine-dark/80 to-transparent" />
                  <span className="absolute bottom-3 left-4 font-display text-4xl font-bold text-gold">{p.n}</span>
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-bold uppercase text-wine">{p.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{p.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* WHAT IS RUACH */}
      <section className="bg-white py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2">
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-2xl">
              <Image src="/images/live/auditorium.jpg" alt="A full auditorium listening to the Word" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
            </div>
            <div className="absolute -bottom-8 -right-4 hidden w-64 rounded-2xl bg-wine p-6 text-cream shadow-xl sm:block">
              <p className="font-display text-4xl font-bold text-gold">רוּחַ</p>
              <p className="mt-1 text-sm">Ruach — the breath, wind and Spirit of God.</p>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-flame">The school</p>
            <h2 className="mt-3 text-4xl font-bold uppercase text-wine md:text-5xl">A school of the Spirit, not just of the mind</h2>
            <p className="mt-6 leading-relaxed text-muted">
              Ruach is the Hebrew word for the Spirit, breath and wind of God. Ruach School of Supernatural Encounters is a place where
              you encounter Christ, submit yourself for transformation and prepare yourself to receive the mantle and power to dominate.
            </p>
            <p className="mt-4 leading-relaxed text-muted">
              For six months, every Saturday from 6:30 AM to 12:00 PM, students gather onsite and online for classes, revelation in the Word
              and prayer, ministered by God&apos;s Servant <strong className="text-ink">Fr. Patrick-Grace Henry</strong>.
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {["Classes", "Revelation in the Word", "Prayer & impartation", "Daily devotional"].map((x) => (
                <li key={x} className="flex gap-2 text-sm font-medium"><Check />{x}</li>
              ))}
            </ul>
            <Link href="/about" className="btn-primary mt-10">Learn more about Ruach</Link>
          </div>
        </div>
      </section>

      {/* JOURNEY */}
      <section className="relative overflow-hidden bg-wine-dark py-24 text-cream">
        <div className="absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-flame/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">The six-month journey</p>
            <h2 className="mt-3 text-4xl font-bold uppercase md:text-5xl">Three camps. One mantle.</h2>
            <p className="mt-4 text-cream/75">Six months of Saturday classes, marked by three camps. Each camp builds on the last, and as you grow, deeper teaching and audio messages open to you.</p>
          </div>
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {camps.map((c, i) => (
              <li key={c.name} className="relative rounded-2xl border border-cream/10 bg-white/5 p-8 backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold font-display text-xl font-bold text-wine-dark">{i + 1}</span>
                  <span className="text-xs font-semibold uppercase tracking-widest text-gold-light">{c.months}</span>
                </div>
                <h3 className="mt-6 text-2xl font-bold uppercase">{c.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-cream/75">{c.text}</p>
              </li>
            ))}
          </ol>
          <Link href="/camps" className="btn mt-10 border border-gold/50 text-gold hover:bg-gold/10">Explore the camps</Link>
        </div>
      </section>

      {/* MINISTER */}
      <section className="bg-sand py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-[1fr_1.2fr]">
          <div className="relative mx-auto w-full max-w-md">
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl shadow-xl ring-4 ring-gold/40">
              <Image src="/images/live/minister-prayer.jpg" alt="God's Servant Fr. Patrick-Grace Henry in prayer at the pulpit" fill sizes="(min-width:1024px) 28rem, 100vw" className="object-cover object-top" />
            </div>
            <div className="absolute -bottom-5 -right-3 flex h-24 w-24 items-center justify-center rounded-full bg-wine p-3 shadow-lg ring-4 ring-sand">
              <Image src="/brand/logo-192.png" alt="" width={72} height={72} className="h-auto w-full" />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-flame">Ministering every Saturday</p>
            <h2 className="mt-3 text-4xl font-bold uppercase text-wine md:text-5xl">God&apos;s Servant<br />Fr. Patrick-Grace Henry</h2>
            <p className="mt-6 leading-relaxed text-muted">
              Each Saturday, Fr. Patrick-Grace Henry leads the school in classes, revelation in the Word and prayer — raising a company of
              believers who know the Spirit, carry His power and manifest the dominion of the Kingdom.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="font-display text-xl font-semibold text-wine">Onsite</p><p className="mt-1 text-sm text-muted">Gather in person every Saturday at the school.</p></div>
              <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="font-display text-xl font-semibold text-wine">Online</p><p className="mt-1 text-sm text-muted">Join live from anywhere — sign in with a one-time email code.</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="bg-white py-24">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-flame">Your experience</p>
            <h2 className="mt-3 text-4xl font-bold uppercase text-wine md:text-5xl">Everything you need to grow</h2>
          </div>
          <div className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map((b) => (
              <div key={b.t} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-light text-wine">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 2c1 3 4 4.5 4 8a4 4 0 11-8 0c0-2 1-3 1-3s.5 2 2 2c0-3 1-5 1-7z" /></svg>
                </span>
                <div><h3 className="text-lg font-semibold uppercase text-ink">{b.t}</h3><p className="mt-1 text-sm leading-relaxed text-muted">{b.d}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIES */}
      <section className="relative isolate overflow-hidden py-24 text-cream">
        <Image src="/images/live/rejoicing.jpg" alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-wine-dark/90" />
        <div className="mx-auto max-w-7xl px-5">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">Testimonies</p>
              <h2 className="mt-3 text-4xl font-bold uppercase md:text-5xl">What God is doing</h2>
            </div>
            <Link href="/testimonies" className="btn border border-cream/40 text-cream hover:bg-cream/10">All testimonies</Link>
          </div>
          <TestimonyPreview />
        </div>
      </section>

      {/* REGISTRATION */}
      <section className="bg-cream py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-flame">Registration</p>
            <h2 className="mt-3 text-4xl font-bold uppercase text-wine md:text-5xl">Your mantle is waiting</h2>
            <p className="mt-5 leading-relaxed text-muted">Register with a token of <strong className="text-ink">₦10,000</strong>. It covers your administration so you can focus on the encounter.</p>
            <ul className="mt-6 space-y-3">
              {["Student file and records", "Student ID card", "Printing of forms and materials", "Other essential administrative needs"].map((x) => <li key={x} className="flex gap-3 text-sm"><Check />{x}</li>)}
            </ul>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/register" className="btn-primary px-8 py-3.5 text-base">Start your application</Link>
              <Link href="/login" className="btn-ghost px-8 py-3.5 text-base">Student sign in</Link>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-ink/5">
              <p className="font-display text-xl font-bold uppercase text-wine">Pay online</p>
              <p className="mt-2 text-sm text-muted">Card, bank or USSD through Paystack. Your account is activated instantly.</p>
            </div>
            <div className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-ink/5">
              <p className="font-display text-xl font-bold uppercase text-wine">Bank transfer</p>
              <p className="mt-2 text-sm text-muted">Transfer to the school account, upload your proof, and the office confirms it.</p>
            </div>
            <div className="relative col-span-full aspect-[16/7] overflow-hidden rounded-2xl">
              <Image src="/images/live/singers.jpg" alt="Ruach worshippers singing together" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-wine-dark/80 to-transparent" />
              <p className="absolute bottom-4 left-5 font-display text-xl font-semibold uppercase text-cream">Join a global family of Ruach Fellows</p>
            </div>
          </div>
        </div>
      </section>

      {/* RUACH JUNIOR */}
      <section className="py-6">
        <div className="mx-auto max-w-7xl px-5">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-flame to-orange-600 p-8 text-white md:p-12">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold/30 blur-3xl" />
            <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-white/80">For ages 9 to 20</p>
                <h2 className="mt-2 text-4xl font-bold uppercase md:text-5xl">Ruach Junior</h2>
                <p className="mt-4 max-w-xl text-white/90">Ruach Junior runs at the same time as the adult school. While you are in the main auditorium, your child is trained in the Ruach Junior section by Ruach Junior ministers, in classes for ages 9–12, 13–16 and 17–20.</p>
                <Link href="/register/junior" className="btn mt-6 bg-white text-orange-700 hover:bg-cream">Register a child</Link>
              </div>
              <ul className="grid gap-3 text-sm">
                {["Same Saturdays, same hours: 6:30 AM – 12:00 PM", "Taught by dedicated Ruach Junior ministers", "Register several children on one form"].map((t) => (
                  <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/15 px-4 py-3"><span className="text-gold-light">✦</span>{t}</li>))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white py-24">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center text-4xl font-bold uppercase text-wine md:text-5xl">Questions</h2>
          <div className="mt-12 divide-y divide-ink/10 rounded-2xl ring-1 ring-ink/10">
            {faqs.map((f) => (
              <details key={f.q} className="group p-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-lg font-semibold">
                  {f.q}<span className="text-2xl text-wine transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* MOMENTS */}
      <section className="bg-wine-dark py-20 text-cream">
        <div className="mx-auto max-w-7xl px-5">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">Moments at Goshen</p>
          <h2 className="mt-3 text-4xl font-bold uppercase md:text-5xl">Where heaven meets earth</h2>
          <div className="mt-10 grid auto-rows-[11rem] grid-cols-2 gap-3 md:auto-rows-[13rem] md:grid-cols-4">
            {moments.map((m) => (
              <div key={m.src} className={`relative overflow-hidden rounded-2xl ${m.span ?? ""}`}>
                <Image src={m.src} alt={m.alt} fill sizes="(min-width:768px) 25vw, 50vw" className="object-cover transition duration-500 hover:scale-105" style={{ objectPosition: m.pos ?? "center" }} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative isolate overflow-hidden py-24 text-center text-cream">
        <Image src="/images/live/choir.jpg" alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-wine-dark/95 to-wine/90" />
        <Image src="/brand/logo-192.png" alt="" width={88} height={88} className="mx-auto h-22 w-22" />
        <h2 className="mx-auto mt-6 max-w-3xl px-5 text-4xl font-bold uppercase md:text-6xl">Come hungry. Leave on fire.</h2>
        <p className="mx-auto mt-4 max-w-xl px-5 text-cream/80">The next intake is forming now. Secure your place in Ruach School of Supernatural Encounters.</p>
        <Link href="/register" className="btn-gold mt-10 px-10 py-4 text-base">Apply now — ₦10,000</Link>
      </section>
    </>
  );
}
