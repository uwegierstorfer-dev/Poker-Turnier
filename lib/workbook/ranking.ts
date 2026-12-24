import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { attr, colIndex, colName, decodeXml, evaluate, insertIntoFormula, offsetFormula, richText, Sheet, type Row } from "./sheet";

/** Fachliche Fehler mit Schlüssel für die Übersetzung (`t.workbook.errors`). */
export class WorkbookError extends Error {
  constructor(
    public code: "file" | "structure" | "sheet" | "formula" | "tooMany" | "date" | "name",
    public detail = "",
  ) {
    super(`${code} ${detail}`.trim());
  }
}

export type DayEntry = { name: string; paid: boolean; rebuys: number; luckyLoser: boolean; place: number | null; points: number };
export type DayInput = { number: number; date: string; finalPotWaived: boolean; finalFee: number; entries: DayEntry[] };
type PlayerRow = { name: string; row: number; points: (number | null)[] };

const RANKING = "Turnier-Ranking";
const FIRST = 4; // erste Spielerzeile
const DAY_ROWS = 32; // Teilnehmerzeilen 4 bis 35, so weit zählt die Formel in C2
const MAX_FILE = 5 * 1024 * 1024;
const MAX_UNPACKED = 80 * 1024 * 1024;
const dayCol = (n: number) => colName(colIndex("D") + n - 1);

export const excelDate = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000) + 25569;
const longDate = (iso: string) => iso.split("-").reverse().join(".");
const shortDate = (iso: string) => `${iso.slice(8)}.${iso.slice(5, 7)}.${iso.slice(2, 4)}`;

/** Platz wie in der App: Punkte, dann Final Tables, sonst gleicher Platz. */
export function rankOf<T>(rows: T[], points: (r: T) => number, tables: (r: T) => number): Map<T, number> {
  return new Map(rows.map((r) => [r, 1 + rows.filter((o) => points(o) > points(r) || (points(o) === points(r) && tables(o) > tables(r))).length]));
}

/** Neuer Dateiname nach dem Muster „2026-12-22- Pastis Turnier-FY2026T05.xlsx“. */
export function nextFilename(name: string, day: number, today: string): string {
  const base = name.replace(/\.xlsx$/i, "").replace(/\s*\(\d+\)$/, "");
  const t = `T${String(day).padStart(2, "0")}`;
  const numbered = /T\d{1,2}(?!\d)(?!.*T\d)/.test(base) ? base.replace(/T\d{1,2}(?!\d)(?!.*T\d)/, t) : `${base}-${t}`;
  return `${numbered.replace(/^\d{4}-\d{2}-\d{2}/, today)}.xlsx`;
}

/** Turnier-Mappe: liest den Stand und ergänzt Spieltage in einer Kopie. */
export class RankingWorkbook {
  private files: Record<string, Uint8Array>;
  private shared: string[];
  private sheets: { name: string; path: string }[];
  private open = new Map<string, Sheet>();
  readonly cycleNumber: number;

