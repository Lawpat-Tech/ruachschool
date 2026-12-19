"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { homeFor, useAuth } from "@/lib/auth";

const links = [
  { href: "/#pillars", label: "What we stand for" },
  { href: "/camps", label: "The Camps" },
  { href: "/about", label: "About" },
  { href: "/testimonies", label: "Testimonies" },
  { href: "/register/junior", label: "Ruach Junior" },
];

export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3" aria-label="Ruach School of Supernatural Encounters — home">
      <Image src="/brand/logo-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0" priority />
      <span className="leading-none">
        <span className={`block font-display text-2xl font-bold uppercase tracking-wide ${light ? "text-cream" : "text-wine"}`}>Ruach School</span>
        {!compact && <span className={`mt-0.5 block font-display text-[0.62rem] font-medium uppercase tracking-[0.18em] ${light ? "text-gold-light" : "text-wine/70"}`}>of Supernatural Encounters</span>}
      </span>
    </Link>
  );
}

export default function SiteHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-ink/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="text-ink/75 hover:text-wine">{l.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {user ? <Link href={homeFor(user)} className="btn-ghost">My dashboard</Link> : <Link href="/login" className="text-sm font-medium text-wine">Sign in</Link>}
          <Link href="/register" className="btn-primary">Register now</Link>
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-3 border-t border-ink/5 px-5 py-4 md:hidden" onClick={() => setOpen(false)}>
          {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
          <Link href={user ? homeFor(user) : "/login"}>{user ? "My dashboard" : "Sign in"}</Link>
          <Link href="/register" className="btn-primary">Register now</Link>
        </nav>
      )}
    </header>
  );
}
