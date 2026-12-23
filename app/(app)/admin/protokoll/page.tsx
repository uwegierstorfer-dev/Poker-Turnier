import { Card, EmptyState, PageHeader, ButtonLink } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function AuditLogPage() {
  const [{ supabase }, t, locale] = await Promise.all([requireAdmin(), getDictionary(), getLocale()]);
  const [{ data: entries }, { data: people }] = await Promise.all([
    supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(200),
    supabase.from("profiles").select("id, nickname, first_name, email"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, displayName(p)]));
  const dateFmt = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  });
  const label = (action: string) => (t.audit as Record<string, string>)[action] ?? action;
  const subject = (details: unknown) => {
    const d = details as Record<string, unknown> | null;
    // Datumsänderung eines Spieltags: Spieltag, altes und neues Datum
    if (typeof d?.day === "string" && typeof d.to === "string")
      return `${d.day}: ${typeof d.from === "string" ? formatDate(d.from, locale) : t.archive.dateUnknown} → ${formatDate(d.to, locale)}`;
    return typeof d?.email === "string" ? d.email : "";
  };

  return (
    <div>
      <PageHeader title={t.admin.log} description={t.admin.logSubtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Card className="rail overflow-x-auto">
        {entries?.length ? (
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">{t.admin.logWhen}</th>
                <th className="px-5 py-3 font-medium">{t.admin.logWho}</th>
                <th className="px-5 py-3 font-medium">{t.admin.logWhat}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{dateFmt.format(new Date(e.at))}</td>
                  <td className="px-5 py-3">{e.actor_id ? (names.get(e.actor_id) ?? "?") : "System"}</td>
                  <td className="px-5 py-3">
                    {label(e.action)}
                    {subject(e.details) ? <span className="text-muted-foreground"> · {subject(e.details)}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title={t.admin.logEmpty} />
        )}
      </Card>
    </div>
  );
}
