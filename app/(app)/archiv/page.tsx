import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";

export default async function ArchivePage() {
  const [{ supabase }, t, locale] = await Promise.all([requireMember(), getDictionary(), getLocale()]);
  const [{ data: cycles }, { data: days }] = await Promise.all([
    supabase.from("cycles").select("*").order("number", { ascending: false }),
    supabase.from("game_days").select("cycle_id").eq("kind", "regular").eq("status", "closed"),
  ]);
  const list = cycles ?? [];
  const leaders = await Promise.all(
    list.map(async (c) => {
      const { data } = await supabase.rpc("standings", { p_cycle_id: c.id });
      return (data ?? []).filter((r) => r.rank === 1 && r.points > 0);
    }),
  );
  const dayCount = new Map<string, number>();
  for (const d of days ?? []) dayCount.set(d.cycle_id, (dayCount.get(d.cycle_id) ?? 0) + 1);

  return (
    <div>
      <PageHeader title={t.archive.title} description={t.archive.subtitle} />
      {list.length === 0 ? (
        <Card>
          <EmptyState title={t.rankings.empty} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c, i) => (
            <Link key={c.id} href={`/archiv/${c.number}`} className="group">
              <Card className="rail h-full transition-colors group-hover:border-primary/60">
                <CardBody>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">#{c.number}</p>
                      <h2 className="font-display text-xl font-semibold">{c.label}</h2>
                    </div>
                    <Badge tone={c.status === "running" ? "success" : "neutral"}>{t.archive[c.status]}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {fmt(t.archive.gameDays, { n: dayCount.get(c.id) ?? 0 })}
                    {c.starts_on ? ` · ${formatDate(c.starts_on, locale)} – ${formatDate(c.ends_on, locale)}` : ""}
                  </p>
                  {leaders[i].length ? (
                    <p className="mt-1 text-sm">
                      <span className="text-muted-foreground">{c.status === "running" ? t.archive.leader : t.archive.winner}: </span>
                      <span className="font-medium">{leaders[i].map((l) => l.nickname).join(", ")}</span>
                      <span className="text-muted-foreground"> ({leaders[i][0].points})</span>
                    </p>
                  ) : null}
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
