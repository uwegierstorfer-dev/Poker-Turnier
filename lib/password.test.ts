import { describe, expect, it } from "vitest";
import { passwordIssues } from "./password";

describe("passwordIssues", () => {
  it("akzeptiert ein gültiges Passwort", () => {
    expect(passwordIssues("Royal-Flush-2026")).toEqual([]);
    expect(passwordIssues("Ässe&Könige99")).toEqual([]);
  });
  it("meldet alle fehlenden Regeln", () => {
    expect(passwordIssues("kurz")).toEqual(["min", "upper", "digit", "special"]);
    expect(passwordIssues("NURGROSS-12345")).toEqual(["lower"]);
    expect(passwordIssues("nurkleinbuchstaben1!")).toEqual(["upper"]);
    expect(passwordIssues("OhneZahlenHier!")).toEqual(["digit"]);
    expect(passwordIssues("OhneSonderzeichen1")).toEqual(["special"]);
  });
  it("zählt Leerzeichen nicht als Sonderzeichen", () => {
    expect(passwordIssues("Mit Leerzeichen 12")).toEqual(["special"]);
  });
  it("begrenzt die Länge", () => {
    expect(passwordIssues("A1!" + "a".repeat(80))).toEqual(["max"]);
  });
});
