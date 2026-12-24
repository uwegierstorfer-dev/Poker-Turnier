import Link from "next/link";
import { Badge, Card, CardBody, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export default async function AdminPage() {
  const [{ supabase, profile }, t] = await Promise.all([requireAdmin(), getDictionary()]);
  const { count: pending } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending").not("email_confirmed_at", "is", null);
  const { count: requests } = await supabase.from("account_requests").select("id", { count: "exact", head: true }).eq("status", "open");
  const tiles = [
    { href: "/admin/nutzer", title: t.admin.users, text: t.admin.usersSubtitle, badge: pending ? `${pending} ${t.admin.pending}` : null },
    { href: "/admin/antraege", title: t.admin.requests, text: t.admin.requestsSubtitle, badge: requests ? `${requests} ${t.admin.requestStatus.open}` : null },
    { href: "/admin/spieler", title: t.admin.players, text: t.admin.playersSubtitle, badge: null },
    { href: "/admin/kasse", title: t.admin.cash, text: t.admin.cashSubtitle, badge: null },
    ...(profile.role === "superadmin" ? [{ href: "/admin/turnier-excel", title: t.admin.workbook, text: t.admin.workbookSubtitle, badge: null }] : []),
    { href: "/admin/push", title: t.admin.push, text: t.admin.pushSubtitle, badge: null },
    { href: "/admin/blinds", title: t.admin.blinds, text: t.admin.blindsSubtitle, badge: null },
    { href: "/admin/einstellungen", title: t.admin.settings, text: t.admin.settingsSubtitle, badge: null },
    { href: "/admin/protokoll", title: t.admin.log, text: t.admin.logSubtitle, badge: null },
  ];
  return (
    <div>
      <PageHeader title={t.admin.title} description={t.admin.subtitle} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href} className="group">
            <Card className="rail h-full transition-colors group-hover:border-primary/60">
              <CardBody>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold">{tile.title}</h2>
                  {tile.badge ? <Badge tone="warning">{tile.badge}</Badge> : null}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{tile.text}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
