"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Lädt die Seite neu, sobald sich Timer oder Teilnehmer des Spieltags ändern (Supabase Realtime).
 * Zusätzlich alle 30 Sekunden als Rückfallebene, falls die Verbindung kurz weg war.
 */
export function RealtimeRefresh({ dayId, url, anonKey }: { dayId: string; url: string; anonKey: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = getBrowserClient(url, anonKey);
    let pending: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        router.refresh();
      }, 150);
    };
    const channel = supabase
      .channel(`spieltag-${dayId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "timers", filter: `game_day_id=eq.${dayId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "entries", filter: `game_day_id=eq.${dayId}` }, refresh)
      .subscribe();
    const fallback = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (pending) clearTimeout(pending);
      clearInterval(fallback);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [dayId, url, anonKey, router]);
  return null;
}
