/**
 * Turnier-Timer: reine Rechenregeln, gleich auf Server und Geräten.
 * Gespeichert wird nur der Grundzustand (Stufe, Ende der Stufe bzw. Restzeit, Pause);
 * jedes Gerät rechnet daraus mit der Serverzeit Stufe und Restzeit aus.
 */

export type Level = { sb?: number; bb?: number; ante?: number; minutes: number; break?: boolean };
export type TimerStatus = "idle" | "running" | "paused" | "break";

export type TimerState = {
  status: TimerStatus;
  level_index: number;
  ends_at: string | null;
  remaining_ms: number | null;
  break_ends_at: string | null;
  fast: boolean;
  levels: Level[];
};

/** Lucky-Loser-Tisch: Stufen ab dem Final Table des Hauptturniers. */
export const FAST_MINUTES = 5;
/** Pause beim Wechsel von 3 auf 2 Tische. */
export const TABLE_BREAK_MINUTES = 20;
/** Re-Buy und Late-Buy-In bis zum Ende dieser Spielstufe. */
export const REBUY_LEVELS = 2;
export const WARNING_MS = 60_000;

const MIN = 60_000;
const ms = (iso: string | null) => (iso ? Date.parse(iso) : NaN);
const iso = (t: number) => new Date(t).toISOString();

/** Prüft und bereinigt eine Blindstruktur (aus Vorlage oder Formular). */
export function parseLevels(value: unknown): Level[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v): Level | null => {
      if (!v || typeof v !== "object") return null;
      const o = v as Record<string, unknown>;
      const minutes = Number(o.minutes);
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) return null;
      if (o.break) return { break: true, minutes: Math.round(minutes) };
      const sb = Number(o.sb);
      const bb = Number(o.bb);
      const ante = Number(o.ante ?? 0);
      if (![sb, bb, ante].every((n) => Number.isFinite(n) && n >= 0) || bb <= 0) return null;
      return { sb: Math.round(sb), bb: Math.round(bb), ante: Math.round(ante), minutes: Math.round(minutes) };
    })
    .filter((l): l is Level => l !== null);
}

/** Dauer einer Stufe; im 5-Minuten-Modus gelten für alle folgenden Spielstufen 5 Minuten. */
export function duration(state: Pick<TimerState, "levels" | "fast" | "level_index">, index: number): number {
  const level = state.levels[index];
  if (!level) return 0;
  if (state.fast && index > state.level_index && !level.break) return Math.min(level.minutes, FAST_MINUTES) * MIN;
  return level.minutes * MIN;
}

export type TimerView = {
  /** "waiting": Pause ist vorbei, der Timer wartet auf "Weiter" (wird nie gespeichert, nur errechnet). */
  status: TimerStatus | "finished" | "waiting";
  index: number;
  remainingMs: number;
  breakRemainingMs: number;
  level: Level | undefined;
  next: Level | undefined;
};

/** Aktuelle Stufe und Restzeit zum Zeitpunkt now (ms). */
export function resolve(state: TimerState, now: number): TimerView {
  const last = state.levels.length - 1;
  const view = (status: TimerView["status"], index: number, remainingMs: number, breakRemainingMs = 0): TimerView => ({
    status,
    index,
    remainingMs: Math.max(0, remainingMs),
    breakRemainingMs: Math.max(0, breakRemainingMs),
    level: state.levels[index],
    next: state.levels[index + 1],
  });
  const base = Math.min(state.level_index, last);

  if (state.status === "idle") return view("idle", base, state.remaining_ms ?? duration(state, base));
  if (state.status === "paused") return view("paused", base, state.remaining_ms ?? duration(state, base));

  if (state.status === "break") {
    const breakEnd = ms(state.break_ends_at);
    const rest = state.remaining_ms ?? duration(state, base);
    if (now < breakEnd) return view("break", base, rest, breakEnd - now);
    // Nach der Pause läuft nichts von selbst weiter: Die Turnierleitung drückt "Weiter".
    return view("waiting", base, rest);
  }
  const end0 = ms(state.ends_at);
  if (!Number.isFinite(end0)) return view("paused", base, duration(state, base));

  let end = end0;
  let index = base;
  while (now >= end) {
    if (index >= last) return view("finished", last, 0);
    // Pausen-Stufe der Struktur vorbei: nächste Stufe wartet mit voller Zeit auf "Weiter".
    if (state.levels[index]?.break) return view("waiting", index + 1, duration(state, index + 1));
    index++;
    end += duration(state, index);
  }
  return view("running", index, end - now);
}

type Patch = Partial<Omit<TimerState, "levels">>;