  constructor(data: Uint8Array) {
    if (data.length > MAX_FILE) throw new WorkbookError("file");
    let unpacked = 0;
    try {
      this.files = unzipSync(data, {
        filter: (f) => {
          unpacked += f.originalSize;
          if (unpacked > MAX_UNPACKED) throw new Error("zu groß");
          return true;
        },
      });
    } catch {
      throw new WorkbookError("file");
    }
    if (!this.files["xl/workbook.xml"] || !this.files["xl/_rels/workbook.xml.rels"]) throw new WorkbookError("file");
    this.shared = this.files["xl/sharedStrings.xml"]
      ? [...this.read("xl/sharedStrings.xml").matchAll(/<si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => richText(m[1] ?? ""))
      : [];
    const targets = new Map(
      [...this.read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)>/g)].map((m) => [attr(m[1], "Id"), attr(m[1], "Target") ?? ""]),
    );
    this.sheets = [...this.read("xl/workbook.xml").matchAll(/<sheet\b([^>]*)>/g)].map((m) => {
      const target = targets.get(attr(m[1], "r:id")) ?? "";
      return { name: decodeXml(attr(m[1], "name") ?? ""), path: target.startsWith("/") ? target.slice(1) : `xl/${target}` };
    });
    const r = this.ranking;
    const season = r.text("AJ", 2).match(/(\d+)\.\s*Spielzeit/);
    if (!season || r.text("C", 3) !== "Name" || !this.players().length) throw new WorkbookError("structure");
    this.cycleNumber = Number(season[1]);
  }

  private read(path: string) {
    return strFromU8(this.files[path]);
  }
  private find(name: string): Sheet | undefined {
    const info = this.sheets.find((s) => s.name === name);
    if (!info || !this.files[info.path]) return undefined;
    let sheet = this.open.get(info.path);
    if (!sheet) this.open.set(info.path, (sheet = new Sheet(this.read(info.path), this.shared)));
    return sheet;
  }
  private get ranking(): Sheet {
    const s = this.find(RANKING);
    if (!s) throw new WorkbookError("structure");
    return s;
  }
  private daySheet(n: number) {
    const info = this.sheets.find((s) => s.name.startsWith(`${n}-TNL-`));
    const sheet = info && this.find(info.name);
    if (!info || !sheet) throw new WorkbookError("sheet", String(n));
    return { name: info.name, sheet };
  }

  /** Spieler im Ranking mit ihren Punkten je Spieltag (null = kein Eintrag). */
  players(): PlayerRow[] {
    const r = this.ranking;
    const list: PlayerRow[] = [];
    for (let row = FIRST; r.text("C", row); row++) {
      const points = Array.from({ length: 12 }, (_, i) => {
        const v = r.value(dayCol(i + 1), row);
        return typeof v === "number" ? v : null;
      });
      list.push({ name: r.text("C", row), row, points });
    }
    return list;
  }

  /** Letzter Spieltag, der im Ranking oder auf seinem Blatt schon eingetragen ist (0 = keiner). */
  lastDay(): number {
    const players = this.players();
    for (let n = 12; n > 0; n--) {
      if (players.some((p) => p.points[n - 1] !== null)) return n;
      const info = this.sheets.find((s) => s.name.startsWith(`${n}-TNL-`));
      const sheet = info && this.find(info.name);
      if (sheet) for (let r = FIRST; r < FIRST + DAY_ROWS; r++) if (sheet.text("B", r)) return n;
    }
    return 0;
  }

  /** Ergänzt einen Spieltag: Teilnehmerblatt, Ranking, Vormonatsplätze und die Listen auf dem Teilnehmerblatt. */
  addDay(day: DayInput) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) throw new WorkbookError("date", String(day.number));
    if (day.entries.length > DAY_ROWS) throw new WorkbookError("tooMany", String(day.number));
    const { name: sheetName } = this.daySheet(day.number);
    const known = new Set(this.players().map((p) => p.name));
    const added = [...new Set(day.entries.map((e) => e.name.trim()).filter((n) => !known.has(n)))];
    if (added.some((n) => !n)) throw new WorkbookError("name");
    if (added.length) this.insertPlayers(added);
    this.updateRanking(day);
    this.fillDaySheet(day);
    this.moveRankingBehind(sheetName);
  }

  /** Neue Spieler als Zeilen direkt unter dem letzten Spieler, alles darunter rückt nach unten. */
  private insertPlayers(names: string[]) {
    const r = this.ranking;
    const last = this.players().at(-1)!.row;
    const at = last + 1;
    const count = names.length;
    const template = r.rows.get(last)!;
    const moved = new Map<number, Row>();
    for (const [n, row] of r.rows) {
      for (const c of row.cells.values()) {
        if (!c.formula) continue;
        const formula = insertIntoFormula(c.formula, at, count);
        if (formula !== c.formula) Object.assign(c, { formula, raw: null });
      }
      moved.set(n >= at ? n + count : n, row);
    }
    names.forEach((name, i) => {
      const cells: Row["cells"] = new Map();
      for (const c of template.cells.values()) {
        const col = colName(c.col);
        const day = c.col >= colIndex("D") && c.col <= colIndex("O");
        // Rangplätze, Vormonat und frühere Spielzeiten beginnen bei 0
        const value = col === "C" ? name : c.formula !== null || (!day && typeof c.value === "number") ? 0 : null;
        cells.set(c.col, { ...c, raw: null, value, formula: c.formula === null ? null : offsetFormula(c.formula, i + 1, 0) });
      }
      moved.set(at + i, { attrs: template.attrs, cells });
    });
    r.rows = moved;
    const shift = (n: number) => (n >= at ? n + count : n);
    r.tail = r.tail.replace(/<conditionalFormatting\b[^>]*>|<sortState\b[^>]*>|<sortCondition\b[^>]*>|<mergeCell\b[^>]*>/g, (tag) =>
      tag.replace(/\b(sqref|ref)="([^"]*)"/, (_, key, refs: string) => `${key}="${refs.replace(/([A-Z]+)(\d+)/g, (_m, c, n) => `${c}${shift(Number(n))}`)}"`),
    );
    this.moveComments(shift);
  }

  private updateRanking(day: DayInput) {
    const r = this.ranking;
    const col = dayCol(day.number);
    const players = this.players();
    const table = (upTo: number) => {
      const rows = players.map((p) => {
        const own = p.points.slice(0, upTo).filter((v): v is number => v !== null);
        const season = own.reduce((a, b) => a + b, 0);
        // Frühere Spielzeiten = Gesamt minus laufende Spielzeit (Formeln in Z und AA)
        const allPoints = this.earlier(p.row, "Z");
        const allTables = this.earlier(p.row, "AA");
        return { p, points: season, tables: own.length, total: allPoints + season, totalTables: allTables + own.length };
      });
      const season = rankOf(rows, (x) => x.points, (x) => x.tables);
      const allTime = rankOf(rows, (x) => x.total, (x) => x.totalTables);
      return new Map(rows.map((x) => [x.p, { ...x, rank: season.get(x)!, allTime: allTime.get(x)! }]));
    };
    const before = table(day.number - 1);
    const points = new Map(day.entries.filter((e) => e.points > 0).map((e) => [e.name.trim(), e.points]));
    for (const p of players) p.points[day.number - 1] = points.get(p.name) ?? null;
    const now = table(day.number);

    const order = [...players].sort((a, b) => {
      const [x, y] = [now.get(a)!, now.get(b)!];
      return y.points - x.points || y.tables - x.tables || a.name.localeCompare(b.name, "de");
    });
    const source = new Map(players.map((p) => [p, r.rows.get(p.row)!]));
    // Die ersten zehn sind farbig hinterlegt: Muster aus den bisherigen Zeilen, je Liste
    const sample = (c: string) => {
      const pick = (top: boolean) => players.find((p) => r.number(c, p.row) > 0 && r.number(c, p.row) <= 10 === top);
      return { top: pick(true), rest: pick(false) };
    };
    const looks = [
      { from: colIndex("R"), to: colIndex("V"), ...sample("R"), rank: (p: PlayerRow) => now.get(p)!.rank },
      { from: colIndex("X"), to: colIndex("AB"), ...sample("X"), rank: (p: PlayerRow) => now.get(p)!.allTime },
    ];
    const target = new Map<number, number>();
    const rows = order.map((p, i) => {
      const row = FIRST + i;
      target.set(p.row, row);
      const own = source.get(p)!;
      const place = source.get(players[i])!; // Zeile, die bisher an dieser Stelle stand
      const cells: Row["cells"] = new Map();
      for (const c of own.cells.values()) {
        let style = c.style;
        const look = looks.find((l) => c.col >= l.from && c.col <= l.to);
        const model = look && (look.rank(p) <= 10 ? look.top : look.rest);
        if (model) style = source.get(model)!.cells.get(c.col)?.style ?? c.style;
        else if (c.col <= colIndex("V")) style = place.cells.get(c.col)?.style ?? c.style;
        const formula = c.formula === null ? null : offsetFormula(c.formula, row - p.row, 0);
        const same = style === c.style && formula === c.formula;
        cells.set(c.col, { ...c, style, formula, raw: same ? c.raw : null });
      }
      return { row, attrs: place.attrs, cells };
    });
    for (const { row, attrs, cells } of rows) r.rows.set(row, { attrs, cells });
    order.forEach((p, i) => {
      const row = FIRST + i;
      const [n, b] = [now.get(p)!, before.get(p)!];
      r.set(col, row, { value: p.points[day.number - 1] });
      r.set("R", row, { value: n.rank });
      r.set("V", row, { value: day.number === 1 ? 0 : b.rank });
      r.set("X", row, { value: n.allTime });
      r.set("AB", row, { value: b.allTime });
    });
    this.moveComments((n) => target.get(n) ?? n);

    r.set("O", 1, { value: excelDate(day.date) });
    r.set("R", 2, { value: `Top 25 - ${longDate(day.date)}` });
    r.set("X", 2, { value: `Allzeit - Top 50 - ${longDate(day.date)}` });
    const played = day.number > 1 ? (r.cell(dayCol(day.number - 1), 3)?.style ?? null) : undefined;
    r.set(col, 3, { value: `${day.number}.Turnier\n${shortDate(day.date)}`, style: played });
    const end = FIRST + players.length - 1;
    r.tail = r.tail.replace(
      /(<sortState\b[^>]*?)\bref="[A-Z]+\d+:([A-Z]+)\d+"([^>]*>)[\s\S]*?<\/sortState>/,
      (_, a, lastCol, b) =>
        `${a}ref="A${FIRST}:${lastCol}${end}"${b}<sortCondition descending="1" ref="B${FIRST}:B${end}"/><sortCondition descending="1" ref="A${FIRST}:A${end}"/><sortCondition ref="C${FIRST}:C${end}"/></sortState>`,
    );
    // Betrag für den Finaltopf je Teilnehmer (steht als Faktor in der Formel)
    for (const c of [...r.rows.values()].flatMap((x) => [...x.cells.values()]))
      if (colName(c.col) === col && c.formula?.includes("$C$2*")) {
        const formula = c.formula.replace(/\*\d+$/, `*${day.finalFee}`);
        if (formula !== c.formula) Object.assign(c, { formula, raw: null });
      }
  }

  /** Summe früherer Spielzeiten aus der Gesamt-Formel ohne den Bezug auf die laufende (AJ/AK). */
  private earlier(row: number, col: "Z" | "AA"): number {
    const r = this.ranking;
    const formula = r.cell(col, row)?.formula;
    if (!formula || !/^[A-Z]+\d+(\+[A-Z]+\d+)*$/.test(formula)) throw new WorkbookError("formula", `${RANKING}!${col}${row}`);
    const current = col === "Z" ? "AK" : "AJ";
    const refs = formula.split("+").map((x) => ({ col: x.replace(/\d+/, ""), row: Number(x.replace(/\D+/, "")) }));
    if (!refs.some((x) => x.col === current) || refs.some((x) => x.row !== row)) throw new WorkbookError("formula", `${RANKING}!${col}${row}`);
    return refs.filter((x) => x.col !== current).reduce((s, x) => s + r.number(x.col, x.row), 0);
  }

  private fillDaySheet(day: DayInput) {
    const { sheet } = this.daySheet(day.number);
    const r = this.ranking;
    const previous = this.sheets.find((s) => s.name.startsWith(`${day.number - 1}-TNL-`));
    const model = previous ? this.find(previous.name) : undefined;
    day.entries.forEach((e, i) => {
      const row = FIRST + i;
      sheet.set("B", row, { value: e.name.trim() });
      sheet.set("C", row, { value: e.paid ? "x" : null });
      sheet.set("D", row, { value: e.rebuys > 0 ? "x".repeat(Math.min(e.rebuys, 20)) : null });
      sheet.set("E", row, { value: e.luckyLoser ? "x" : null });
      sheet.set("G", row, { value: e.points > 0 ? e.place : null });
      sheet.set("H", row, { value: e.points > 0 ? e.points : null });
    });
    sheet.set("H", 2, { value: excelDate(day.date) });
    // C2 zählt die Teilnehmer für den Finaltopf; bei Verzicht bleibt das Feld leer (wie beim 3. Spieltag 2026)
    if (day.finalPotWaived) sheet.set("C", 2, { value: null });
    else sheet.set("C", 2, { value: day.entries.filter((e) => e.paid).length, formula: `COUNTA(C${FIRST}:C${FIRST + DAY_ROWS - 1})` });
    this.recalculate(r);

    const players = this.players();
    const byAllTime = [...players].sort((a, b) => r.number("X", a.row) - r.number("X", b.row) || a.name.localeCompare(b.name, "de"));
    const top = this.players()[0].row;
    const style = (from: string, row: number) => r.cell(from, row)?.style ?? null;
    const block = (to: string[], from: string[], titleRow: string, order: PlayerRow[]) => {
      to.forEach((c, i) => {
        sheet.set(c, 1, { value: i === 0 ? r.text(titleRow, 2) : null, style: style(from[i], 2) });
        sheet.set(c, 2, { value: r.value(from[i], 3), style: style(from[i], 3) });
        order.forEach((p, k) => {
          const v = r.value(from[i], p.row);
          sheet.set(c, 3 + k, { value: v, style: style(from[i], titleRow === "R" ? top + k : p.row) });
        });
      });
    };
    block(["J", "K", "L", "M", "N"], ["R", "S", "T", "U", "V"], "R", players);
    block(["P", "Q", "R", "S", "T"], ["X", "Y", "Z", "AA", "AB"], "X", byAllTime);

    // Aussehen wie beim zuletzt ausgefüllten Teilnehmerblatt: Titelzeile, Registerfarbe, Zeilenhöhe, Spaltenbreiten
    if (model) {
      for (const c of "ABCDEFGH") sheet.set(c, 1, { style: model.cell(c, 1)?.style ?? null });
      const cols = model.head.match(/<cols>[\s\S]*?<\/cols>/)?.[0];
      if (cols) sheet.head = sheet.head.replace(/<cols>[\s\S]*?<\/cols>/, () => cols);
      const tab = model.head.match(/<tabColor\b[^>]*\/>/)?.[0];
      if (tab) sheet.head = sheet.head.replace(/<tabColor\b[^>]*\/>/, tab);
    }
    const second = sheet.rows.get(2)!;
    second.attrs = `${second.attrs.replace(/\s(?:ht|customHeight)="[^"]*"/g, "")} ht="34" customHeight="1"`;
    const merges = ["J1:N1", "P1:T1"].filter((m) => !sheet.tail.includes(`ref="${m}"`)).map((m) => `<mergeCell ref="${m}"/>`);
    sheet.tail = sheet.tail.replace(/<mergeCells\b[^>]*>([\s\S]*?)<\/mergeCells>/, (_, inner: string) => {
      const all = inner + merges.join("");
      return `<mergeCells count="${all.match(/<mergeCell\b/g)!.length}">${all}</mergeCells>`;
    });
  }

  /** Berechnet die gespeicherten Formelwerte neu, zweimal wegen Verweisen auf andere Formeln. */
  private recalculate(sheet: Sheet) {
    for (let pass = 0; pass < 3; pass++)
      for (const row of sheet.rows.values())
        for (const c of row.cells.values()) {
          if (!c.formula) continue;
          const value = evaluate(c.formula, sheet, (name) => this.find(name));
          if (value !== undefined && value !== c.value) Object.assign(c, { value, raw: null });
        }
  }

  /** Kommentare hängen an der Zelle und müssen mit ihrer Spielerzeile umziehen. */
  private moveComments(target: (row: number) => number) {
    const path = this.sheets.find((s) => s.name === RANKING)!.path;
    const rels = path.replace(/([^/]+)$/, "_rels/$1.rels");
    if (!this.files[rels]) return;
    for (const m of this.read(rels).matchAll(/<Relationship\b([^>]*)>/g)) {
      const type = attr(m[1], "Type") ?? "";
      const file = `xl/${(attr(m[1], "Target") ?? "").replace(/^(\.\.\/|\/xl\/)/, "")}`;
      if (!this.files[file]) continue;
      if (type.endsWith("/comments"))
        this.write(file, this.read(file).replace(/(<comment\b[^>]*?\bref="[A-Z]+)(\d+)"/g, (_, a, n) => `${a}${target(Number(n))}"`));
      else if (type.endsWith("/vmlDrawing"))
        this.write(
          file,
          this.read(file).replace(/<x:ClientData ObjectType="Note">[\s\S]*?<\/x:ClientData>/g, (note) => {
            const row = Number(note.match(/<x:Row>(\d+)<\/x:Row>/)?.[1] ?? NaN);
            if (Number.isNaN(row)) return note;
            const diff = target(row + 1) - (row + 1);
            return note.replace(/<x:Row>\d+/, `<x:Row>${row + diff}`).replace(/(<x:Anchor>)([^<]*)/, (_, a, list: string) => {
              const v = list.split(",").map((x) => Number(x.trim()));
              if (v.length !== 8 || v.some(Number.isNaN)) return a + list;
              v[2] = Math.max(0, v[2] + diff);
              v[6] = Math.max(1, v[6] + diff);
              return a + v.join(", ");
            });
          }),
        );
    }
  }

  /** Reiterfolge wie gewohnt: das Ranking steht direkt hinter dem zuletzt gespielten Spieltag. */
  private moveRankingBehind(name: string) {
    let xml = this.read("xl/workbook.xml");
    const tags = [...xml.matchAll(/<sheet\b[^>]*\/>/g)].map((m) => m[0]);
    const names = tags.map((x) => decodeXml(attr(x, "name") ?? ""));
    const order = names.map((_, i) => i).filter((i) => names[i] !== RANKING);
    order.splice(order.indexOf(names.indexOf(name)) + 1, 0, names.indexOf(RANKING));
    const index = (old: string) => String(order.indexOf(Number(old)));
    xml = xml
      .replace(/<sheets>[\s\S]*?<\/sheets>/, () => `<sheets>${order.map((i) => tags[i]).join("")}</sheets>`)
      .replace(/\blocalSheetId="(\d+)"/g, (_, n) => `localSheetId="${index(n)}"`)
      .replace(/\bactiveTab="(\d+)"/, (_, n) => `activeTab="${index(n)}"`);
    this.write("xl/workbook.xml", xml);
  }

  private write(path: string, xml: string) {
    this.files[path] = strToU8(xml);
  }

  /** Fertige Datei. Excel rechnet beim Öffnen einmal vollständig neu. */
  save(): Uint8Array {
    for (const [path, sheet] of this.open) this.write(path, sheet.toXml());
    let xml = this.read("xl/workbook.xml");
    if (/<calcPr\b/.test(xml)) xml = xml.replace(/<calcPr\b([^>]*?)(?:\sfullCalcOnLoad="[^"]*")?([^>]*?)\/>/, `<calcPr$1$2 fullCalcOnLoad="1"/>`);
    this.write("xl/workbook.xml", xml);
    if (this.files["xl/calcChain.xml"]) {
      delete this.files["xl/calcChain.xml"];
      this.write("[Content_Types].xml", this.read("[Content_Types].xml").replace(/<Override\b[^>]*calcChain[^>]*\/>/, ""));
      this.write("xl/_rels/workbook.xml.rels", this.read("xl/_rels/workbook.xml.rels").replace(/<Relationship\b[^>]*calcChain[^>]*\/>/, ""));
    }
    return zipSync(this.files, { level: 6 });
  }
}

