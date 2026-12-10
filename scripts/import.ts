/**
 * Übernimmt die bereinigten Altdaten (Spieler, Zyklen, Spieltage, Ergebnisse) in die Datenbank.
 *
 *   npm run import                         # liest Analyse/import/phase2.json
 *   npm run import -- --file pfad.json     # andere Datei
 *
 * Beliebig oft wiederholbar: Vorhandenes wird aktualisiert, nichts doppelt angelegt.
 * Ergebnisse mit Quelle "live" (in der App erfasst) bleiben unberührt.
 * Die Datendatei enthält Spielernamen und gehört nicht ins Repo.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import type { Database } from "../lib/database.types";

config({ path: ".env.local", quiet: true });

type ImportFile = {
  players: { nickname: string; aliases: Record<string, number> }[];
  cycles: { number: number; label: string; status: "planned" | "running" | "closed"; starts_on: string | null; ends_on: string | null }[];
  game_days: { cycle: number; number: number; played_on: string | null; participants: number | null; wildcard: boolean | null }[];
  results: {
    cycle: number;
    number: number;
    player: string;
    place: number | null;
    points: number;
    rebuys: number;
    lucky_loser: boolean;
    source: "list" | "ranking";
  }[];
};

const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_API_KEY;
if (!url || !secret) {
  console.error("Fehlt: SUPABASE_URL und/oder SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const fileArg = process.argv.indexOf("--file");
const file = fileArg > 0 ? process.argv[fileArg + 1] : "Analyse/import/phase2.json";
const data = JSON.parse(readFileSync(file, "utf8")) as ImportFile;

function chunks<T>(list: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

async function importPlayers(): Promise<Map<string, string>> {
  const existing = check(await db.from("players").select("id, nickname"), "Spieler lesen");
  const byName = new Map(existing.map((p) => [p.nickname.toLowerCase(), p.id]));
  const missing = data.players.filter((p) => !byName.has(p.nickname.toLowerCase()));
  if (missing.length) {
    const created = check(
      await db.from("players").insert(missing.map((p) => ({ nickname: p.nickname }))).select("id, nickname"),
      "Spieler anlegen",
    );
    for (const p of created) byName.set(p.nickname.toLowerCase(), p.id);
  }
  console.log(`Spieler: ${data.players.length} (neu: ${missing.length})`);

  // Schreibweisen ergänzen bzw. Anzahl aktualisieren
  const aliases = check(await db.from("player_aliases").select("id, player_id, alias"), "Schreibweisen lesen");
  const known = new Map(aliases.map((a) => [`${a.player_id}|${a.alias.toLowerCase()}`, a.id]));
  const inserts: Database["public"]["Tables"]["player_aliases"]["Insert"][] = [];
  const seen = new Set<string>();
  for (const p of data.players) {
    const playerId = byName.get(p.nickname.toLowerCase())!;
    for (const [alias, occurrences] of Object.entries(p.aliases)) {
      const key = `${playerId}|${alias.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = known.get(key);
      if (id) check(await db.from("player_aliases").update({ occurrences }).eq("id", id), "Schreibweise aktualisieren");
      else inserts.push({ player_id: playerId, alias, occurrences });
    }
  }
  for (const part of chunks(inserts)) check(await db.from("player_aliases").insert(part), "Schreibweisen anlegen");
  console.log(`Schreibweisen: ${seen.size} (neu: ${inserts.length})`);
  return byName;
}

async function importCycles(): Promise<Map<number, string>> {
  // Zuerst alle als abgeschlossen speichern, dann den laufenden setzen (nur einer darf "running" sein)
  const rows = data.cycles.map((c) => ({ ...c, status: c.status === "running" ? ("closed" as const) : c.status }));
  const saved = check(await db.from("cycles").upsert(rows, { onConflict: "number" }).select("id, number"), "Zyklen speichern");
  const running = data.cycles.find((c) => c.status === "running");
  if (running) {
    check(await db.from("cycles").update({ status: "closed" }).eq("status", "running").neq("number", running.number), "Status");
    check(await db.from("cycles").update({ status: "running" }).eq("number", running.number), "Laufender Zyklus");
  }
  console.log(`Zyklen: ${saved.length}`);
  return new Map(saved.map((c) => [c.number, c.id]));
}

async function importGameDays(cycles: Map<number, string>): Promise<Map<string, string>> {
  const rows = data.game_days.map((g) => ({
    cycle_id: cycles.get(g.cycle)!,
    number: g.number,
    kind: "regular" as const,
    played_on: g.played_on,
    participants: g.participants,
    wildcard: g.wildcard,
  }));
  const saved = check(
    await db.from("game_days").upsert(rows, { onConflict: "cycle_id,number" }).select("id, cycle_id, number"),
    "Spieltage speichern",
  );
  const cycleNo = new Map([...cycles].map(([no, id]) => [id, no]));
  console.log(`Spieltage: ${saved.length}`);
  return new Map(saved.map((g) => [`${cycleNo.get(g.cycle_id)}|${g.number}`, g.id]));
}

async function importResults(players: Map<string, string>, days: Map<string, string>) {
  const rows = data.results.map((r) => {
    const game_day_id = days.get(`${r.cycle}|${r.number}`);
    const player_id = players.get(r.player.toLowerCase());
    if (!game_day_id || !player_id) throw new Error(`Zuordnung fehlt: Zyklus ${r.cycle}, Spieltag ${r.number}, ${r.player}`);
    return {
      game_day_id,
      player_id,
      place: r.place,
      points: r.points,
      rebuys: r.rebuys,
      lucky_loser: r.lucky_loser,
      source: r.source,
    };
  });
  for (const part of chunks(rows)) {
    check(await db.from("results").upsert(part, { onConflict: "game_day_id,player_id" }), "Ergebnisse speichern");
  }
  // Importierte Ergebnisse entfernen, die nicht mehr in der Datei stehen (z. B. nach Umbuchung)
  const wanted = new Set(rows.map((r) => `${r.game_day_id}|${r.player_id}`));
  const dayIds = [...new Set(rows.map((r) => r.game_day_id))];
  let removed = 0;
  for (const part of chunks(dayIds, 30)) { // max. 1000 Zeilen je Abfrage
    const current = check(
      await db.from("results").select("id, game_day_id, player_id").in("game_day_id", part).in("source", ["list", "ranking"]),
      "Ergebnisse lesen",
    );
    const stale = current.filter((r) => !wanted.has(`${r.game_day_id}|${r.player_id}`)).map((r) => r.id);
    if (stale.length) {
      check(await db.from("results").delete().in("id", stale), "Veraltete Ergebnisse entfernen");
      removed += stale.length;
    }
  }
  console.log(`Ergebnisse: ${rows.length} (entfernt: ${removed})`);
}

async function main() {
  const players = await importPlayers();
  const cycles = await importCycles();
  const days = await importGameDays(cycles);
  await importResults(players, days);
  console.log("Import abgeschlossen.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
