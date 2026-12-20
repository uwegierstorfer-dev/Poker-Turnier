/**
 * Übernimmt Finale, kleines Finale und Damenrunde aus der Excel-Jahresübersicht in die Datenbank.
 *
 *   npm run import:sonderrunden                       # liest Analyse/import/sonderrunden.json
 *   npm run import:sonderrunden -- --file pfad.json   # andere Datei
 *
 * Die Datei erzeugt Analyse/skripte/sonderrunden.py. Beliebig oft wiederholbar: Runden werden je Zyklus und Art
 * aktualisiert, Ergebnisse ersetzt. Runden, die schon in der App live erfasst wurden, bleiben unberührt.
 * Die Datendatei enthält Spielernamen und gehört nicht ins Repo.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import type { Database } from "../lib/database.types";

config({ path: ".env.local", quiet: true });

type Kind = "final" | "small_final" | "ladies";
type ImportFile = {
  new_players: string[];
  rounds: { cycle: number; kind: Kind; played_on: string | null; results: { place: number; name: string }[] }[];
};

/** Feste Nummer je Art (1 bis 12 sind reguläre Spieltage). */
const NUMBER: Record<Kind, number> = { final: 13, small_final: 14, ladies: 15 };

const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_API_KEY;
if (!url || !secret) {
  console.error("Fehlt: SUPABASE_URL und/oder SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const fileArg = process.argv.indexOf("--file");
const file = fileArg > 0 ? process.argv[fileArg + 1] : "Analyse/import/sonderrunden.json";
const data = JSON.parse(readFileSync(file, "utf8")) as ImportFile;

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

async function playerMap(): Promise<Map<string, string>> {
  const players = check(await db.from("players").select("id, nickname"), "Spieler lesen");
  const map = new Map(players.map((p) => [p.nickname.toLowerCase(), p.id]));
  const missing = data.new_players.filter((n) => !map.has(n.toLowerCase()));
  if (missing.length) {
    const added = check(await db.from("players").insert(missing.map((nickname) => ({ nickname }))).select("id, nickname"), "Spieler anlegen");
    for (const p of added) map.set(p.nickname.toLowerCase(), p.id);
    console.log(`Neue Spieler: ${missing.join(", ")}`);
  }
  // Nicht eindeutig zugeordnete Namen über die Schreibweisen der Altdaten auflösen (nur bei genau einem Treffer).
  const aliases = check(await db.from("player_aliases").select("player_id, alias"), "Schreibweisen lesen");
  const byAlias = new Map<string, Set<string>>();
  for (const a of aliases) byAlias.set(a.alias.toLowerCase(), (byAlias.get(a.alias.toLowerCase()) ?? new Set()).add(a.player_id));
  const names = new Set(data.rounds.flatMap((r) => r.results.map((x) => x.name.toLowerCase())));
  const unknown: string[] = [];
  for (const n of names) {
    if (map.has(n)) continue;
    const hits = byAlias.get(n);
    if (hits?.size === 1) map.set(n, [...hits][0]);
    else unknown.push(n);
  }
  if (unknown.length) throw new Error(`Nicht zugeordnete Namen: ${unknown.join(", ")} (in sonderrunden.py ergänzen)`);
  return map;
}

async function main() {
  const players = await playerMap();
  const cycles = check(await db.from("cycles").select("id, number"), "Zyklen lesen");
  const cycleId = new Map(cycles.map((c) => [c.number, c.id]));
  for (const r of data.rounds) {
    const cid = cycleId.get(r.cycle);
    if (!cid) throw new Error(`Zyklus ${r.cycle} fehlt`);
    const number = NUMBER[r.kind];
    const found = await db.from("game_days").select("id, kind, status").eq("cycle_id", cid).eq("number", number).maybeSingle();
    if (found.error) throw new Error(`Runde lesen: ${found.error.message}`);
    const existing = found.data;
    if (existing && existing.kind !== r.kind) throw new Error(`Zyklus ${r.cycle}, Nummer ${number}: belegt durch ${existing.kind}`);
    if (existing) {
      const live = check(
        await db.from("results").select("id").eq("game_day_id", existing.id).eq("source", "live").limit(1),
        "Live-Ergebnisse prüfen",
      );
      if (live.length || existing.status !== "closed") {
        console.log(`Übersprungen (in der App erfasst): Zyklus ${r.cycle} ${r.kind}`);
        continue;
      }
    }
    const fields = { played_on: r.played_on, participants: r.results.length, status: "closed" as const, buy_in: 0, final_fee: 0, rebuy_fee: 0, wildcard_fee: 0 };
    const saved = existing
      ? await db.from("game_days").update(fields).eq("id", existing.id).select("id").single()
      : await db.from("game_days").insert({ cycle_id: cid, number, kind: r.kind, ...fields }).select("id").single();
    if (saved.error) throw new Error(`Runde speichern: ${saved.error.message}`);
    const day = saved.data;
    check(await db.from("results").delete().eq("game_day_id", day.id), "Alte Ergebnisse entfernen");
    check(
      await db.from("results").insert(
        r.results.map((x) => ({ game_day_id: day.id, player_id: players.get(x.name.toLowerCase())!, place: x.place, points: 0, source: "list" as const })),
      ),
      "Ergebnisse speichern",
    );
    console.log(`Zyklus ${r.cycle} ${r.kind}: ${r.results.length} Plätze`);
  }
  console.log("Import abgeschlossen.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
