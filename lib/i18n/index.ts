import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { de } from "./de";
import { en } from "./en";
import { LOCALE_COOKIE, isLocale, type Dictionary, type Locale } from "./types";

export { fmt, LOCALE_COOKIE, type Dictionary, type Locale } from "./types";

const dictionaries: Record<Locale, Dictionary> = { de, en };

/** Sprache aus Cookie, sonst aus dem Browser (Accept-Language), sonst Deutsch. */
export const getLocale = cache(async (): Promise<Locale> => {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  const accept = (await headers()).get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return first === "en" ? "en" : "de";
});

export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()];
}

export function dictionaryFor(locale: Locale): Dictionary {
  return dictionaries[locale];
}
