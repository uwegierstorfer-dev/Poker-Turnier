import { Alert, Badge, ButtonLink, Card, CardHeader, PageHeader } from "@/components/ui";
import { answerDue, canDecide } from "@/lib/account-requests";
import { displayName, requireAdmin } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { OpenRequests } from "./decision-form";

/** Anträge der Mitglieder auf Datenauskunft und Kontolöschung. */
export default async function AccountRequestsPage() {
  const [{ supabase, profile: me, user }, t, locale] = await Promise.all([requireAdmin(), getDictionary(), getLocale()]);
  const [{ data: open }, { data: done }, { data: profiles }] = await Promise.all([
    supabase.from("account_requests").select("*").eq("status", "open").order("created_at"),
    supabase.from("account_requests").select("*").in("status", ["approved", "rejected"]).order("decided_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id, nickname, first_name, last_name, email, role"),
  ]);
  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const name = (id: string | null) => {
    const p = id ? people.get(id) : null;
    return p ? displayName(p) : "?";
  };
  const dateFmt = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeZone: "Europe/Berlin" });
  const date = (d: string | Date) => dateFmt.format(new Date(d));

  const info = (r: Tables<"account_requests">) => {
    const p = people.get(r.user_id);
    return (
      <div className="flex flex-col gap-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-medium">{name(r.user_id)}</span>
          <span className="text-muted-foreground">{[p?.first_name, p?.last_name].filter(Boolean).join(" ")}</span>
          <Badge tone={r.kind === "delete" ? "danger" : "primary"}>{t.admin.requestKind[r.kind]}</Badge>
        </div>
        <p className="text-muted-foreground">
          {p?.email} · {fmt(t.admin.requestedOn, { date: date(r.created_at) })}
          {r.status === "open" ? ` · ${fmt(t.admin.answerBy, { date: date(answerDue(r.created_at)) })}` : ""}
        </p>
        <p className="whitespace-pre-line">
          <span className="text-muted-foreground">{t.admin.memberReason}: </span>
          {r.reason ?? t.admin.noReason}
        </p>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.admin.requests}
        description={t.admin.requestsSubtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Alert tone="neutral">{t.admin.requestsLaw}</Alert>
      <Card className="rail">
        <CardHeader title={t.admin.requestsOpen} />
        <OpenRequests
          t={t}
          items={(open ?? []).map((r) => ({
            id: r.id,
            kind: r.kind,
            confirmText: fmt(t.admin.confirmDelete, { name: name(r.user_id) }),
            allowed: canDecide(me.role, people.get(r.user_id)?.role ?? "superadmin", r.user_id === user.id, r.kind),
            info: info(r),
          }))}
        />
      </Card>
      <Card className="rail">
        <CardHeader title={t.admin.requestsDone} />
        {done?.length ? (
          <ul className="divide-y divide-border">
            {done.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 px-5 py-4 text-sm">
                {info(r)}
                <p className="whitespace-pre-line">
                  <span className="text-muted-foreground">
                    {fmt(t.admin.decidedOn, { status: t.admin.requestStatus[r.status], date: date(r.decided_at!), name: name(r.decided_by) })}:{" "}
                  </span>
                  {r.decision_reason}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">{t.admin.requestsNoneDone}</p>
        )}
      </Card>
    </div>
  );
}
