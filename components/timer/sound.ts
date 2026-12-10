"use client";

/** Töne per Web Audio (ohne Dateien). Browser erlauben Ton erst nach einer Berührung der Seite. */
let ctx: AudioContext | null = null;

export function unlockSound(): boolean {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

export function soundReady(): boolean {
  return ctx?.state === "running";
}

function tone(freq: number, start: number, length: number, volume: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + length + 0.05);
}

/** Gong beim Stufenwechsel. */
export function playGong() {
  tone(523, 0, 1.6, 0.5);
  tone(659, 0.25, 1.6, 0.45);
  tone(784, 0.5, 2.2, 0.4);
}

/** Kurze Warnung 1 Minute vor Stufenende. */
export function playWarning() {
  tone(880, 0, 0.18, 0.35);
  tone(880, 0.3, 0.18, 0.35);
}
