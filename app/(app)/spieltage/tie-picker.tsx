import { fmt, type Dictionary } from "@/lib/i18n";

/** Losentscheid bei Gleichstand an der Einladungsgrenze: Admin wählt die ausgelosten Spieler. */
export function TiePicker({ t, tied, slots }: { t: Dictionary; tied: { player_id: string; nickname: string; points: number }[]; slots: number }) {
  if (!slots) return null;
  const single = slots === 1;
  return (
    <fieldset className="mb-3 flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
      <legend className="px-1 font-medium text-warning">{t.gameDays.tie.title}</legend>
      <p className="text-muted-foreground">{fmt(single ? t.gameDays.tie.textOne : t.gameDays.tie.textMany, { n: slots, count: tied.length })}</p>
      {tied.map((p) => (
        <label key={p.player_id} className="flex items-center gap-2">
          <input type={single ? "radio" : "checkbox"} name="pick" value={p.player_id} required={single} className="size-4 accent-primary" />
          <span>
            {p.nickname} <span className="text-muted-foreground">· {fmt(t.gameDays.tie.points, { n: p.points })}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
