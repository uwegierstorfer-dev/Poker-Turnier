import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { decryptSecret, encryptSecret } = await import("./crypto");

describe("Verschlüsselung der Einstellungen", () => {
  const key = randomBytes(32);
  it("verschlüsselt und entschlüsselt", () => {
    const enc = encryptSecret("geheim-ÄÖÜ-123", key);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain("geheim");
    expect(decryptSecret(enc, key)).toBe("geheim-ÄÖÜ-123");
  });
  it("erkennt Manipulation und falsche Schlüssel", () => {
    const enc = encryptSecret("wert", key);
    expect(() => decryptSecret(enc, randomBytes(32))).toThrow();
    const parts = enc.split(":");
    parts[3] = Buffer.from("anders").toString("base64");
    expect(() => decryptSecret(parts.join(":"), key)).toThrow();
  });
});
