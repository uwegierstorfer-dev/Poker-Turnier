import { setLocale } from "@/app/actions/locale";
import type { Locale } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

/** Umschalter DE/EN, funktioniert auch ohne JavaScript. */
export function LocaleSwitch({ locale, className }: { locale: Locale; className?: string }) {
  return (
    <form action={setLocale} className={cn("inline-flex overflow-hidden rounded-lg border border-border text-xs", className)}>
      {(["de", "en"] as const).map((l) => (
        <button
          key={l}
          type="submit"
          name="locale"
          value={l}
          aria-pressed={l === locale}
          className={cn(
            "px-2.5 py-1 font-semibold uppercase transition-colors",
            l === locale ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </form>
  );
}
