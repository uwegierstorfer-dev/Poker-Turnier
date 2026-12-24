import { notFound } from "next/navigation";
import { Alert, Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/lib/i18n";
import { EditPlayerForm, MergePlayerForm } from "../forms";

export default async function EditPlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ hinweis?: string }>;
}) {
  const [{ id }, { hinweis }, { supabase, profile: me }, t] = await Promise.all([params, searchParams, requireAdmin(), getDictionary()]);
  // Notizen sind per Spaltenrecht für Browser-Schlüssel gesperrt; nach requireAdmin daher mit dem Secret Key lesen.
  const { data: player } = await createAdminClient().from("players").select("*").eq("id", id).maybeSingle();
  if (!player) notFound();
  const [{ data: aliases }, { data: profiles }, { data: others }, { count: resultCount }] = await Promise.all([
    supabase.from("player_aliases").select("alias, occurrences").eq("player_id", id).order("occurrences", { ascending: false }),
    supabase.from("profiles").select("id, email, nickname, first_name, player_id, role").eq("status", "active").order("email"),
    supabase.from("players").select("id, nickname").neq("id", id).order("nickname"),
    supabase.from("results").select("id", { count: "exact", head: true }).eq("player_id", id),
  ]);
  const linked = (profiles ?? []).find((p) => p.player_id === id);
  const accounts = (profiles ?? [])
    // Nur Benutzer-Konten: Admins und Super-Admins sind reine Verwaltungskonten ohne Spieler.
    .filter((p) => p.role === "user" && (!p.player_id || p.player_id === id))
    .map((p) => ({ id: p.id, label: `${displayName(p)} (${p.email})` }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={player.nickname}
        description={[player.first_name, player.last_name].filter(Boolean).join(" ") || undefined}
        action={
          <ButtonLink href="/admin/spieler" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      {hinweis === "zusammengefuehrt" ? <Alert tone="success">{t.players.merged}</Alert> : null}
      <Card className="rail">
        <CardHeader title={t.players.editPlayer} />
        <CardBody>
          <EditPlayerForm
            t={t}
            accounts={accounts}
            values={{
              id: player.id,
              nickname: player.nickname,
              first_name: player.first_name ?? "",
              last_name: player.last_name ?? "",
              notes: player.notes ?? "",
              is_active: player.is_active,
              profile_id: linked?.id ?? "",
            }}
          />
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={t.players.aliases} />
        <CardBody>
          {aliases?.length ? (
            <div className="flex flex-wrap gap-2">
              {aliases.map((a) => (
                <Badge key={a.alias}>
                  {a.alias}
                  {a.occurrences ? ` (${a.occurrences})` : ""}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t.players.noAliases}</p>
          )}
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={t.players.merge} />
        <CardBody>
          {me.role === "superadmin" || resultCount === 0 ? (
            <MergePlayerForm t={t} source={{ id: player.id, nickname: player.nickname }} others={others ?? []} />
          ) : (
            <p className="text-sm text-muted-foreground">{t.players.mergeSuperadmin}</p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
