import Link from "next/link";
import { logout } from "@/app/(auth)/actions";
import { BottomNav, TopNav, type NavItem } from "@/components/app-nav";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo, Suits } from "@/components/logo";
import { Alert } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ profile, isAdmin, adminNeedsMfa, isTimer }, settings, t, locale] = await Promise.all([
    // Timer-Konten kommen nur bis zur Timer-Seite; alle anderen Seiten leiten sie dorthin um.
    requireMember({ allowTimer: true }),
    getAppSettings(),
    getDictionary(),
    getLocale(),
  ]);

  const timerOnly: NavItem[] = [{ href: "/timer", label: t.nav.timer, icon: "⏱" }];
  const items: NavItem[] = isTimer ? timerOnly : [
    { href: "/", label: t.nav.home, icon: "♠" },
    { href: "/spieltage", label: t.nav.gameDays, icon: "🂡" },
    { href: "/ranglisten", label: t.nav.rankings, icon: "🏆" },
    { href: "/archiv", label: t.nav.archive, icon: "📚" },
    { href: "/auswertungen", label: t.nav.stats, icon: "📊" },
    { href: "/timer", label: t.nav.timer, icon: "⏱" },
  ];
  const mobile: NavItem[] = isTimer
    ? timerOnly
    : [...items.filter((i) => i.href !== "/auswertungen" && i.href !== "/archiv"), { href: "/profil", label: t.nav.profile, icon: "👤" }];

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Unter 1280 px (Tablets) rückt das Menü in eine zweite Zeile, sonst wird der Kopf breiter als der Bildschirm.
          Timer-Konten haben nur einen Menüpunkt und bleiben einzeilig. Bei wenig Höhe (Handy quer) scrollt der Kopf mit. */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur [@media(max-height:500px)]:static">
        <div className={cn("mx-auto flex min-h-14 max-w-6xl items-center gap-x-1 px-4 sm:gap-x-4", !isTimer && "flex-wrap md:pt-2 xl:flex-nowrap xl:pt-0")}>
          <Link href={isTimer ? "/timer" : "/"} className="shrink-0">
            <Logo name={settings.club_name} />
          </Link>
          <TopNav items={isAdmin ? [...items, { href: "/admin", label: t.nav.admin, icon: "⚙" }] : items} twoRows={!isTimer} />
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {isAdmin ? (
              <Link href="/admin" className="rounded-lg px-2 py-1 text-sm text-muted-foreground hover:text-foreground md:hidden">
                ⚙ {t.nav.admin}
              </Link>
            ) : null}
            <LocaleSwitch locale={locale} className="hidden shrink-0 sm:inline-flex" />
            {isTimer ? (
              <span className="hidden max-w-40 truncate px-2 py-1 text-sm text-muted-foreground md:block">{displayName(profile)}</span>
            ) : (
              <Link
                href="/profil"
                className="hidden max-w-40 truncate rounded-lg px-2 py-1 text-sm text-muted-foreground hover:text-foreground md:block"
              >
                {displayName(profile)}
              </Link>
            )}
            <form action={logout} className={cn("shrink-0", isTimer ? "-mr-2 sm:mr-0" : "hidden md:block")}>
              <button type="submit" className="rounded-lg px-2 py-1 text-xs text-muted-foreground sm:text-sm hover:bg-muted hover:text-foreground">
                {t.nav.logout}
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-6 md:pb-12">
        {adminNeedsMfa ? (
          <Alert tone="warning" className="mb-6">
            {t.mfa.adminBanner}{" "}
            <Link href="/profil/zwei-faktor" className="font-medium underline">
              {t.mfa.setUp} →
            </Link>
          </Alert>
        ) : null}
        {children}
      </main>
      <footer className="border-t border-border pb-24 pt-4 text-xs text-muted-foreground md:pb-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
          <Suits />
          <div className="flex flex-wrap gap-4">
            <Link href="/app-installieren" className="hover:text-foreground">
              {t.install.link}
            </Link>
            <Link href="/impressum" className="hover:text-foreground">
              {t.nav.imprint}
            </Link>
            <Link href="/datenschutz" className="hover:text-foreground">
              {t.nav.privacy}
            </Link>
          </div>
        </div>
      </footer>
      <BottomNav items={mobile} />
    </div>
  );
}
