import { describe, expect, it } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { fmt } from "./types";

function entries(obj: object, prefix = ""): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]): [string, string][] =>
    typeof v === "string" ? [[prefix + k, v]] : entries(v as object, `${prefix}${k}/`),
  );
}
const keys = (obj: object) => entries(obj).map(([k]) => k);

describe("Übersetzungen", () => {
  it("Deutsch und Englisch haben dieselben Schlüssel", () => {
    expect(keys(en).sort()).toEqual(keys(de).sort());
  });
  it("kein Text ist leer", () => {
    for (const dict of [de, en]) {
      for (const [k, value] of entries(dict)) expect(value.trim(), k).not.toBe("");
    }
  });
  it("ersetzt Platzhalter", () => {
    expect(fmt("Hallo {name}, {n} offen", { name: "Uwe", n: 2 })).toBe("Hallo Uwe, 2 offen");
    expect(fmt("{unbekannt}", {})).toBe("{unbekannt}");
  });
});
