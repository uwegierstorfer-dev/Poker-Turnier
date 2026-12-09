import { Placeholder } from "@/components/placeholder";
import { getDictionary } from "@/lib/i18n";

export default async function Page() {
  const t = await getDictionary();
  return <Placeholder title={t.nav.gameDays} heading={t.placeholder.title} text={t.placeholder.gameDays} />;
}
