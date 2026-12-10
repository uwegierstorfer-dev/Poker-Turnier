import Link from "next/link";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo, Suits } from "@/components/logo";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [settings, t, locale] = await Promise.all([getAppSettings(), getDictionary(), getLocale()]);
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-14">
      <div className="flex w-full max-w-md items-center justify-between">
        <Link href="/login">
          <Logo name={settings.club_name} />
        </Link>
        <LocaleSwitch locale={locale} />
      </div>
      <main className="mt-8 w-full max-w-md">{children}</main>
      <footer className="mt-auto flex flex-col items-center gap-2 pt-10 text-xs text-muted-foreground">
        <Suits />
        <div className="flex flex-wrap justify-center gap-4">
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
      </footer>
    </div>
  );
}
