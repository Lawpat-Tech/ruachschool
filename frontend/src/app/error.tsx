"use client";
import Link from "next/link";
import { useEffect } from "react";

/** Shown when a page crashes. After the site is updated, an open page may ask for code that no longer exists:
 *  reload once by itself in that case, so people get the new version instead of an error. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module|Loading CSS chunk/i.test(`${error?.name} ${error?.message}`);
  useEffect(() => {
    console.error(error);
    if (stale && !sessionStorage.getItem("ruach_reloaded")) { sessionStorage.setItem("ruach_reloaded", "1"); window.location.reload(); }
    else setTimeout(() => sessionStorage.removeItem("ruach_reloaded"), 10000);
  }, [error, stale]);
  return (
    <div className="mx-auto max-w-xl p-10 text-center">
      <h1 className="text-3xl font-bold uppercase text-wine">{stale ? "Updating…" : "Something went wrong"}</h1>
      <p className="mt-2 text-muted">{stale ? "The school site was just updated. Reloading the page." : "Please try again. If it keeps happening, reload the page."}</p>
      {!stale && error?.message && (
        <details className="mt-5 rounded-xl bg-sand p-3 text-left text-xs text-muted" open>
          <summary className="cursor-pointer font-semibold">Details for support</summary>
          <p className="mt-2 break-words font-mono">{error.name}: {error.message}</p>
          {error.stack && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[10px]">{error.stack.split("\n").slice(0, 6).join("\n")}</pre>}
          <p className="mt-2">Page: {typeof window !== "undefined" ? window.location.pathname : ""}</p>
        </details>
      )}
      <div className="mt-6 flex justify-center gap-3">
        <button onClick={() => window.location.reload()} className="btn-primary">Reload</button>
        <button onClick={reset} className="btn-ghost">Try again</button>
        <Link href="/" className="btn-ghost">Home</Link>
      </div>
    </div>
  );
}
