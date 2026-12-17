import { requireMember } from "@/lib/auth";

/** Vollbild-Ansichten (TV/Tablet) ohne Menü; nur für freigegebene Mitglieder. */
export default async function TvLayout({ children }: { children: React.ReactNode }) {
  await requireMember({ allowTimer: true });
  return <main className="min-h-dvh p-3 sm:p-5">{children}</main>;
}
