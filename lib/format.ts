import type { Locale } from "@/lib/i18n/types";

/** Datum (ISO yyyy-mm-dd) lokal formatiert, z. B. 21.11.2026. */
export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}
