"use client";

/** Schaltet den Browser in den Vollbildmodus (für TV oder Tablet). */
export function FullscreenButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}
      className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      ⛶ {label}
    </button>
  );
}
