import { describe, expect, it } from "vitest";
import { failureNotice } from "./callback";

describe("Hinweis nach gescheitertem Mail-Link", () => {
  it("meldet abgelaufene token_hash-Links immer als ungültig", () => {
    for (const type of ["email", "recovery", "invite"]) {
      expect(failureNotice({ viaTokenHash: true, type, next: "/" })).toBe("link-ungueltig");
    }
  });
  it("meldet Code-Links für Passwort und Einladung als ungültig", () => {
    expect(failureNotice({ viaTokenHash: false, type: null, next: "/passwort-neu" })).toBe("link-ungueltig");
    expect(failureNotice({ viaTokenHash: false, type: null, next: "/einladung" })).toBe("link-ungueltig");
  });
  it("meldet die Registrierung per Code-Link als bestätigt", () => {
    expect(failureNotice({ viaTokenHash: false, type: null, next: "/freigabe" })).toBe("bestaetigt");
  });
});
