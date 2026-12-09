import { describe, expect, it } from "vitest";
import { assignableRoles, canChangeRole, canManage } from "./roles";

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
});
