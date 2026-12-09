import { getDictionary } from "@/lib/i18n";
import { LegalPage } from "../legal-page";

export const metadata = { title: "Impressum" };

export default async function ImprintPage() {
  const t = await getDictionary();
  return (
    <LegalPage title={t.nav.imprint} draft={t.legal.draft}>
      <h2>Angaben gemäß § 5 DDG</h2>
      <p>
        [Vorname Nachname]
        <br />
        [Straße Hausnummer]
        <br />
        [PLZ Ort]
      </p>
      <h2>Kontakt</h2>
      <p>E-Mail: [E-Mail-Adresse]</p>
      <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
      <p>[Vorname Nachname], Anschrift wie oben</p>
      <h2>Hinweis</h2>
      <p>
        Diese Web-App dient ausschließlich der Organisation einer privaten Pokerrunde. Es wird nicht um Geld gespielt, das über
        die Deckung von Kosten und Preisen innerhalb der Runde hinausgeht; die App vermittelt keine Glücksspiele.
      </p>
    </LegalPage>
  );
}
