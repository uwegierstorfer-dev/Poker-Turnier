import { getDictionary } from "@/lib/i18n";
import { LegalPage } from "../legal-page";

export const metadata = { title: "Datenschutz" };

export default async function PrivacyPage() {
  const t = await getDictionary();
  return (
    <LegalPage title={t.nav.privacy} draft={t.legal.draft}>
      <h2>1. Verantwortlicher</h2>
      <p>[Vorname Nachname], [Anschrift], E-Mail: [E-Mail-Adresse]</p>

      <h2>2. Welche Daten wir verarbeiten</h2>
      <ul>
        <li>Kontodaten: E-Mail-Adresse, Passwort (nur als sicherer Hash gespeichert), Rolle und Freigabestatus</li>
        <li>Freiwillige Angaben: Vorname, Nachname, Spielername, Mobilnummer, bevorzugte Sprache</li>
        <li>Turnierdaten: Teilnahmen, Platzierungen, Punkte, Nachkäufe und Ausscheide-Reihenfolge an Spieltagen</li>
        <li>Technische Daten: Server-Protokolle (z. B. IP-Adresse, Zeitpunkt, aufgerufene Seite) beim Hosting-Anbieter</li>
        <li>Änderungsprotokoll: welche Verwalterin oder welcher Verwalter wann welche Daten geändert hat</li>
      </ul>

      <h2>3. Zwecke und Rechtsgrundlagen</h2>
      <ul>
        <li>Bereitstellung der App und Organisation der Turniere (Art. 6 Abs. 1 lit. b DSGVO)</li>
        <li>Freiwillige Profilangaben auf Grundlage deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), jederzeit widerrufbar</li>
        <li>Sicherheit und Missbrauchsschutz, z. B. Server-Protokolle und Änderungsprotokoll (Art. 6 Abs. 1 lit. f DSGVO)</li>
      </ul>

      <h2>4. Sichtbarkeit innerhalb der Runde</h2>
      <p>
        Spielername, Platzierungen und Punkte sind für alle freigegebenen Mitglieder sichtbar. E-Mail-Adresse und Mobilnummer
        sehen nur Administratoren.
      </p>

      <h2>5. Empfänger und Auftragsverarbeiter</h2>
      <ul>
        <li>Hostinger International Ltd. (Hosting der Web-App, Serverstandort Deutschland)</li>
        <li>Supabase Inc. (Datenbank und Anmeldung, Serverstandort Frankfurt am Main)</li>
        <li>Versand von E-Mails über den E-Mail-Dienst von Hostinger</li>
      </ul>
      <p>Mit den Anbietern bestehen Verträge zur Auftragsverarbeitung nach Art. 28 DSGVO.</p>

      <h2>6. Passwortprüfung</h2>
      <p>
        Bei Registrierung und Passwortänderung prüfen wir, ob das Passwort in bekannten Datenlecks vorkommt. Dazu werden nur die
        ersten fünf Zeichen eines Hashwerts an den Dienst „Pwned Passwords“ übermittelt, niemals das Passwort selbst.
      </p>

      <h2>7. Cookies</h2>
      <p>
        Wir verwenden nur technisch notwendige Cookies für die Anmeldung und die gewählte Sprache (§ 25 Abs. 2 TDDDG). Es gibt
        kein Tracking und keine Werbung.
      </p>

      <h2>8. Speicherdauer</h2>
      <p>
        Kontodaten speichern wir, bis du dein Konto löschen lässt. Turnierergebnisse bleiben als Teil der Turnierhistorie erhalten;
        auf Wunsch werden sie nach Löschung des Kontos nur noch mit dem Spielernamen ohne Verbindung zu Kontaktdaten geführt.
      </p>

      <h2>9. Deine Rechte</h2>
      <p>
        Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und
        Widerspruch sowie auf Widerruf einer Einwilligung. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde
        beschweren.
      </p>
    </LegalPage>
  );
}
