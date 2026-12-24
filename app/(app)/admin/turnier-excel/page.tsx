import { ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireSuperadmin } from "@/lib/auth";
import { getDictionary, getLocale } from "@/lib/i18n";
import { WorkbookForm } from "./workbook-form";

export default async function WorkbookPage() {
  const [, t, locale] = await Promise.all([requireSuperadmin(), getDictionary(), getLocale()]);
  const w = t.workbook;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={w.subtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Card className="rail">
        <CardHeader title={w.uploadTitle} description={w.uploadText} />
        <CardBody>
          <WorkbookForm t={t} locale={locale} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={w.whatTitle} />
        <CardBody>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {w.what.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