/** Grundzustand auf "jetzt" vorziehen (vor jeder Änderung). */
export function normalize(state: TimerState, now: number): TimerState {
  const v = resolve(state, now);
  if (v.status === "running" || v.status === "finished") {
    return { ...state, status: "running", level_index: v.index, ends_at: iso(now + v.remainingMs), remaining_ms: null, break_ends_at: null };
  }
  if (v.status === "waiting") {
    return { ...state, status: "paused", level_index: v.index, ends_at: null, remaining_ms: v.remainingMs, break_ends_at: null };
  }
  if (v.status === "paused" || v.status === "idle") return { ...state, level_index: v.index, remaining_ms: v.remainingMs };
  return state; // laufende Pause bleibt
}

function patchOf(s: TimerState): Patch {
  return {
    status: s.status,
    level_index: s.level_index,
    ends_at: s.ends_at,
    remaining_ms: s.remaining_ms,
    break_ends_at: s.break_ends_at,
    fast: s.fast,
  };
}

export function start(state: TimerState, now: number): Patch {
  const s = normalize(state, now);
  if (s.status === "running") return patchOf(s);
  const rest = s.remaining_ms ?? duration(s, s.level_index);
  return patchOf({ ...s, status: "running", ends_at: iso(now + rest), remaining_ms: null, break_ends_at: null });
}

export function pause(state: TimerState, now: number): Patch {
  const s = normalize(state, now);
  const v = resolve(s, now);
  return patchOf({ ...s, status: "paused", ends_at: null, break_ends_at: null, remaining_ms: v.remainingMs });
}

/** Zeit der laufenden Stufe verlängern (+) oder kürzen (−), mindestens 1 Sekunde Rest. */
export function addTime(state: TimerState, now: number, deltaMs: number): Patch {
  const s = normalize(state, now);
  const v = resolve(s, now);
  const rest = Math.max(1000, v.remainingMs + deltaMs);
  if (s.status === "running") return patchOf({ ...s, ends_at: iso(now + rest) });
  return patchOf({ ...s, remaining_ms: rest });
}

/** Eine Stufe vor oder zurück; die neue Stufe beginnt mit voller Zeit. */
export function jump(state: TimerState, now: number, step: number): Patch {
  const s = normalize(state, now);
  const index = Math.min(s.levels.length - 1, Math.max(0, s.level_index + step));
  const moved = { ...s, level_index: index };
  const rest = duration({ ...moved, fast: s.fast, level_index: index - 1 }, index);
  if (s.status === "running") return patchOf({ ...moved, ends_at: iso(now + rest) });
  return patchOf({ ...moved, remaining_ms: rest, status: s.status === "break" ? "paused" : s.status, break_ends_at: null });
}

/** Pause einlegen (z. B. 20 Minuten beim Wechsel auf 2 Tische); danach läuft die Stufe mit der Restzeit weiter. */
export function startBreak(state: TimerState, now: number, minutes: number): Patch {
  const s = normalize(state, now);
  const v = resolve(s, now);
  return patchOf({ ...s, status: "break", ends_at: null, remaining_ms: v.remainingMs, break_ends_at: iso(now + minutes * MIN) });
}

/** 5-Minuten-Stufen ein- oder ausschalten (Lucky-Loser-Tisch ab Final Table). */
export function setFast(state: TimerState, now: number, on: boolean): Patch {
  const s = { ...normalize(state, now), fast: on };
  if (!on) return patchOf(s);
  const cap = FAST_MINUTES * MIN;
  if (s.status === "running") return patchOf({ ...s, ends_at: iso(Math.min(ms(s.ends_at), now + cap)) });
  if (s.status === "break") return patchOf(s);
  return patchOf({ ...s, remaining_ms: Math.min(s.remaining_ms ?? duration(s, s.level_index), cap) });
}

/** Nummer der Spielstufe (Pausen zählen nicht mit), 1-basiert; 0 für eine Pause. */
export function levelNumber(levels: Level[], index: number): number {
  if (levels[index]?.break) return 0;
  return levels.slice(0, index + 1).filter((l) => !l.break).length;
}

/** Re-Buy und Late-Buy-In offen (bis zum Ende der 2. Spielstufe). */
export function rebuyOpen(levels: Level[], index: number): boolean {
  return levels.slice(0, index + 1).filter((l) => !l.break).length <= REBUY_LEVELS;
}

/** Zeit bis zur nächsten geplanten Pause der Struktur, sonst null. */
export function timeToBreak(state: TimerState, view: TimerView): number | null {
  const at = state.levels.findIndex((l, i) => i > view.index && l.break);
  if (at < 0 || view.level?.break) return null;
  let sum = view.remainingMs;
  for (let i = view.index + 1; i < at; i++) sum += duration({ ...state, level_index: view.index }, i);
  return sum;
}

/** mm:ss bzw. h:mm:ss */
export function formatClock(msLeft: number): string {
  const total = Math.ceil(msLeft / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}
