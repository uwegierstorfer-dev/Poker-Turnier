import Link from "next/link";
import { getDictionary } from "@/lib/i18n";

export const metadata = { title: "App installieren" };

/** Anleitung: App aufs Handy (Home-Bildschirm) und Push-Benachrichtigungen einschalten. Öffentlich erreichbar. */
export default async function InstallPage() {
  const t = await getDictionary();
  const s = t.install;
  const sections = [
    { icon: "📱", title: s.iphone.title, steps: s.iphone.steps, note: s.iphone.note },
    { icon: "🤖", title: s.android.title, steps: s.android.steps, note: s.android.note },
    { icon: "🔔", title: s.push.title, steps: s.push.steps, note: s.push.note },
  ];
  return (
    <div className="rail rounded-2xl bg-card/90 p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold">{s.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{s.intro}</p>
      {sections.map((sec) => (
        <section key={sec.title} className="mt-7">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {sec.icon ? <span aria-hidden>{sec.icon}</span> : null}
            {sec.title}
          </h2>
          <ol className="mt-3 flex flex-col gap-2.5">
            {sec.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {sec.note ? <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{sec.note}</p> : null}
        </section>
      ))}
      <section className="mt-7">
        <h2 className="text-base font-semibold">{s.problems.title}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-foreground/85">
          {s.problems.items.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <Link href="/profil" className="font-medium text-primary hover:underline">
          {s.toProfile} →
        </Link>
        <Link href="/" className="text-muted-foreground hover:text-foreground">
          {s.toStart}
        </Link>
      </div>
    </div>
  );
}
