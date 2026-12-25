import { describe, expect, it } from "vitest";
import {
  assignableRoles,
  canApprove,
  canChangeDate,
  canChangeRole,
  canDeleteAccount,
  canEditDay,
  canManage,
  canRunDay,
  cashLock,
  isAdminRole,
  isDirectorRole,
  isTimerRole,
  statusAfterUnblock,
} from "./roles";

describe("Rollenrechte", () => {
  it("Admins verwalten nur Benutzer", () => {
    expect(canManage("admin", "user")).toBe(true);
    expect(canManage("admin", "admin")).toBe(false);
    expect(canManage("admin", "superadmin")).toBe(false);
  });
  it("Superadmins verwalten alle, aber nicht sich selbst", () => {
    expect(canManage("superadmin", "admin")).toBe(true);
    expect(canManage("superadmin", "superadmin")).toBe(true);
    expect(canManage("superadmin", "superadmin", true)).toBe(false);
  });
  it("Benutzer verwalten niemanden", () => {
    expect(canManage("user", "user")).toBe(false);
    expect(assignableRoles("user")).toEqual([]);
  });
  it("Admins können niemanden zum Admin machen", () => {
    expect(canChangeRole("admin", "user", "admin")).toBe(false);
    expect(canChangeRole("superadmin", "user", "admin")).toBe(true);
  });
  it("Timer-Konten vergibt nur der Super-Admin; Admins verwalten sie nicht", () => {
    expect(assignableRoles("superadmin")).toContain("timer");
    expect(assignableRoles("admin")).not.toContain("timer");
    expect(canManage("admin", "timer")).toBe(false);
    expect(isTimerRole("timer")).toBe(true);
    expect(isAdminRole("timer")).toBe(false);
  });
});

describe("Spielleiter", () => {
  it("vergibt und verwaltet nur der Super-Admin", () => {
    expect(assignableRoles("superadmin")).toContain("director");
    expect(assignableRoles("admin")).not.toContain("director");
    expect(canManage("admin", "director")).toBe(false);
    expect(canManage("director", "user")).toBe(false);
    expect(assignableRoles("director")).toEqual([]);
    expect(isAdminRole("director")).toBe(false);
    expect(isDirectorRole("director")).toBe(true);
  });
  it("führt geplante und laufende Spieltage durch, abgeschlossene nicht", () => {
    expect(canRunDay("director", "planned", "running")).toBe(true);
    expect(canRunDay("director", "live", "running")).toBe(true);
    expect(canRunDay("director", "closed", "running")).toBe(false);
    expect(canRunDay("director", "live", "closed")).toBe(false);
  });
  it("ändert weder Termine noch Kasse", () => {
    expect(canEditDay("director", "planned", "running")).toBe(false);
    expect(canChangeDate("director", null, "2027-01-10")).toBe(false);
    expect(cashLock("director", "running", [])).toBe("all");
  });
  it("Durchführen: Admins wie bisher, Benutzer und Timer-Konten nicht", () => {
    expect(canRunDay("admin", "live", "running")).toBe(true);
    expect(canRunDay("admin", "closed", "running")).toBe(false);
    expect(canRunDay("superadmin", "closed", "closed")).toBe(true);
    expect(canRunDay("user", "live", "running")).toBe(false);
    expect(canRunDay("timer", "live", "running")).toBe(false);
  });
});

describe("Abgeschlossene Spieltage und Zyklen", () => {
  it("ändern nur Super-Admins", () => {
    expect(canEditDay("admin", "live", "running")).toBe(true);
    expect(canEditDay("admin", "closed", "running")).toBe(false);
    expect(canEditDay("admin", "live", "closed")).toBe(false);
    expect(canEditDay("superadmin", "closed", "closed")).toBe(true);
    expect(canEditDay("user", "planned", "running")).toBe(false);
  });
  it("Datum: Admins tragen es nur erstmals ein", () => {
    expect(canChangeDate("admin", null, "2027-01-10")).toBe(true);
    expect(canChangeDate("admin", "2027-01-10", "2027-01-10")).toBe(true);
    expect(canChangeDate("admin", "2027-01-10", "2027-01-17")).toBe(false);
    expect(canChangeDate("superadmin", "2027-01-10", "2027-01-17")).toBe(true);
  });
  it("Kassenwerte: gesperrt, sobald sie abgeschlossene Abende verändern", () => {
    const day = (kind: string, status: "live" | "closed") => ({ kind, status });
    expect(cashLock("admin", "running", [day("regular", "live")])).toBe("none");
    expect(cashLock("admin", "running", [day("regular", "closed")])).toBe("fees");
    expect(cashLock("admin", "running", [day("regular", "closed"), day("final", "closed")])).toBe("all");
    expect(cashLock("admin", "closed", [])).toBe("all");
    expect(cashLock("superadmin", "closed", [day("final", "closed")])).toBe("none");
  });
});

describe("Servicekonten löschen", () => {
  it("dürfen nur Super-Admins, nur Spielleiter und Timer, nie das eigene Konto", () => {
    for (const target of ["timer", "director"] as const) {
      expect(canDeleteAccount("superadmin", target)).toBe(true);
      expect(canDeleteAccount("superadmin", target, true)).toBe(false);
      for (const actor of ["admin", "director", "timer", "user"] as const) expect(canDeleteAccount(actor, target)).toBe(false);
    }
    for (const target of ["user", "admin", "superadmin"] as const) expect(canDeleteAccount("superadmin", target)).toBe(false);
  });
});

describe("Freigabe", () => {
  const p = { status: "pending" as const, approved_at: null, email_confirmed_at: null };
  it("erst nach bestätigter E-Mail-Adresse", () => {
    expect(canApprove(p)).toBe(false);
    expect(canApprove({ ...p, email_confirmed_at: "2026-12-24T10:00:00Z" })).toBe(true);
  });
  it("Entsperren umgeht die Freigabe nicht", () => {
    expect(statusAfterUnblock({ ...p, status: "blocked" })).toBe("pending");
    expect(statusAfterUnblock({ ...p, status: "blocked", approved_at: "2026-12-01T10:00:00Z" })).toBe("active");
  });
});
