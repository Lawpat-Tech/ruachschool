"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert } from "@/components/ui";
import { api } from "@/lib/api";
import { homeFor, useAuth, type User } from "@/lib/auth";

function LoginInner() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { setSession } = useAuth();
  const [mode, setMode] = useState<"otp" | "password">("otp");
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const done = (r: { token: string; user: User }) => { setSession(r.token, r.user); const home = homeFor(r.user); // only go back to a page in this person's own area
    router.push(next?.startsWith("/") && (home === "/admin" || next.startsWith(home)) ? next : home); };

  async function go(fn: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-center text-5xl font-bold uppercase text-wine">Sign in</h1>
      <div className="mt-8 grid grid-cols-2 rounded-full bg-sand p-1 text-sm font-semibold">
        <button onClick={() => { setMode("otp"); setError(null); }} className={`rounded-full py-2 ${mode === "otp" ? "bg-white shadow" : ""}`}>Student (email code)</button>
        <button onClick={() => { setMode("password"); setError(null); }} className={`rounded-full py-2 ${mode === "password" ? "bg-white shadow" : ""}`}>Password</button>
      </div>

      <div className="card mt-6">
        {mode === "otp" && step === "email" && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); go(async () => {
            const r = await api<{ message: string }>("/auth/otp/request", { method: "POST", json: { email } });
            setInfo(r.message); setStep("code");
          }); }}>
            <p className="text-sm text-muted">Enter the email you registered with. We&apos;ll send a 6-digit code so you can verify and join the class.</p>
            <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send me a code"}</button>
          </form>
        )}
        {mode === "otp" && step === "code" && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get("code"));
            go(async () => done(await api("/auth/otp/verify", { method: "POST", json: { email, code } }))); }}>
            {info && <Alert kind="info">{info}</Alert>}
            <div><label className="label" htmlFor="code">6-digit code sent to {email}</label>
              <input id="code" name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus autoComplete="one-time-code" className="input text-center font-mono text-2xl tracking-[0.5em]" /></div>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Verifying…" : "Verify and continue"}</button>
            <button type="button" onClick={() => { setStep("email"); setError(null); }} className="w-full text-sm text-wine">Use a different email or resend</button>
          </form>
        )}
        {mode === "password" && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
            go(async () => done(await api("/auth/login", { method: "POST", json: f }))); }}>
            <div><label className="label" htmlFor="pemail">Email</label><input id="pemail" name="email" type="email" required className="input" /></div>
            <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required className="input" /></div>
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-muted">Not a student yet? <Link href="/register" className="font-semibold text-wine">Apply now</Link></p>
    </div>
  );
}

export default function Login() {
  return <Suspense><LoginInner /></Suspense>;
}
