import { describe, expect, it } from "vitest";
import { hasVerifiedTotp, mfaGate, mfaSecondsLeft, normalizeTotpCode } from "./mfa";

const verified = [{ factor_type: "totp", status: "verified" }];
const unverified = [{ factor_type: "totp", status: "unverified" }];

describe("hasVerifiedTotp", () => {
  it("zählt nur bestätigte TOTP-Faktoren", () => {
    expect(hasVerifiedTotp(verified)).toBe(true);
    expect(hasVerifiedTotp(unverified)).toBe(false);
    expect(hasVerifiedTotp([{ factor_type: "phone", status: "verified" }])).toBe(false);
    expect(hasVerifiedTotp(undefined)).toBe(false);
  });
});

describe("mfaGate", () => {
  it("verlangt den Code, solange die Sitzung nur aal1 hat", () => {
    expect(mfaGate({ aal: "aal1", factors: verified, adminRole: false })).toBe("challenge");
    expect(mfaGate({ aal: undefined, factors: verified, adminRole: true })).toBe("challenge");
  });
  it("lässt mit aal2 durch", () => {
    expect(mfaGate({ aal: "aal2", factors: verified, adminRole: true })).toBe("ok");
  });
  it("Admins ohne Faktor müssen einrichten, Spieler nicht", () => {
    expect(mfaGate({ aal: "aal1", factors: [], adminRole: true })).toBe("setup");
    expect(mfaGate({ aal: "aal1", factors: unverified, adminRole: true })).toBe("setup");
    expect(mfaGate({ aal: "aal1", factors: [], adminRole: false })).toBe("ok");
  });
});

describe("normalizeTotpCode", () => {
  it("akzeptiert sechs Ziffern, auch mit Leerzeichen", () => {
    expect(normalizeTotpCode("123456")).toBe("123456");
    expect(normalizeTotpCode(" 123 456 ")).toBe("123456");
  });
  it("lehnt alles andere ab", () => {
    expect(normalizeTotpCode("12345")).toBeNull();
    expect(normalizeTotpCode("1234567")).toBeNull();
    expect(normalizeTotpCode("12a456")).toBeNull();
    expect(normalizeTotpCode("")).toBeNull();
  });
});

describe("Frist für die Code-Eingabe", () => {
  const t0 = 1_800_000_000;
  it("läuft ab dem letzten Anmeldeschritt 180 Sekunden", () => {
    expect(mfaSecondsLeft([{ timestamp: t0 }], t0 * 1000)).toBe(180);
    expect(mfaSecondsLeft([{ timestamp: t0 - 50 }, { timestamp: t0 }], (t0 + 100) * 1000)).toBe(80);
    expect(mfaSecondsLeft([{ timestamp: t0 }], (t0 + 180) * 1000)).toBe(0);
  });
  it("ohne Zeitstempel abgelaufen, bei Uhrabweichung höchstens 180", () => {
    expect(mfaSecondsLeft([], t0 * 1000)).toBe(0);
    expect(mfaSecondsLeft([{ timestamp: t0 + 30 }], t0 * 1000)).toBe(180);
  });
});
