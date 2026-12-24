/** Ordnet Spieler der App den Namen in der Excel-Mappe zu: erst Spielername, dann bekannte Schreibweisen (nur wenn eindeutig). */
export type AppPlayer = { id: string; nickname: string; aliases: string[] };

const key = (s: string) => s.trim().toLocaleLowerCase("de");

export function matchPlayers(players: AppPlayer[], names: string[]): Map<string, string> {
  const result = new Map<string, string>();
  const open = new Set(names);
  for (const name of names) {
    const hits = players.filter((p) => key(p.nickname) === key(name) && !result.has(p.id));
    if (hits.length !== 1) continue;
    result.set(hits[0].id, name);
    open.delete(name);
  }
  const byPlayer = new Map<string, string[]>();
  for (const name of open) {
    const hits = players.filter((p) => !result.has(p.id) && p.aliases.some((a) => key(a) === key(name)));
    if (hits.length === 1) byPlayer.set(hits[0].id, [...(byPlayer.get(hits[0].id) ?? []), name]);
  }
  for (const [id, hits] of byPlayer) if (hits.length === 1) result.set(id, hits[0]);
  return result;
}
