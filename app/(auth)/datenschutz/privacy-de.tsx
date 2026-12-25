import Link from "next/link";

/** Datenschutzerklärung, deutsche (verbindliche) Fassung. */
export function PrivacyDe({ operator, club }: { operator: React.ReactNode; club: string }) {
  return (
    <>
      <h2>1. Verantwortlicher</h2>
      {operator}

      <h2>2. Überblick</h2>
      <p>
        Diese Web-App organisiert die private Pokerrunde {club}: Spieltage, Anmeldungen, Ergebnisse, Ranglisten, Statistiken,
        Turnier-Timer und Benachrichtigungen. Sie steht nur freigegebenen Mitgliedern zur Verfügung. Ohne Anmeldung sind nur
        Login, Registrierung, Impressum, Datenschutz und die Installations-Anleitung erreichbar. Es gibt kein Tracking, keine
        Analyse-Werkzeuge und keine Werbung.
      </p>

      <h2>3. Konto und Profil</h2>
      <ul>
        <li>Kontodaten: E-Mail-Adresse, Passwort (nur als sicherer Hash beim Anmeldedienst gespeichert), Rolle, Freigabestatus, Zeitpunkte von Anlage und Freigabe.</li>
        <li>Profilangaben: Spielername (Pflicht), freiwillig Vorname, Nachname, Mobilnummer, bevorzugte Sprache.</li>
        <li>Verknüpfung deines Kontos mit deinem Spieler-Eintrag durch die Admins.</li>
        <li>Zeitpunkt und Fassung, zu denen du diese Datenschutzerklärung bei der Registrierung zur Kenntnis genommen hast (Nachweis der Information nach Art. 13 DSGVO).</li>
      </ul>
      <p>
        Rechtsgrundlage ist die Nutzung der App als Mitglied der Runde (Art. 6 Abs. 1 lit. b DSGVO), für freiwillige Angaben
        deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die du jederzeit widerrufen kannst, indem du die Angaben im Profil löschst.
      </p>

      <h2>4. Turnierdaten und Historie</h2>
      <p>
        Gespeichert werden Teilnahmen, Anmeldungen und Absagen, Tischeinteilung, Platzierungen, Punkte, Final Tables, Re-Buys,
        Lucky-Loser-Teilnahmen, die Reihenfolge des Ausscheidens und ob das Startgeld bezahlt wurde (nur als Häkchen, die App
        wickelt keine Zahlungen ab). Daraus berechnet die App Ranglisten, Statistiken, Spielerprofile und direkte Vergleiche.
      </p>
      <p>
        Die Turnierhistorie reicht bis 2012 zurück und wurde aus den Excel-Listen der Runde übernommen. Sie enthält auch
        Spielernamen von Personen, die kein Konto in der App haben. Rechtsgrundlage ist das berechtigte Interesse der Runde an
        einer vollständigen und nachvollziehbaren Turnierhistorie (Art. 6 Abs. 1 lit. f DSGVO). Wer nicht mehr namentlich geführt
        werden möchte, kann widersprechen (siehe Abschnitt 12); dann wird der Eintrag anonymisiert.
      </p>

      <h2>5. Wer sieht was?</h2>
      <ul>
        <li>Alle freigegebenen Mitglieder sehen Spielernamen, Spieltage, Anmeldungen, Ergebnisse, Ranglisten, Archiv und Timer.</li>
        <li>
          Spielerprofile mit Statistiken, direkte Vergleiche und Rekordlisten sind für Mitglieder sichtbar, solange du sie im
          Profil nicht verbirgst. Verborgen sehen sie nur du selbst und die Admins. Ranglisten und Archiv bleiben unverändert.
        </li>
        <li>E-Mail-Adresse und Mobilnummer sehen nur die Admins.</li>
        <li>
          Admins können Ranglisten, Spieltage und Spielerprofile als Excel-Datei exportieren oder drucken, um die Runde zu
          organisieren. Änderungen der Admins und Spielleiter werden mit Zeitpunkt und handelnder Person protokolliert (Art. 6 Abs. 1 lit. f
          DSGVO: Nachvollziehbarkeit und Schutz vor Fehlern oder Missbrauch).
        </li>
      </ul>

      <h2>6. Hosting und Datenbank</h2>
      <ul>
        <li>
          <strong>Hostinger International Ltd.</strong> (61 Lordou Vironos Street, 6023 Larnaca, Zypern) betreibt den Webserver
          und ein vorgeschaltetes Auslieferungsnetz (CDN). Der Webserver steht in Frankfurt am Main, Sicherungskopien werden
          in einem Rechenzentrum in Frankreich gespeichert. Dabei fallen Server-Protokolle an (IP-Adresse, Zeitpunkt, aufgerufene
          Seite, Browser-Angaben), die für Betrieb und Sicherheit nötig sind (Art. 6 Abs. 1 lit. f DSGVO).
        </li>
        {/* Entscheidung 11.12.2026: Die Poker-App bleibt auf Supabase Cloud. Nur falls sie doch umzieht, beim Umzug auf einen selbst betriebenen Supabase-Server (Hostinger-VPS, Düsseldorf) diesen Punkt ersetzen:
            Datenbank und Anmeldung dann auf einem eigenen Server von Hostinger in Düsseldorf, kein Drittland-Bezug mehr;
            Abschnitte 7 (Timer) und 8 (E-Mails) entsprechend anpassen und legal.updated hochsetzen. */}
        <li>
          <strong>Supabase Inc.</strong> (USA) stellt Datenbank und Anmeldung bereit. Die Daten liegen in einem Rechenzentrum in
          Frankfurt am Main. Ein Zugriff aus den USA, etwa zu Wartungszwecken, ist nicht völlig auszuschließen; dafür gelten die
          EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO).
        </li>
      </ul>
      <p>Beide Anbieter verarbeiten die Daten in unserem Auftrag (Art. 28 DSGVO).</p>

      <h2>7. Turnier-Timer</h2>
      <p>
        Damit der Timer auf allen Geräten gleich läuft, verbindet sich dein Browser auf den Timer- und Spieltagsseiten direkt mit
        Supabase (WebSocket) und fragt die Serverzeit ab. Dabei verarbeitet Supabase deine IP-Adresse. Töne erzeugt dein Gerät
        selbst; es werden keine Audiodateien von Dritten geladen.
      </p>

      <h2>8. E-Mails</h2>
      <p>
        Bestätigungs-, Einladungs- und Passwort-E-Mails verschickt der Anmeldedienst von Supabase. Infomails der Spielleitung
        werden über den Mailserver von Hostinger versendet. Verarbeitet werden dabei E-Mail-Adresse, Name und Inhalt der Nachricht.
      </p>

      <h2>9. Push-Benachrichtigungen</h2>
      <p>
        Benachrichtigungen erhältst du nur, wenn du sie im Profil für ein Gerät einschaltest (Einwilligung, Art. 6 Abs. 1 lit. a
        DSGVO). Gespeichert werden je Gerät die vom Browser erzeugte Empfangsadresse samt Schlüsseln, eine Kurzangabe zu Browser
        und Gerät sowie Zeitpunkte von Anmeldung und letzter Benachrichtigung.
      </p>
      <p>
        Zugestellt werden die Nachrichten über den Push-Dienst deines Browsers: Apple (iPhone, iPad, Safari), Google (Chrome,
        Android), Mozilla (Firefox) oder Microsoft (Edge). Der Inhalt ist verschlüsselt und nur auf deinem Gerät lesbar; der Dienst
        sieht die Empfangsadresse und den Zeitpunkt. Diese Anbieter können Daten auch in den USA verarbeiten. Nachrichten
        verschicken nur Admins, etwa zu neuen Spieltagen, Erinnerungen oder Finale-Einladungen.
      </p>
      <p>
        Du kannst Benachrichtigungen jederzeit im Profil oder in den Einstellungen deines Geräts abschalten. Geräte, die der
        Push-Dienst als nicht mehr erreichbar meldet, werden automatisch entfernt.
      </p>

      <h2>10. Passwortprüfung und Anmeldeschutz</h2>
      <p>
        Bei Registrierung und Passwortänderung prüfen wir, ob das Passwort in bekannten Datenlecks vorkommt. Dazu werden nur die
        ersten fünf Zeichen eines Hashwerts an den Dienst „Pwned Passwords“ (haveibeenpwned.com) übermittelt, niemals das Passwort
        selbst (Art. 6 Abs. 1 lit. f DSGVO: Schutz deines Kontos).
      </p>
      <p>
        Fehlgeschlagene Anmeldeversuche protokollieren wir mit eingegebener E-Mail-Adresse, Zeitpunkt und Grund (z. B. falsches
        Passwort), um Missbrauch und Anmeldeprobleme zu erkennen (Art. 6 Abs. 1 lit. f DSGVO). Diese Einträge sieht nur der
        Betreiber; sie werden nach 30 Tagen automatisch gelöscht.
      </p>
      <p>
        Wenn du die Zwei-Faktor-Anmeldung einrichtest (für Admins Pflicht, sonst freiwillig), speichert der Anmeldedienst von
        Supabase einen geheimen Schlüssel für deine Authenticator-App sowie Zeitpunkte der Einrichtung und der Code-Abfragen.
        Der Schlüssel wird nur beim Einrichten einmal angezeigt (QR-Code). Die Codes erzeugt deine App auf deinem Gerät; die
        App selbst übermittelt nichts an uns (Art. 6 Abs. 1 lit. f DSGVO: Schutz deines Kontos und der Verwaltung). Der
        Schlüssel wird gelöscht, wenn du die Zwei-Faktor-Anmeldung entfernst, ein Super-Admin sie zurücksetzt oder das Konto
        gelöscht wird.
      </p>

      <h2>11. Cookies und Speicher im Browser</h2>
      <p>
        Wir verwenden nur technisch notwendige Cookies für die Anmeldung und die gewählte Sprache (§ 25 Abs. 2 Nr. 2 TDDDG). Für
        Benachrichtigungen und die Installation als App registriert der Browser einen Service Worker; er dient nur dem Empfang
        von Benachrichtigungen. Schriften und Programmteile werden vom eigenen Server geladen, nicht von Dritten.
      </p>

      <h2>12. Speicherdauer</h2>
      <ul>
        <li>Konto und Profilangaben: bis das Konto auf deinen Antrag oder durch einen Admin gelöscht wird.</li>
        <li>Anträge auf Auskunft oder Löschung mit Begründungen: bis das Konto gelöscht wird; die Begründung des Admins bleibt im Änderungsprotokoll.</li>
        <li>Geräte für Benachrichtigungen: bis du sie abschaltest, der Push-Dienst sie als abgelaufen meldet oder das Konto gelöscht wird.</li>
        <li>Turnierergebnisse: dauerhaft als Teil der Historie, nach Löschung des Kontos ohne Verbindung zu Kontaktdaten.</li>
        <li>Änderungsprotokoll: solange es zur Nachvollziehbarkeit der Turnierverwaltung nötig ist; mit der Löschung des Kontos entfernen wir deine E-Mail-Adresse daraus.</li>
        <li>Fehlgeschlagene Anmeldeversuche: 30 Tage.</li>
        <li>Server-Protokolle: nach den Fristen des Hosting-Anbieters.</li>
      </ul>

      <h2>13. Deine Rechte</h2>
      <p>
        Du hast das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art.
        18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen aufgrund berechtigter Interessen (Art. 21 DSGVO)
        sowie auf Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft.
      </p>
      <p>
        Vieles kannst du direkt in der App erledigen: Im <Link href="/profil">Profil</Link> änderst du deine Angaben, verbirgst
        dein Spielerprofil und beantragst unter „Meine Daten“ eine Excel-Datei mit allen zu dir gespeicherten Daten oder die
        Löschung deines Kontos. Ein Admin bearbeitet den Antrag, spätestens innerhalb eines Monats. Einen Grund musst du nicht
        angeben; wird ein Antrag abgelehnt, nennen wir dir die Gründe. Servicekonten
        (Spielleiter, Timer) haben diese Funktion nicht. Dafür und für alles andere genügt eine E-Mail an den Verantwortlichen (Abschnitt 1).
      </p>
      <p>
        Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, insbesondere in dem Bundesland, in dem du wohnst.
      </p>

      <h2>14. Keine automatisierten Entscheidungen</h2>
      <p>
        Es gibt keine automatisierte Entscheidungsfindung oder Profilbildung im Sinne von Art. 22 DSGVO. Punkte, Ranglisten und
        Statistiken werden nach festen Turnierregeln berechnet; die Tischverteilung wird zufällig ausgelost.
      </p>
    </>
  );
}
