"use client";

/**
 * Töne per Web Audio (ohne Dateien). Browser erlauben Ton erst nach einer Berührung der Seite.
 * Der Ton-Schalter gilt für alle Timer der Seite (gemeinsamer Zustand).
 */
let ctx: AudioContext | null = null;
let enabled = false;
const listeners = new Set<() => void>();

export function subscribeSound(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const soundEnabled = () => enabled;
export const soundEnabledServer = () => false;

function setEnabled(on: boolean) {
  enabled = on;
  listeners.forEach((fn) => fn());
}

/** Ton einschalten (nur aus einem Tipp/Klick heraus aufrufen) und kurz anspielen, damit man hört, dass es geht. */
export function enableSound(): boolean {
  try {
    // iPhone/iPad: Wiedergabe auch bei stummgeschaltetem Gerät (Safari 17+); sonst gilt der Stumm-Schalter.
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";
    ctx ??= new AudioContext();
    void ctx.resume();
    setEnabled(true);
    tone(784, 0, 0.35, 0.3);
    return true;
  } catch {
    return false;
  }
}

export function disableSound() {
  setEnabled(false);
}

function tone(freq: number, start: number, length: number, volume: number) {
  if (!ctx) return;
  // Nach Standby oder Tab-Wechsel kann der Browser den Ton anhalten: vor jedem Ton wieder aufwecken.
  if (ctx.state !== "running") void ctx.resume();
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

/** Gong beim Stufenwechsel und am Ende einer Pause. */
export function playGong() {
  if (!enabled) return;
  tone(523, 0, 1.6, 0.6);
  tone(659, 0.25, 1.6, 0.55);
  tone(784, 0.5, 2.2, 0.5);
}

/** Kurze Warnung 1 Minute vor Stufenende. */
export function playWarning() {
  if (!enabled) return;
  tone(880, 0, 0.18, 0.4);
  tone(880, 0.3, 0.18, 0.4);
}
