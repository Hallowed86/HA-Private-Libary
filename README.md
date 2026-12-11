# Private Bibliothek für Home Assistant

[Installation mit HACS](#installation-mit-hacs) · [English documentation](README.en.md) · [Änderungsverlauf](CHANGELOG.md) · [MIT-Lizenz](LICENSE)

Verwalte deine Büchersammlung, Vorbestellungen und deinen Lesefortschritt direkt in Home Assistant. Die folgenden Live-Aufnahmen zeigen, wo du die Funktionen findest und wie du sie nutzt.

![Startseite der Privaten Bibliothek im hellen Theme](docs/images/v1.2.0/start-hell.jpg)

## Startseite, Kacheln und Themes

Die Startseite zeigt den Bestand und bietet direkten Zugriff auf Kalender, Lesetracker, Statistik, Abos, Vorbestellungen, Wartelisten und Wunschliste. Unter **Karten anpassen** blendest du einzelne Kacheln ein oder aus und änderst ihre Reihenfolge durch Ziehen. Mit **Fertig** verlässt du die Bearbeitung.

![Bibliothek im dunklen Theme](docs/images/v1.2.0/start-dunkel.jpg)

Unter **Optionen → Darstellung (App) → Farbmodus & Akzentfarbe** wählst du **Hell**, **Dunkel** oder **System** und stellst die Akzentfarbe ein. Übernimm das Theme und speichere anschließend die Einstellungen.

![Farbmodus und Akzentfarbe in den Einstellungen](docs/images/v1.2.0/design.jpg)

## Bücher hinzufügen und bearbeiten

Öffne **＋ Buch hinzufügen**. Gib Titel und Autor:innen ein, suche online oder verwende den ISBN-Scanner, wenn Browser und Kamera ihn unterstützen. Die Sprungmarken führen zu Standort, Ausgabe, Lesestatus und Kaufdaten. In **Buchinformationen** öffnet **Bearbeiten** dieselbe Maske für einen bestehenden Titel.

![Buchformular mit Online-Suche, ISBN-Scanner und Cover-Auswahl](docs/images/v1.2.0/buch-hinzufuegen.jpg)

![Buchinformationen mit Cover, Ausgabe und Lesestatus](docs/images/v1.2.0/buchdetails.jpg)

## Suchen, filtern, sortieren und Ansichten wechseln

Suche nach Titel, Autor:in, ISBN, Reihe, Tags oder Standort. Unter **Filter** schränkst du den Bestand nach Kriterien wie Lesestatus, Format oder Regal ein. Unter **Sortieren** wählst du Kriterium und Reihenfolge. **Bücher auswählen** ermöglicht gemeinsame Änderungen an mehreren Titeln.

![Suchleiste und Bestandsfilter](docs/images/v1.2.0/filter.jpg)

Mit **Ansicht wechseln** schaltest du zwischen Cover-Galerie, Liste und Regalansichten um. Im Buchformular unter **Cover** kannst du ein eigenes Cover, einen Buchrücken oder einen Farbschnitt als Datei hinzufügen oder fotografieren. Die Regalansicht verwendet die hinterlegten Ansichten des Buchs.

![Listenansicht der Bücher](docs/images/v1.2.0/listenansicht.jpg)

## Buchkalender und Erinnerungen

Unter **Buchkalender → Termin hinzufügen** legst du eine Bucherscheinung oder einen **SE Pre-Order** an. Beim Pre-Order kannst du Uhrzeit und Bestelllink hinterlegen. Gleiche Terminarten werden pro Tag in einem Symbol mit Anzahl zusammengefasst. Wähle einen Kalendertag, um die einzelnen Einträge zu öffnen.

![Buchkalender mit Terminarten und Monatsübersicht](docs/images/v1.2.0/kalender.jpg)

In den Erinnerungseinstellungen des Kalenders ordnest du den Personen ihre Home-Assistant-Companion-Geräte zu. Beim Termin wählst du die Empfänger. SE Pre-Orders erinnern 30 und 5 Minuten vor dem Start. Sobald du **Bestellt** setzt, enden die Bestellerinnerungen. Für gelieferte Bestellungen setzt du **Angekommen** und trägst das Ankunftsdatum ein.

![Erinnerungseinstellungen mit geschwärzten Namen und Geräten](docs/images/v1.2.0/erinnerungen.jpg)

## Vorbestellungen

Unter **Vorbestellungen** filterst du nach Status und sortierst alphabetisch, nach Lieferdatum oder nach Bestelldatum. **Vorbestellung hinzufügen** und **Bearbeiten** öffnen das gemeinsame Kalenderformular. Dort erfasst du Bestelldatum, Preis in EUR oder USD, Lieferfenster, Versandstatus und Notizen. Wähle **Angekommen**, speichere und lege dann eine vorausgefüllte Buchkarte an oder verknüpfe eine vorhandene Karte.

![Vorbestellungen mit Statusfilter](docs/images/v1.2.0/vorbestellungen.jpg)

![Beispiel für Vorbestellungsdetails](docs/images/v1.2.0/vorbestellung-details.jpg)

![Schaltfläche Vorbestellung öffnen im Kalender](docs/images/v1.2.0/kalender-verknuepfung.jpg)

## Buch-Abos und Kaufzuordnungen

Öffne **Buch-Abos → Abo hinzufügen**. Erfasse Startmonat und -jahr, Rhythmus, Richtpreis und gegebenenfalls Skip-Regeln. Der Rhythmus kann monatlich, zweimonatlich oder quartalsweise sein. Unter **Monat erfassen** speicherst du für eine Ausgabe die Entscheidung, den Betrag und das Zahlungsdatum. Die Abo-Details zeigen die verbrauchten Skips.

![Abo-Details mit Rhythmus und Entscheidungen nach Monat](docs/images/v1.2.0/abo-details.jpg)

Wähle im Buchformular unter **Kauf → Kaufzuordnung** den passenden Abo-Monat oder die Vorbestellung. Im Abo-Monat erscheinen zugeordnete Bücher unter dem Formular mit Cover, Titel und Autor:in. Die Zuordnung wird auch am Buch angezeigt.

![Abo-Monat mit zugeordneten Büchern](docs/images/v1.2.0/abo-monat.jpg)

## Wartelisten

Unter **Wartelisten → Wartelistenplatz hinzufügen** erfasst du den Anbieter, das Eintragungsdatum und den erwarteten Einladungsmonat. Sobald du ein Abo hast, kannst du den Eintrag bearbeiten und den Status auf **Aktive Abos** setzen.

![Wartelisten mit erwarteten Einladungsmonaten](docs/images/v1.2.0/wartelisten.jpg)

## Wunschliste

Unter **Wunschliste → Buchwunsch hinzufügen** erfasst du einen kurzen Wunsch mit Titel, Autor:in, optionaler ISBN oder ASIN und Notizen. Für eine vollständige Buchkarte verwendest du das normale Buchformular und setzt den **Lesestatus** auf **Wunschliste**. Die Buchkarte erscheint in der Wunschliste. Wenn das Buch einzieht, änderst du den Status beispielsweise auf **Ungelesen**. Dann zählt es zum Bestand.

![Wunschliste in der Live-Integration](docs/images/v1.2.0/wunschliste.jpg)

![Buchformular mit Lesestatus](docs/images/v1.2.0/lesestatus.jpg)

## Käufe, Verkäufe und Geschenke

Unter **Buch bearbeiten → Kauf** kannst du Preis, Währung und Kaufdatum hinterlegen. Verknüpfte Abo-Ausgaben und Vorbestellungen werden über die zugehörige Zahlung erfasst.

![Kauffelder in der Buchkarte](docs/images/v1.2.0/kauf.jpg)

Öffne **Buchinformationen → Verkauft/Verschenkt**. Wähle den Status, erfasse das Datum und bei einem Verkauf optional Preis und Währung. Ausgeschiedene Titel sind unter **Filter → Verkauft oder verschenkt** auffindbar. Zimmer, Regal und Fach werden geleert, und das Buch fällt aus dem Bestandszähler. Der Verkaufserlös mindert die Nettoausgaben im Verkaufsmonat.

![Formular zum Verkaufen oder Verschenken](docs/images/v1.2.0/verkauft-verschenkt.jpg)

## Lesetracker für Bücher und Hörbücher

Öffne **Lesetracker → Eigener Bestand → Buch aus Bestand hinzufügen** oder wechsle zu **Ausgeliehen**. Wähle Lesen oder Hören. Trage bei einem Buch die erreichte Seite ein und bei einem Hörbuch die Wiedergabeposition. Der Stern pinnt einen laufenden Titel oben an. Geliehene Bücher kannst du mit Rückgabefrist und tatsächlichem Rückgabedatum führen. Korrigierst du die Seitenzahl einer verknüpften Buchausgabe, wird ihre Gesamtseitenzahl im Tracker aktualisiert. Der gespeicherte Lesefortschritt bleibt erhalten.

Bei Hörbüchern zeigt der Tracker zusätzlich die ungefähre erreichte Seitenzahl. **Als abgeschlossen markieren** verbucht die restlichen Seiten am Abschlusstag. Unter **Ausgeliehen** kannst du ein Cover beim Anlegen oder später im Titel hochladen. Es erscheint im Lesetracker und in der Lesestatistik. Beim Speichern des Rückgabedatums wird das Cover entfernt.

![Lesetracker mit Fortschritt und Favoriten](docs/images/v1.2.0/lesetracker.jpg)

## Lesestatistik, Leseliste und Ausgaben

Öffne **Statistik → Statistik anpassen**, um Bereiche ein- oder auszublenden. Wähle für den Leseverlauf und die Leseliste bei Bedarf Jahr, Start- und Endmonat oder einen einzelnen Tag. Beim Öffnen ist der aktuelle Monat vorausgewählt, wenn das laufende Jahr zur Auswahl steht. Die gelesenen Bücher erscheinen nach Abschlussdatum mit Cover, Titel, Autor:in und gegebenenfalls Reihe und Band.

![Auswahl der sichtbaren Statistikbereiche](docs/images/v1.2.0/statistik-auswahl.jpg)

![Kennzahlen, Sammlungen und Leseverlauf am Desktop](docs/images/v1.2.0/statistik.jpg)

![Gelesene Bücher im gewählten Zeitraum](docs/images/v1.2.0/statistik-leseliste.jpg)

Unter **Buchausgaben und Abo-Entscheidungen** siehst du Monats- und Jahressummen für Käufe, Vorbestellungen, Abos und Verkaufserlöse. Wähle **EUR** oder **USD**. Die Summen werden je Währung berechnet. Bei ausschließlich eingeblendeten Buchausgaben genügt die Jahresauswahl.

![Monats- und Jahressummen der Buchausgaben](docs/images/v1.2.0/ausgaben.jpg)

## Lesen in Pixeln und Seiten pro Tag

Aktiviere unter **Statistik anpassen** die Bereiche **Lesetracker · Seiten pro Tag** und **Lesen in Pixeln**. Die Jahresmatrix zählt gelesene Seiten und umgerechnete Hörbuchseiten zusammen. **🔥 Lese-Streak** zeigt die aktuelle, längste und vergangene Leseserien. Bei mehreren erfassten Jahren wählst du das Jahr aus. Der Tagesdurchschnitt für das laufende Jahr verwendet die Kalendertage vom 1. Januar bis einschließlich heute.

![Lesen in Pixeln und Seiten pro Tag](docs/images/v1.2.0/lesen-in-pixeln.jpg)

## Import, Export und Backup

Unter **Optionen → Daten & Sicherheit → Import & Backup** importierst oder exportierst du Buchdaten per CSV und sicherst den Bestand als JSON. Das JSON-Backup kann eigene Cover sowie Abo- und Vorbestellungsdaten enthalten. Für Kalender, Tracker und Instanzeinstellungen nutze ein vollständiges Home-Assistant-Backup.

![Import, Export und Backup in den Optionen](docs/images/v1.2.0/import-backup.jpg)

## Wachsendes Bücherzimmer

Klicke auf das Buchsymbol neben der Bibliotheksüberschrift. Das illustrierte Bücherzimmer zeigt den aktuellen Bestand und den Fortschritt zum nächsten Ausbau. Über die Meilensteine kannst du weitere Ausbaustufen ansehen.

![Wachsendes Bücherzimmer mit Meilensteinansicht](docs/images/v1.2.0/buecherzimmer.jpg)

## Installation mit HACS

1. [Private Bibliothek in HACS öffnen](https://my.home-assistant.io/redirect/hacs_repository/?owner=Hallowed86&repository=Private-Libary&category=integration) und herunterladen.
2. Home Assistant neu starten.
3. **Einstellungen → Geräte & Dienste → Integration hinzufügen** öffnen, **Private Bibliothek** auswählen und bestätigen. Danach erscheint **Bibliothek** in der Seitenleiste.

Alternativ in HACS **Benutzerdefinierte Repositories** öffnen und `Hallowed86/Private-Libary` als **Integration** hinzufügen. Für eine manuelle Installation den vollständigen Ordner `custom_components/private_library` in den entsprechenden Konfigurationsordner kopieren und ab Schritt 2 fortfahren.

Bestehende Installationen mit `private_library:` in der YAML-Datei funktionieren weiter. Für den Umstieg die Integration einmal über die Oberfläche hinzufügen. Danach kann der YAML-Eintrag entfernt werden. Beide Wege verwenden denselben gespeicherten Bestand.

Der ISBN-Scanner benötigt einen sicheren Browserkontext und Kameraberechtigung. Die Kalendererinnerungen nutzen die in Home Assistant registrierten Companion-Geräte.

## Daten und Zugriff

Buchbestand, Tracker, Termine und Einstellungen werden lokal in Home Assistant gespeichert. Angemeldete Nutzer der Instanz teilen sich den Bestand und Kalender. Globale Katalogeinstellungen sind Administratoren vorbehalten.

Bei einer Online-Suche werden Suchdaten an die aktivierten Katalogdienste übertragen. Open Library ist standardmäßig aktiv. Google Books kann mit einem eigenen API-Schlüssel aktiviert werden. Cover lassen sich auch über die gespeicherte HTTPS-Bildadresse laden. Der Buch-JSON-Export sichert den Bestand und eigene Cover. Für Kalender, Tracker und Einstellungen ist ein vollständiges Home-Assistant-Backup erforderlich.

Fehlerberichte bitte mit Integrationsversion, Home-Assistant-Version und Schritten zur Reproduktion einreichen. Vor dem Teilen von Bildern oder Protokollen persönliche Daten, Gerätekennungen und Zugangsdaten entfernen.
