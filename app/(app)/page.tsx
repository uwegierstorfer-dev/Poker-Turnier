import Link from "next/link";
import { Alert, Card, CardBody } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const [{ profile, isAdmin, supabase }, t, { hinweis }] = await Promise.all([requireMember(), getDictionary(), searchParams]);

  let pending = 0;
  if (isAdmin) {
    const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending");
    pending = count ?? 0;
  }

  const tiles = [
    { title: t.home.nextGameDay, text: t.home.nextGameDayEmpty, href: "/spieltage", suit: "♠" },
    { title: t.home.top25, text: t.home.dataSoon, href: "/ranglisten", suit: "♥" },
    { title: t.home.allTime, text: t.home.dataSoon, href: "/ranglisten", suit: "♣" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {hinweis === "passwort" ? <Alert tone="success">{t.auth.passwordChanged}</Alert> : null}
      <section className="rail relative overflow-hidden rounded-2xl bg-gradient-to-br from-felt-light/60 via-felt/70 to-card px-6 py-8 sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-6 -top-10 select-none text-[11rem] leading-none text-white/5">
          ♠
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">{fmt(t.home.greeting, { name: displayName(profile) })}</h1>
        <p className="mt-2 max-w-xl text-sm text-foreground/80 sm:text-base">{t.home.intro}</p>
      </section>

      {isAdmin && pending > 0 ? (
        <Alert tone="warning" className="flex flex-wrap items-center justify-between gap-2">
          <span>{fmt(t.home.adminHint, { count: pending })}</span>
          <Link href="/admin/nutzer" className="font-medium text-primary hover:underline">
            {t.home.adminHintLink} →
          </Link>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Link key={tile.title} href={tile.href} className="group">
            <Card className="rail h-full transition-colors group-hover:border-primary/60">
              <CardBody>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{tile.title}</h2>
                  <span aria-hidden className={tile.suit === "♥" ? "text-suit-red" : "text-muted-foreground"}>
                    {tile.suit}
                  </span>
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
