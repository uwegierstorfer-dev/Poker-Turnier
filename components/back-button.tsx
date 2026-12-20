"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

/** Zurück zur vorherigen Seite; ohne Verlauf (z. B. in neuem Tab geöffnet) zur Startseite. */
export function BackButton({ label, fallback = "/" }: { label: string; fallback?: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="secondary"
      className="print:hidden"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      {label}
    </Button>
  );
}
