import { logAudit } from "@/lib/audit";
import { requireSuperadmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { extendWorkbook } from "@/lib/workbook/extend";
import { WorkbookError } from "@/lib/workbook/ranking";

const MAX_BODY = 6 * 1024 * 1024;

/**
 * Turnier-Excel fortschreiben (nur Super-Admins). Ohne `assign`: Prüfung als JSON; mit `assign` (JSON): ergänzte Datei.
 * Die hochgeladene Datei wird nur im Speicher verarbeitet und nicht abgelegt.
 */
export async function POST(request: Request) {
  const { supabase, user } = await requireSuperadmin();
  const t = await getDictionary();
  const e = t.workbook.errors;
  const fail = (error: string, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return fail(e.file);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(e.file);
  }
  const file = form.get("file");
  if (!(file instanceof File) || !file.size || file.size > MAX_BODY) return fail(e.file);
  let assign: Record<string, string> | null = null;
  const raw = form.get("assign");
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fail(e.generic);
      assign = Object.fromEntries(Object.entries(parsed).filter((x): x is [string, string] => typeof x[1] === "string"));
    } catch {
      return fail(e.generic);
    }
  }

  try {
    const { check, result } = await extendWorkbook(supabase, { name: file.name, data: new Uint8Array(await file.arrayBuffer()) }, assign);
    if (!assign) return Response.json(check, { headers: { "Cache-Control": "no-store" } });
    if (!result) return fail(t.workbook.upToDate);
    await logAudit(user.id, "workbook.extend", "cycle", null, { cycle: check.cycle, days: check.days.map((d) => d.number) });
    return new Response(new Uint8Array(result), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(check.filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof WorkbookError) return fail(fmt(e[error.code], { detail: error.detail }));
    console.error("Turnier-Excel:", error instanceof Error ? error.message : error);
    return fail(e.generic, 500);
  }
}
