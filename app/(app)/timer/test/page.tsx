import { PageHeader } from "@/components/ui";
import { ButtonLink } from "@/components/ui";
import { requireDayControl } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseLevels } from "@/lib/timer";
import { timerLabels } from "@/lib/timer-page";
import { TestTimer } from "./test-timer";

export const metadata = { title: "Test-Timer" };

/** Test-Timer: läuft nur im Browser dieses Geräts, ohne Spieltag und ohne Schreibzugriff auf die Datenbank. */
export default async function TimerTestPage() {
  await requireDayControl();
  const t = await getDictionary();
  const { data } = await createAdminClient().from("blind_templates").select("kind, levels");
  const templates = Object.fromEntries((data ?? []).map((r) => [r.kind, parseLevels(r.levels)]));
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t.timer.test.title}
        description={t.timer.test.subtitle}
        action={
          <ButtonLink href="/timer" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <TestTimer
        labels={timerLabels(t)}
        texts={t.timer.test}
        controls={t.timer.controls}
        titles={{ main: t.timer.mainTimer, ll: t.timer.llTimer, final: t.timer.finalTimer }}
        notes={{ main: t.timer.mainNote, ll: t.timer.llNote, final: t.timer.finalNote }}
        templates={{ main: templates.main ?? [], ll: templates.ll ?? [], final: templates.final ?? [] }}
      />
    </div>
  );
}
