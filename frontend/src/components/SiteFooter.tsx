import Link from "next/link";
import { Logo } from "./SiteHeader";

export const ADDRESS = ["Goshen, Kilometer 14 Nwaniba Road", "(Ekamba Nsukara), Uyo", "Akwa Ibom State, Nigeria"];
export const PHONES = ["+234 703 235 7745", "+234 818 043 3225"];

const pillars = ["Supernatural Encounters", "Divine Transformation", "Power Impartation", "Manifest Dominion"];

export default function SiteFooter() {
  return (
    <footer className="bg-wine-dark text-cream/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-5">
        <div className="md:col-span-1">
          <Logo light />
          <p className="mt-5 max-w-xs text-sm leading-relaxed">A six-month school of the Spirit. Encounter Christ, submit to transformation, and receive the mantle and power to dominate.</p>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-widest text-gold">What we stand for</h3>
          <ul className="space-y-2 text-sm">{pillars.map((p) => <li key={p} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-gold" />{p}</li>)}</ul>
        </div>
        <div className="text-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-widest text-gold">Every Saturday</h3>
          <p className="font-display text-2xl text-cream">6:30 AM – 12:00 PM</p>
          <p className="mt-2">Classes, revelation in the Word and prayer.</p>
          <p className="mt-2">Onsite and online — students on every continent.</p>
        </div>
        <div className="text-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-widest text-gold">Visit or call us</h3>
          <address className="not-italic leading-relaxed">{ADDRESS.map((l) => <span key={l} className="block">{l}</span>)}</address>
          <ul className="mt-3 space-y-1">{PHONES.map((p) => <li key={p}><a href={`tel:${p.replace(/\s/g, "")}`} className="hover:text-cream">📞 {p}</a></li>)}</ul>
          <a href={`https://wa.me/${PHONES[0].replace(/\D/g, "")}`} className="mt-2 inline-block hover:text-cream">WhatsApp us</a>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-gold">Get started</h3>
          <Link href="/register" className="hover:text-cream">Apply for the next intake</Link>
          <Link href="/login" className="hover:text-cream">Student sign in</Link>
          <Link href="/testimonies" className="hover:text-cream">Testimonies</Link>
          <Link href="/about" className="hover:text-cream">About Ruach School</Link>
        </div>
      </div>
      <div className="border-t border-cream/10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 px-5 py-5 text-xs sm:flex-row">
          <span>© {new Date().getFullYear()} Ruach School of Supernatural Encounters. All rights reserved.</span>
          <span className="italic">Spreading the fire of revival</span>
        </div>
      </div>
    </footer>
  );
}
