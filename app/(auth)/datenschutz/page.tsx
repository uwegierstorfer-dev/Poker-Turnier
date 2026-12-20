import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings, operatorComplete } from "@/lib/settings";
import { LegalPage, OperatorAddress } from "../legal-page";
import { PrivacyDe } from "./privacy-de";
import { PrivacyEn } from "./privacy-en";

export const metadata = { title: "Datenschutz" };

export default async function PrivacyPage() {
  const [t, locale, s] = await Promise.all([getDictionary(), getLocale(), getAppSettings()]);
  const de = locale === "de";
  const operator = (
    <OperatorAddress s={s} missing={t.legal.missing} labels={{ email: de ? "E-Mail" : "Email", phone: de ? "Telefon" : "Phone" }} />
  );
  return (
    <LegalPage
      title={t.nav.privacy}
      back={t.common.back}
      draft={operatorComplete(s) ? null : t.legal.draft}
      note={de ? null : t.legal.binding}
      updated={t.legal.updated}
    >
      {de ? <PrivacyDe operator={operator} club={s.club_name} /> : <PrivacyEn operator={operator} club={s.club_name} />}
    </LegalPage>
  );
}
