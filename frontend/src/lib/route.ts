"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * The last part of the address, e.g. "42" in /dashboard/messages/42.
 * Read from the browser, so detail pages work when the site is served as plain files
 * (every /dashboard/messages/<id> is served the same page, built once as /dashboard/messages/_).
 */
export function useRouteId(): string | null {
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const last = window.location.pathname.replace(/\/+$/, "").split("/").pop() ?? "";
    setId(last && last !== "_" ? decodeURIComponent(last) : null);
  }, [pathname]);
  return id;
}
