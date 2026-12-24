/**
 * Kleines Lese- und Schreibwerkzeug für ein Tabellenblatt (Office Open XML). Bearbeitet das vorhandene XML, damit Formate,
 * Kommentare und alles andere aus der Original-Mappe erhalten bleiben.
 */
export type Value = string | number | null;
export type Cell = { col: number; style: string | null; value: Value; formula: string | null; raw: string | null };
export type Row = { attrs: string; cells: Map<number, Cell> };

export const colIndex = (letters: string) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export function colName(index: number): string {
  let name = "";
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export const decodeXml = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[e]!;
  });
export const encodeXml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const attr = (attrs: string, name: string) => attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? null;

/** Text aus <si> bzw. <is>: alle <t>, ohne Lautschrift (<rPh>). */
export const richText = (xml: string) =>
  decodeXml([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

const REF = /('(?:[^']|'')*'!|[A-Za-z_][\w.]*!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(\w])/g;

/** Verschiebt relative Bezüge, wie Excel es bei gemeinsamen Formeln (shared formulas) tut. */
export const offsetFormula = (formula: string, dRow: number, dCol: number) =>
  formula.replace(REF, (_, sheet = "", absCol, col, absRow, row) =>
    `${sheet}${absCol}${absCol ? col : colName(colIndex(col) + dCol)}${absRow}${absRow ? row : Number(row) + dRow}`);

/** Bezüge im eigenen Blatt anpassen, wenn vor `before` Zeilen eingefügt werden. */
export const insertIntoFormula = (formula: string, before: number, count: number) =>
  formula.replace(REF, (all, sheet, absCol, col, absRow, row) =>
    sheet || Number(row) < before ? all : `${absCol}${col}${absRow}${Number(row) + count}`);

export class Sheet {
  rows = new Map<number, Row>();
  head: string;
  tail: string;

  constructor(xml: string, shared: string[]) {
    const start = xml.match(/<sheetData\s*\/?>/);
    if (!start || start.index === undefined) throw new Error("sheetData fehlt");
    const from = start.index + start[0].length;
    const empty = start[0].endsWith("/>");
    const to = empty ? from : xml.indexOf("</sheetData>", from);
    this.head = xml.slice(0, start.index);
    this.tail = xml.slice(empty ? to : to + "</sheetData>".length);
    const groups = new Map<string, { formula: string; row: number; col: number }>();
    for (const r of xml.slice(from, to).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = Number(attr(r[1], "r"));
      const cells = new Map<number, Cell>();
      for (const c of (r[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = colIndex(attr(c[1], "r")!.replace(/\d+/, ""));
        const type = attr(c[1], "t");
        const body = c[2] ?? "";
        const v = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];
        let value: Value = null;
        if (type === "s") value = v === undefined ? null : (shared[Number(v)] ?? "");
        else if (type === "inlineStr") value = richText(body);
        else if (type === "str" || type === "e") value = v === undefined ? null : decodeXml(v);
        else if (v !== undefined) value = Number(v);
        const f = body.match(/<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/);
        let formula = f ? decodeXml(f[2] ?? "") : null;
        if (f && attr(f[1], "t") === "shared") {
          const si = attr(f[1], "si")!;
          if (formula) groups.set(si, { formula, row, col });
          else {
            const g = groups.get(si);
            formula = g ? offsetFormula(g.formula, row - g.row, col - g.col) : null;
          }
        }
        cells.set(col, { col, style: attr(c[1], "s"), value, formula, raw: f && attr(f[1], "t") === "shared" ? null : c[0] });
      }
      this.rows.set(row, { attrs: r[1].replace(/\s(?:r|spans)="[^"]*"/g, ""), cells });
    }
  }

  cell(col: string, row: number) {
    return this.rows.get(row)?.cells.get(colIndex(col));
  }
  value(col: string, row: number): Value {
    return this.cell(col, row)?.value ?? null;
  }
  text(col: string, row: number): string {
    const v = this.value(col, row);
    return v === null ? "" : String(v).trim();
  }
  number(col: string, row: number): number {
    return Number(this.value(col, row)) || 0;
  }
  /** Setzt Wert bzw. Formel; das Format bleibt, wenn keines angegeben ist. */
  set(col: string, row: number, change: { value?: Value; formula?: string | null; style?: string | null }) {
    let r = this.rows.get(row);
    if (!r) this.rows.set(row, (r = { attrs: "", cells: new Map() }));
    const index = colIndex(col);
    const old = r.cells.get(index);
    r.cells.set(index, {
      col: index,
      style: change.style !== undefined ? change.style : (old?.style ?? null),
      value: change.value !== undefined ? change.value : (old?.value ?? null),
      formula: change.formula !== undefined ? change.formula : change.value !== undefined ? null : (old?.formula ?? null),
      raw: null,
    });
  }

  toXml(): string {
    const numbers = [...this.rows.keys()].sort((a, b) => a - b);
    let maxCol = 1;
    const body = numbers.map((n) => {
      const row = this.rows.get(n)!;
      const cells = [...row.cells.values()].sort((a, b) => a.col - b.col);
      const xml = cells.map((c) => {
        maxCol = Math.max(maxCol, c.col);
        return cellXml(c, n);
      });
      return `<row r="${n}"${row.attrs}>${xml.join("")}</row>`;
    });
    const dimension = `<dimension ref="A1:${colName(maxCol)}${numbers.at(-1) ?? 1}"/>`;
    return `${this.head.replace(/<dimension\b[^>]*\/>/, dimension)}<sheetData>${body.join("")}</sheetData>${this.tail}`;
  }
}

function cellXml(c: Cell, row: number): string {
  const ref = `${colName(c.col)}${row}`;
  if (c.raw) return c.raw.replace(/(<c\b[^>]*?\sr=")[^"]*"/, `$1${ref}"`);
  const start = `<c r="${ref}"${c.style !== null ? ` s="${c.style}"` : ""}`;
  if (c.formula !== null) {
    const f = `<f>${encodeXml(c.formula)}</f>`;
    if (typeof c.value === "string") return `${start} t="str">${f}<v>${encodeXml(c.value)}</v></c>`;
    return `${start}>${f}${c.value === null ? "" : `<v>${c.value}</v>`}</c>`;
  }
  if (c.value === null) return `${start}/>`;
  if (typeof c.value === "number") return `${start}><v>${c.value}</v></c>`;
  return `${start} t="inlineStr"><is><t xml:space="preserve">${encodeXml(c.value)}</t></is></c>`;
}

/**
 * Berechnet die Formeln, die im Blatt „Turnier-Ranking“ vorkommen (Summen von Bezügen, SUM, COUNT, COUNTIF, Bezug × Zahl),
 * damit auch Vorschau-Programme ohne Neuberechnung richtige Werte zeigen. undefined = Formel nicht bekannt.
 */
export function evaluate(formula: string, sheet: Sheet, other: (name: string) => Sheet | undefined): Value | undefined {
  const range = formula.match(/^(SUM|COUNTIF|COUNT)\(\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)(?:,(\d+))?\)$/);
  if (range) {
    const values: Value[] = [];
    for (let r = Number(range[3]); r <= Number(range[5]); r++)
      for (let c = colIndex(range[2]); c <= colIndex(range[4]); c++) values.push(sheet.value(colName(c), r));
    const numbers = values.filter((v): v is number => typeof v === "number");
    if (range[1] === "SUM") return numbers.reduce((a, b) => a + b, 0);
    if (range[1] === "COUNT") return numbers.length;
    return numbers.filter((v) => v === Number(range[6])).length;
  }
  const single = formula.match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (single) return sheet.value(single[1], Number(single[2])) ?? 0;
  if (/^[A-Z]+\d+(\+[A-Z]+\d+)+$/.test(formula))
    return formula.split("+").reduce((sum, ref) => sum + sheet.number(ref.replace(/\d+/, ""), Number(ref.replace(/\D+/, ""))), 0);
  const product = formula.match(/^(?:'((?:[^']|'')+)'|(\w+))!\$?([A-Z]+)\$?(\d+)\*(\d+)$/);
  if (product) {
    const target = other(product[1]?.replace(/''/g, "'") ?? product[2]);
    return target ? target.number(product[3], Number(product[4])) * Number(product[5]) : undefined;
  }
  return undefined;
}
