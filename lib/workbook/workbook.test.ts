import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { matchPlayers } from "./match";
import { excelDate, nextFilename, rankOf, RankingWorkbook, WorkbookError, type DayEntry } from "./ranking";
import { evaluate, insertIntoFormula, offsetFormula, Sheet } from "./sheet";

const c = (ref: string, v: string | number | null, f?: string) => {
  if (f !== undefined) return `<c r="${ref}"><f>${f}</f><v>${v}</v></c>`;
  if (v === null) return `<c r="${ref}" s="1"/>`;
  return typeof v === "number" ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
};
const sheet = (rows: Record<number, string>, tail = "") =>
  `<worksheet><dimension ref="A1"/><sheetData>${Object.entries(rows).map(([n, x]) => `<row r="${n}">${x}</row>`).join("")}</sheetData>${tail}</worksheet>`;

/** Kleine Mappe wie das Original: drei Spieler, Spieltag 1 eingetragen, Spieltag 2 vorbereitet. */
function workbook() {
  const player = (r: number, name: string, d1: number | null, old: number, x: number) =>
    c(`A${r}`, 0, `COUNT(D${r}:O${r})`) + c(`B${r}`, 0, `SUM(D${r}:O${r})`) + c(`C${r}`, name) + c(`D${r}`, d1) + c(`E${r}`, null) +
    c(`R${r}`, 1) + c(`S${r}`, 0, `C${r}`) + c(`T${r}`, 0, `B${r}`) + c(`U${r}`, 0, `A${r}`) + c(`V${r}`, 0) + c(`X${r}`, x) + c(`Y${r}`, 0, `C${r}`) +
    c(`Z${r}`, 0, `AK${r}+AP${r}`) + c(`AA${r}`, 0, `AJ${r}+AO${r}`) + c(`AB${r}`, x) + c(`AJ${r}`, 0, `A${r}`) + c(`AK${r}`, 0, `B${r}`) + c(`AO${r}`, old ? 1 : 0) + c(`AP${r}`, old);
  const day = (n: number, extra = "") =>
    sheet({ 1: c("A1", "Teilnehmerliste"), 2: c("B2", n) + c("C2", extra ? 1 : 0, "COUNTA(C4:C35)") + c("H2", "xx"), 4: c("A4", 1) + extra }, '<mergeCells count="1"><mergeCell ref="A1:H1"/></mergeCells>');
  const ranking = sheet(
    {
      1: c("O1", 1),
      2: c("B2", 0, "SUM(D2:O2)") + c("D2", 0, "'1-TNL-Jul'!$C$2*5") + c("E2", 0, "'2-TNL-Aug'!$C$2*5") + c("R2", "alt") + c("X2", "alt") + c("AJ2", "Saison 2026 (14. Spielzeit)"),
      3: c("C3", "Name") + c("E3", "2.Turnier xx.08.26"),
      4: player(4, "Anna", 13, 0, 2),
      5: player(5, "Bert &amp; Co", null, 30, 1),
      6: player(6, "Cem", null, 0, 3),
      8: c("B8", 0, "SUM(D8:O8)") + c("E8", 0, "'2-TNL-Aug'!$C$2*5"),
    },
    '<conditionalFormatting sqref="A4:A6 A8:B8"/>',
  );
  return zipSync({
    "[Content_Types].xml": strToU8("<Types/>"),
    "xl/workbook.xml": strToU8(
      '<workbook><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="1-TNL-Jul" r:id="r1"/><sheet name="Turnier-Ranking" r:id="r3"/><sheet name="2-TNL-Aug" r:id="r2"/></sheets><definedNames><definedName localSheetId="1">x</definedName></definedNames><calcPr calcId="1"/></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8([1, 2, 3].map((n) => `<Relationship Id="r${n}" Target="worksheets/s${n}.xml"/>`).join("")),
    "xl/worksheets/s1.xml": strToU8(day(1, c("B4", "Anna") + c("C4", "x"))),
    "xl/worksheets/s2.xml": strToU8(day(2)),
    "xl/worksheets/s3.xml": strToU8(ranking),
  });
}
const entry = (name: string, place: number | null, points: number, more: Partial<DayEntry> = {}): DayEntry => ({ name, paid: true, rebuys: 0, luckyLoser: false, place, points, ...more });
const read = (data: Uint8Array, n: number) => new Sheet(strFromU8(unzipSync(data)[`xl/worksheets/s${n}.xml`]), []);
const dayTwo = { number: 2, date: "2026-08-15", finalPotWaived: false, finalFee: 5 };

describe("Formeln", () => {
  it("verschiebt nur relative Bezüge", () => {
    expect(offsetFormula("COUNTIF(D4:O4,13)+$A$1+'1-TNL'!$C$2*5", 3, 0)).toBe("COUNTIF(D7:O7,13)+$A$1+'1-TNL'!$C$2*5");
    expect(insertIntoFormula("SUM(D73:D75)+'x'!A80", 74, 2)).toBe("SUM(D73:D77)+'x'!A80");
  });
  it("löst gemeinsame Formeln auf und kennt nur einfache Rechnungen", () => {
    const s = new Sheet('<w><sheetData><row r="1"><c r="A1"><f t="shared" ref="A1:A2" si="0">B1</f><v>2</v></c><c r="B1"><v>2</v></c></row><row r="2"><c r="A2"><f t="shared" si="0"/><v>3</v></c><c r="B2"><v>3</v></c></row></sheetData></w>', []);
    expect(s.cell("A", 2)?.formula).toBe("B2");
    expect(evaluate("SUM(B1:B2)", s, () => undefined)).toBe(5);
    expect(evaluate("IF(A1,1,2)", s, () => undefined)).toBeUndefined();
  });
});

describe("Mappe ergänzen", () => {
  it("trägt Spieltag, Plätze, Vormonat und Finaltopf ein", () => {
    const book = new RankingWorkbook(workbook());
    expect([book.cycleNumber, book.lastDay()]).toEqual([14, 1]);
    book.addDay({ ...dayTwo, entries: [entry("Anna", 5, 0), entry("Bert & Co", 1, 13, { rebuys: 2, luckyLoser: true }), entry("Cem", 2, 11)] });
    const out = book.save();
    const r = read(out, 3);
    const list = [4, 5, 6].map((n) => [r.text("C", n), r.value("E", n), r.value("R", n), r.value("V", n), r.value("X", n), r.value("AB", n), r.value("Z", n)]);
    expect(list).toEqual([
      ["Anna", null, 1, 1, 2, 2, 13],
      ["Bert & Co", 13, 1, 2, 1, 1, 43],
      ["Cem", 11, 3, 2, 3, 3, 11],
    ]);
    expect(r.value("E", 2)).toBe(15);
    expect(r.text("E", 3)).toBe("2.Turnier\n15.08.26");
    const d = read(out, 2);
    expect(["B", "C", "D", "E", "G", "H"].map((x) => d.value(x, 5))).toEqual(["Bert & Co", "x", "xx", "x", 1, 13]);
    expect(d.value("G", 4)).toBeNull(); // Platz nur mit Punkten
    expect([d.value("H", 2), d.value("C", 2), d.text("P", 1)]).toEqual([excelDate("2026-08-15"), 3, "Allzeit - Top 50 - 15.08.2026"]);
    expect([3, 4, 5].map((n) => d.text("Q", n))).toEqual(["Bert & Co", "Anna", "Cem"]);
    const wb = strFromU8(unzipSync(out)["xl/workbook.xml"]);
    expect([...wb.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1])).toEqual(["1-TNL-Jul", "2-TNL-Aug", "Turnier-Ranking"]);
    expect(wb).toContain('localSheetId="2"');
    expect(new RankingWorkbook(out).lastDay()).toBe(2);
  });
  it("legt neue Spieler als Zeile an und rückt den Rest nach unten", () => {
    const book = new RankingWorkbook(workbook());
    book.addDay({ ...dayTwo, finalPotWaived: true, entries: [entry("Dora", 1, 13), entry("Cem", 2, 11)] });
    const out = book.save();
    const r = read(out, 3);
    expect([4, 5, 6, 7].map((n) => r.text("C", n))).toEqual(["Anna", "Dora", "Cem", "Bert & Co"]);
    expect(r.cell("B", 9)?.formula).toBe("SUM(D9:O9)");
    expect(r.cell("Z", 5)?.formula).toBe("AK5+AP5");
    expect(r.value("E", 2)).toBe(0);
    expect(r.tail).toContain('sqref="A4:A6 A9:B9"');
  });
  it("lehnt fremde Dateien und fehlende Blätter ab", () => {
    expect(() => new RankingWorkbook(strToU8("kein Excel"))).toThrow(WorkbookError);
    expect(() => new RankingWorkbook(workbook()).addDay({ ...dayTwo, number: 3, entries: [] })).toThrow("sheet 3");
  });
});

