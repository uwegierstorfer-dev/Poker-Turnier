import { cn } from "@/lib/utils";

/** Pokerchip mit Pik im Zentrum. */
export function ChipIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("size-8", className)}>
      <circle cx="32" cy="32" r="30" fill="#0d3b24" stroke="#d6b25e" strokeWidth="3" />
      <circle cx="32" cy="32" r="21" fill="none" stroke="#d6b25e" strokeWidth="2" strokeDasharray="6 5.2" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect key={deg} x="29" y="2.5" width="6" height="9" rx="1.5" fill="#ecf3ee" transform={`rotate(${deg} 32 32)`} />
      ))}
      <path
        d="M32 19c-4 5-11 8.5-11 14.5 0 3.6 2.8 6 6 6 1.9 0 3.4-.8 4.2-2-.3 3-1.5 5.4-3.7 7.5h9c-2.2-2.1-3.4-4.5-3.7-7.5.8 1.2 2.3 2 4.2 2 3.2 0 6-2.4 6-6C43 27.5 36 24 32 19z"
        fill="#ecf3ee"
      />
    </svg>
  );
}

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <ChipIcon />
      <span className="font-display text-lg font-semibold leading-none tracking-wide text-gold-gradient">{name}</span>
    </span>
  );
}

/** Dekorative Kartensymbole. */
export function Suits({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex gap-1.5 text-sm", className)}>
      <span className="text-foreground/70">♠</span>
      <span className="text-suit-red">♥</span>
      <span className="text-suit-red">♦</span>
      <span className="text-foreground/70">♣</span>
    </span>
  );
}
