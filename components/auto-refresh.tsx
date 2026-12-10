"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Lädt die Seite regelmäßig neu, solange sie sichtbar ist (Live-Stand für Zuschauer). */
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