describe("Hilfen", () => {
  it("vergibt gleiche Plätze bei Gleichstand", () => {
    const rows = [[13, 1], [16, 2], [13, 1], [13, 2]];
    expect([...rankOf(rows, (r) => r[0], (r) => r[1]).values()]).toEqual([3, 1, 3, 2]);
  });
  it("bildet den nächsten Dateinamen", () => {
    expect(nextFilename("2026-12-22- Pastis Turnier-FY2026T05.xlsx", 6, "2026-12-30")).toBe("2026-12-30- Pastis Turnier-FY2026T06.xlsx");
    expect(nextFilename("Turnier.xlsx", 6, "2026-12-30")).toBe("Turnier-T06.xlsx");
  });
  it("ordnet Namen nur eindeutig zu", () => {
    const p = (id: string, nickname: string, ...aliases: string[]) => ({ id, nickname, aliases });
    const m = matchPlayers([p("1", "Marco D.", "Marco"), p("2", "Marco A.", "Marco"), p("3", "Andreas Mersch", "Andreas M.")], ["Marco D.", "Andreas M.", "Marco"]);
    expect(Object.fromEntries(m)).toEqual({ "1": "Marco D.", "2": "Marco", "3": "Andreas M." });
    expect(matchPlayers([p("1", "A", "X"), p("2", "B", "X")], ["X"]).size).toBe(0);
  });
});
