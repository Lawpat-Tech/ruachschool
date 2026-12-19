"use client";
import { useRouteId } from "@/lib/route";
import Link from "next/link";
import { useState } from "react";
import { Alert, Progress, Spinner } from "@/components/ui";
import { naira, upload } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Status = { reference: string; status: string; payment_method: string; programme?: string; amount?: number; currency?: string; children?: number | null };
type Info = { registration_fee: number; currency: string; bank: { bank_name: string; account_name: string; account_number: string } };

function RegistrationStatus({ reference }: { reference: string }) {
  const { data, loading, reload } = useApi<Status>(`/registrations/${reference}`);
  const { data: info } = useApi<Info>("/info");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendProof(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(null);
    try { await upload(`/registrations/${reference}/proof`, new FormData(e.currentTarget), setPct); reload(); }
    catch (err) { setError((err as Error).message); setPct(null); }
  }

  if (loading || !data) return <div className="mx-auto max-w-xl px-5"><Spinner /></div>;
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="text-sm text-muted">Reference</p>
      <p className="font-mono text-lg font-bold">{data.reference}</p>

      {data.status === "paid" && (
        <div className="card mt-6 text-center">
          <p className="text-5xl">🕊️</p>
          {data.programme === "junior" ? <>
            <h1 className="mt-3 text-4xl font-bold uppercase text-wine">Welcome to Ruach Junior</h1>
            <p className="mt-3 text-muted">Payment is confirmed. We&apos;ve emailed you each child&apos;s Ruach Junior number. Bring it when you drop off and pick up your child on Saturdays.</p>
            <Link href="/" className="btn-primary mt-6">Back to home</Link>
          </> : <>
            <h1 className="mt-3 text-4xl font-bold uppercase text-wine">Welcome to Ruach School of Supernatural Encounters</h1>
            <p className="mt-3 text-muted">Your payment is confirmed and your student account is ready. You&apos;ve been placed in a group, and your group pastor will be in touch. Check your email for your matric number, then sign in with your email — we&apos;ll send you a one-time code.</p>
            <Link href="/login" className="btn-primary mt-6">Sign in to your dashboard</Link>
          </>}
        </div>
      )}

      {data.status === "awaiting_confirmation" && (
        <div className="card mt-6"><h1 className="text-3xl font-bold uppercase text-wine">Proof received</h1>
          <p className="mt-2 text-muted">Thank you. The school office will confirm your transfer shortly, and you&apos;ll get an email once your account is active.</p></div>
      )}

      {data.status === "pending" && data.payment_method === "transfer" && (
        <div className="card mt-6 space-y-4">
          <h1 className="text-3xl font-bold uppercase text-wine">Complete your bank transfer</h1>
          {info && <div className="rounded-xl bg-sand p-4 text-sm">
            <p>Amount: <strong>{naira(data.amount ?? info.registration_fee, data.currency ?? info.currency)}</strong>{data.children ? ` (${data.children} child${data.children > 1 ? "ren" : ""})` : ""}</p>
            <p className="mt-1">{info.bank.bank_name} · {info.bank.account_name}</p>
            <p className="font-mono text-xl font-bold tracking-wider">{info.bank.account_number}</p>
            <p className="mt-2 text-muted">Use <strong>{data.reference}</strong> as the transfer narration.</p></div>}
          <form onSubmit={sendProof} className="space-y-3">
            <label className="label" htmlFor="proof">Upload proof of payment (JPG, PNG or PDF, max 5 MB)</label>
            <input id="proof" name="proof" type="file" accept=".jpg,.jpeg,.png,.pdf" required className="input" />
            {pct !== null && <Progress value={pct} label="Uploading" />}
            {error && <Alert>{error}</Alert>}
            <button className="btn-primary w-full">Upload proof</button>
          </form>
        </div>
      )}

      {data.status === "pending" && data.payment_method === "paystack" && (
        <div className="card mt-6"><h1 className="text-3xl font-bold uppercase text-wine">Payment not completed</h1>
          <p className="mt-2 text-muted">We haven&apos;t received confirmation from Paystack yet. If you were debited, wait a minute and refresh. Otherwise, start a new application.</p>
          <div className="mt-4 flex gap-3"><button onClick={reload} className="btn-ghost">Refresh</button><Link href="/register" className="btn-primary">Apply again</Link></div></div>
      )}

      {data.status === "rejected" && <div className="mt-6"><Alert>This registration was not approved. Please contact the school office.</Alert></div>}
    </div>
  );
}

export default function View() {
  const reference = useRouteId();
  return reference ? <RegistrationStatus key={reference} reference={reference} /> : null;
}
