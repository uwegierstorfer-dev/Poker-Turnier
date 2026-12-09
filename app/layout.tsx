import type { Metadata, Viewport } from "next";
import { getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getAppSettings();
  return {
    title: { default: settings.club_name, template: `%s · ${settings.club_name}` },
    description: "Spieltage, Ranglisten und Turnier-Timer",
    appleWebApp: { capable: true, title: settings.club_name, statusBarStyle: "black-translucent" },
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#07110c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="antialiased">
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
