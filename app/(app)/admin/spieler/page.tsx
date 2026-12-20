import Link from "next/link";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, Input, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { CreatePlayerForm } from "./forms";

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ supabase }, t, locale, { q }] = await Promise.all([requireAdmin(), getDictionary(), getLocale(), searchParams]);
  const [{ data: players }, { data: totals }, { data: aliases }, { data: profiles }] = await Promise.all([
    supabase.from("players").select("id, nickname, first_name, last_name, is_active").order("nickname"),
    supabase.rpc("player_totals"),
    supabase.from("player_aliases").select("player_id, alias"),
    supabase.from("profiles").select("player_id, email").not("player_id", "is", null),
  ]);
  const stats = new Map((totals ?? []).map((s) => [s.player_id, s]));
  const accounts = new Map((profiles ?? []).map((p) => [p.player_id, p.email]));
  const needle = (q ?? "").trim().toLowerCase();
  const aliasHits = new Set(
    needle ? (aliases ?? []).filter((a) => a.alias.toLowerCase().includes(needle)).map((a) => a.player_id) : [],
  );
  const list = (players ?? []).filter(
    (p) =>
      !needle ||
      [p.nickname, p.first_name, p.last_name].some((v) => v?.toLowerCase().includes(needle)) ||
      aliasHits.has(p.id),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.players.title}
        description={t.players.subtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Card className="rail">
        <CardHeader title={t.players.newPlayer} />
        <CardBody>
          <CreatePlayerForm t={t} />
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader
          title={fmt(t.players.count, { n: list.length })}
          action={
            <form className="flex gap-2" role="search">
              <Input name="q" defaultValue={q ?? ""} placeholder={t.players.searchPlaceholder} aria-label={t.players.search} className="h-8 w-52" />
            </form>
          }
        />
        <CardBody className="px-2 pt-3 sm:px-5">
          {list.length === 0 ? (
            <EmptyState title={t.players.empty} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">{t.players.nickname}</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">{t.players.firstName}</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">{t.players.lastName}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.players.games}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.players.points}</th>
                    <th className="hidden px-3 py-2 font-medium md:table-cell">{t.players.account}</th>
                    <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">{t.players.lastPlayed}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => {
                    const s = stats.get(p.id);
                    return (
                      <tr key={p.id} className="border-b border-border/60 last:border-0">
                        <td className="px-3 py-2">
                          <Link href={`/admin/spieler/${p.id}`} className="font-medium text-primary hover:underline">
                            {p.nickname}
                          </Link>
                          {!p.is_active ? (
                            <Badge className="ml-2" tone="neutral">
                              {t.players.inactive}
                            </Badge>
                          ) : null}
                        </td>
                        <td className="hidden px-3 py-2 sm:table-cell">{p.first_name ?? ""}</td>
                        <td className="hidden px-3 py-2 sm:table-cell">{p.last_name ?? ""}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{s?.games ?? 0}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{s?.points ?? 0}</td>
                        <td className="hidden truncate px-3 py-2 text-muted-foreground md:table-cell">{accounts.get(p.id) ?? ""}</td>
                        <td className="hidden px-3 py-2 text-right text-muted-foreground sm:table-cell">
                          {formatDate(s?.last_played, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
