import type { de } from "./de";

type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : DeepString<T[K]> };

/** Struktur aller Texte; Englisch muss dieselben Schlüssel haben wie Deutsch. */
export type Dictionary = DeepString<typeof de>;
export type Locale = "de" | "en";
export const LOCALES: Locale[] = ["de", "en"];
export const LOCALE_COOKIE = "locale";

export function isLocale(value: unknown): value is Locale {
  return value === "de" || value === "en";
}

/** Ersetzt Platzhalter wie {name} im Text. */
export function fmt(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, key: string) => (key in values ? String(values[key]) : m));
}
