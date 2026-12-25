import Link from "next/link";
import { ConfirmSubmitButton, SubmitButton } from "@/components/submit-button";
import { Alert, Badge, Card, CardBody, CardHeader, EmptyState, PageHeader, ButtonLink } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";
import { getDictionary, getLocale } from "@/lib/i18n";
import { assignableRoles, canApprove, canManage } from "@/lib/roles";
import { approveUser, blockUser, unblockUser } from "../actions";
import { InviteForm } from "../forms";

type Profile = Tables<"profiles">;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const [{ supabase, profile: me, user }, t, locale, { hinweis }] = await Promise.all([requireAdmin(), getDictionary(), getLocale(), searchParams]);
  const [{ data: profiles }, { data: invitations }, { data: linkedPlayers }] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase.from("invitations").select("id, email, role, created_at").is("accepted_at", null).order("created_at", { ascending: false }),
    supabase.from("players").select("id, nickname"),
  ]);
  const playerName = new Map((linkedPlayers ?? []).map((pl) => [pl.id, pl.nickname]));
  const all = profiles ?? [];
  const pending = all.filter(canApprove);
  const dateFmt = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeZone: "Europe/Berlin" });
  const tone = { active: "success", pending: "warning", blocked: "danger" } as const;

  const actions = (p: Profile) => {
    if (!canManage(me.role, p.role, p.id === user.id)) return null;
    return (
      <div className="flex flex-wrap justify-end gap-2">
        {canApprove(p) ? (
          <form action={approveUser}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton size="sm">{t.admin.approve}</SubmitButton>
          </form>
        ) : null}
        {p.status === "blocked" ? (
          <form action={unblockUser}>
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton size="sm" variant="secondary">
              {t.admin.unblock}
            </SubmitButton>
          </form>
        ) : (
          <form action={blockUser}>
            <input type="hidden" name="id" value={p.id} />
            <ConfirmSubmitButton size="sm" variant="ghost" confirmText={t.admin.confirmBlock}>
              {t.admin.block}
            </ConfirmSubmitButton>
          </form>
        )}
        <Link href={`/admin/nutzer/${p.id}`} className="inline-flex h-8 items-center rounded-lg px-3 text-sm text-primary hover:bg-muted">
          {t.admin.edit}
        </Link>
      </div>
    );
  };

  const row = (p: Profile) => (
    <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{displayName(p)}</span>
          {[p.first_name, p.last_name].some(Boolean) ? (
            <span className="text-sm text-muted-foreground">
              {p.first_name} {p.last_name}
            </span>
          ) : null}
          <Badge tone={tone[p.status]}>{p.status === "pending" && !p.email_confirmed_at ? t.admin.emailUnconfirmed : t.status[p.status]}</Badge>
          {p.role !== "user" ? <Badge tone="primary">{t.roles[p.role]}</Badge> : null}
        </div>
        <p className="mt-0.5 text-sm">
          {p.player_id ? (
            <>
              <span className="text-muted-foreground">{t.admin.playerName}: </span>
              <Link href={`/admin/spieler/${p.player_id}`} className="font-medium text-primary hover:underline">
                {playerName.get(p.player_id) ?? "?"}
              </Link>
            </>
          ) : p.role === "user" ? (
            <span className="text-muted-foreground">{t.admin.noPlayer}</span>
          ) : null}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {p.email}
          {p.phone ? ` · ${p.phone}` : ""} · {t.admin.registered} {dateFmt.format(new Date(p.created_at))}
        </p>
      </div>
      {actions(p)}
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.admin.users} description={t.admin.usersSubtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      {hinweis === "geloescht" ? <Alert tone="success">{t.admin.deleteServiceDone}</Alert> : null}
      {hinweis === "bereinigung" ? <Alert tone="warning">{t.admin.deleteServiceScrub}</Alert> : null}

      {pending.length ? (
        <Card className="rail border-warning/40">
          <CardHeader title={`${t.admin.pending} (${pending.length})`} />
          <ul className="mt-2 divide-y divide-border">{pending.map(row)}</ul>
        </Card>
      ) : null}

      <Card className="rail">
        <CardHeader title={t.admin.inviteTitle} description={t.admin.inviteHint} />
        <CardBody>
          <InviteForm t={t} roles={assignableRoles(me.role)} />
          {me.role === "superadmin" ? (
            <>
              <p className="mt-3 text-xs text-muted-foreground">{t.admin.roleHint}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.admin.directorRoleHint}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.admin.timerRoleHint}</p>
            </>
          ) : null}
          {invitations?.length ? (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="text-sm font-medium">{t.admin.invitations}</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                {invitations.map((i) => (
                  <li key={i.id}>
                    {i.email} · {t.roles[i.role]} · {dateFmt.format(new Date(i.created_at))}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card className="rail">
        <CardHeader title={`${t.admin.allUsers} (${all.length})`} />
        {all.length ? <ul className="mt-2 divide-y divide-border">{all.map(row)}</ul> : <EmptyState title={t.admin.noUsers} />}
      </Card>
    </div>
  );
}
