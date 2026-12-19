"use client";
import { useEffect } from "react";

/** Last-resort error screen (the layout itself failed). Reloads once if the site was just updated. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    if (/chunk|dynamically imported module/i.test(`${error?.name} ${error?.message}`) && !sessionStorage.getItem("ruach_reloaded")) {
      sessionStorage.setItem("ruach_reloaded", "1"); window.location.reload();
    }
  }, [error]);
  return (
    <html lang="en"><body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem", color: "#17112b" }}>
      <h1 style={{ color: "#3b05a8" }}>Something went wrong</h1>
      <p>Please reload the page.</p>
      <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: "10px 24px", borderRadius: 999, border: 0, background: "#3b05a8", color: "#fff", fontWeight: 600 }}>Reload</button>
    </body></html>
  );
}
