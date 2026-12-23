import "server-only";
import writeExcelFile from "write-excel-file/node";
import type { Row } from "write-excel-file/node";

export type SheetSpec = { sheet: string; header: string[]; rows: Row[]; widths?: number[] };

const bold = (value: string) => ({ value, fontWeight: "bold" as const });

/** Excel-Datei als Download-Antwort (erste Zeile fett und fixiert). */
export async function xlsxResponse(filename: string, sheets: SheetSpec[]): Promise<Response> {
  const buffer = await writeExcelFile(
    sheets.map((s) => ({
      sheet: s.sheet.replace(/[\\/?*[\]:]/g, "-").slice(0, 31) || "Daten",
      data: [s.header.map(bold), ...s.rows],
      columns: (s.widths ?? s.header.map(() => 14)).map((width) => ({ width })),
      stickyRowsCount: 1,
    })),
  ).toBuffer();
  const safe = filename.replace(/[^\w.-]+/g, "_");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safe}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const isoDate = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`) : null);

/** Zeitstempel in deutscher Ortszeit: Excel kennt keine Zeitzonen und zeigt sonst UTC. */
export function berlinTime(iso: string): Date {
  const p = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso));
  return new Date(`${p.replace(" ", "T")}Z`);
}
