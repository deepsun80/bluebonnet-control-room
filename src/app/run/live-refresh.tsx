"use client";

// Asks the server for the page again while a run is working. The browser never
// reads the database itself, so it needs no key and no new access rules.
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function LiveRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 700);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
