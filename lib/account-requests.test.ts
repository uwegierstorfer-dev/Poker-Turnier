import { describe, expect, it } from "vitest";
import { answerDue, canDecide, canDownload, canRequestData, exportUntil } from "./account-requests";

const approved = { kind: "export", status: "approved", decided_at: "2026-12-01T10:00:00Z" };

describe("Anträge auf Auskunft und Löschung", () => {
  it("gibt den Download 14 Tage ab Freigabe frei", () => {
    expect(exportUntil(approved)?.toISOString()).toBe("2026-12-15T10:00:00.000Z");
    expect(canDownload(approved, Date.parse("2026-12-15T09:59:59Z"))).toBe(true);
    expect(canDownload(approved, Date.parse("2026-12-15T10:00:00Z"))).toBe(false);
  });
  it("sperrt den Download ohne Freigabe", () => {
    const now = Date.parse("2026-12-02T00:00:00Z");
    expect(canDownload(null, now)).toBe(false);
    for (const status of ["open", "rejected", "withdrawn"]) expect(canDownload({ ...approved, status }, now)).toBe(false);
    expect(canDownload({ ...approved, kind: "delete" }, now)).toBe(false);
  });
  it("lässt nur zuständige Admins entscheiden", () => {
    expect(canDecide("admin", "user", false, "delete")).toBe(true);
    expect(canDecide("admin", "admin", false, "export")).toBe(false);
    expect(canDecide("admin", "admin", true, "export")).toBe(false);
    expect(canDecide("user", "user", false, "export")).toBe(false);
    expect(canDecide("superadmin", "admin", false, "delete")).toBe(true);
    expect(canDecide("superadmin", "superadmin", true, "export")).toBe(true);
    expect(canDecide("superadmin", "superadmin", true, "delete")).toBe(false);
  });
  it("nimmt Servicekonten von den Anträgen aus", () => {
    for (const role of ["user", "admin", "superadmin"] as const) expect(canRequestData(role)).toBe(true);
    for (const role of ["timer", "director"] as const) expect(canRequestData(role)).toBe(false);
  });
  it("rechnet die Antwortfrist", () => {
    expect(answerDue("2026-12-01T10:00:00Z").toISOString()).toBe("2026-12-31T10:00:00.000Z");
  });
});
