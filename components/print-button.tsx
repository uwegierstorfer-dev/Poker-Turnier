"use client";

/** Öffnet den Druckdialog des Browsers (dort auch "Als PDF speichern"). */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground hover:text-foreground print:hidden"
    >
      🖨 {label}
    </button>
  );
}
