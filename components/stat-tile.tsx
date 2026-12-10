import { cn } from "@/lib/utils";

/** Kennzahl-Kachel: großer Wert, Beschriftung, optionaler Zusatz. */
export function StatTile({ label, value, sub, className }: { label: string; value: string | number; sub?: string; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-border bg-card-raised/60 px-4 py-3", className)}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
