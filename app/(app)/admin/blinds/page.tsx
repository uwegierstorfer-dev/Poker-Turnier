import { ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { parseLevels } from "@/lib/timer";
import { TemplateEditor } from "./editor";

export default async function BlindsPage() {
  const [{ supabase }, t] = await Promise.all([requireAdmin(), getDictionary()]);
  const { data } = await supabase.from("blind_templates").select("kind, levels");
  const kinds = [
    { kind: "main", title: t.timer.mainTimer, note: t.timer.mainNote },
    { kind: "ll", title: t.timer.llTimer, note: t.timer.llNote },
    { kind: "final", title: t.timer.finalTimer, note: t.timer.finalNote },
  ] as const;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.timer.templates.title}
        description={t.timer.templates.subtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      {kinds.map((k) => (
        <Card key={k.kind} className="rail">
          <CardHeader title={k.title} description={k.note} />
          <CardBody>
            <TemplateEditor t={t} kind={k.kind} levels={parseLevels(data?.find((d) => d.kind === k.kind)?.levels)} />
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
