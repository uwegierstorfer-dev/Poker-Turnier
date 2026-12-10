import { PrintButton } from "@/components/print-button";
import { ButtonLink } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n";

/** Export-Knöpfe (nur für Admins einblenden): Excel-Download und Druckansicht. */
export function AdminExport({ t, href, print = true }: { t: Dictionary; href: string; print?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <ButtonLink href={href} variant="secondary" prefetch={false}>
        ⬇ {t.export.excel}
      </ButtonLink>
      {print ? <PrintButton label={t.export.print} /> : null}
    </div>
  );
}
