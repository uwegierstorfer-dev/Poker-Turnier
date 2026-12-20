import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings, operatorComplete } from "@/lib/settings";
import { LegalPage, OperatorAddress } from "../legal-page";

export const metadata = { title: "Impressum" };

export default async function ImprintPage() {
  const [t, locale, s] = await Promise.all([getDictionary(), getLocale(), getAppSettings()]);
  const de = locale === "de";
  const labels = { email: de ? "E-Mail" : "Email", phone: de ? "Telefon" : "Phone" };
  return (
    <LegalPage
      title={t.nav.imprint}
      back={t.common.back}
      draft={operatorComplete(s) ? null : t.legal.draft}
      note={de ? null : t.legal.binding}
      updated={t.legal.updated}
    >
      {de ? (
        <>
          <h2>Angaben gemäß § 5 DDG</h2>
          <OperatorAddress s={s} missing={t.legal.missing} labels={labels} />
          <h2>Hinweis</h2>
          <p>
            Diese Web-App dient ausschließlich der Organisation einer privaten Pokerrunde ({s.club_name}) und steht nur deren
            Mitgliedern zur Verfügung. Sie bietet selbst kein Glücksspiel an und wickelt keine Zahlungen ab.
          </p>
          <h2>Haftung für Inhalte und Links</h2>
          <p>
            Die Inhalte wurden mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität, insbesondere von
            Ranglisten und Statistiken, wird keine Gewähr übernommen. Für Inhalte verlinkter fremder Seiten sind deren Betreiber
            verantwortlich.
          </p>
        </>
      ) : (
        <>
          <h2>Information pursuant to Section 5 DDG (German Digital Services Act)</h2>
          <OperatorAddress s={s} missing={t.legal.missing} labels={labels} />
          <h2>Note</h2>
          <p>
            This web app is used solely to organise a private poker group ({s.club_name}) and is available to its members only. It
            does not offer gambling itself and does not process payments.
          </p>
          <h2>Liability for content and links</h2>
          <p>
            The content was created with care. No guarantee is given for accuracy, completeness or timeliness, in particular of
            rankings and statistics. The operators of linked external pages are responsible for their content.
          </p>
        </>
      )}
    </LegalPage>
  );
}
