# Private Bibliothek für Home Assistant

[English documentation](README.en.md) · [MIT-Lizenz](LICENSE) · [Änderungsverlauf](CHANGELOG.md)

![Bergpanorama der Bibliothek](custom_components/private_library/www/illustrations/hero-mountains.webp)

**Private Bibliothek** ist eine gemeinsame Büchersammlung mit Buchkalender und Lesetracker direkt in Home Assistant. Sie startet mit einem leeren Bestand und verwendet automatisch die in Home Assistant gewählte Sprache. Deutsch und Englisch sind verfügbar. Nach einem Sprachwechsel die Bibliotheksseite neu laden.

## Was die Integration kann

| Bereich | Funktionen |
| --- | --- |
| **Büchersammlung** | Bücher mit Format, Standort, Lesestatus, Bewertung und Cover verwalten. Per ISBN-Scanner oder Online-Katalog erfassen. CSV und JSON importieren und exportieren. |
| **Buchkalender** | Neuerscheinungen, SE Pre-Orders, Lieferzeiträume und Rückgaben im Monatskalender sehen. Pro Termin bestimmen, wer eine Erinnerung bekommt. |
| **Erinnerungen** | Zwei frei benennbare Personen mit je mehreren Companion-Geräten einrichten. SE Pre-Orders werden 30 und 5 Minuten vorher mit Bestelllink angekündigt. |
| **Lesetracker** | Mehrere Bücher und Hörbücher parallel verfolgen, Favoriten markieren und Fortschritt anzeigen. Geliehene Titel separat erfassen. |
| **Statistik** | Leseverlauf und gelesene Seiten pro Zeitraum auswerten. Hörfortschritt wird anhand der Wiedergabeposition in Buchseiten umgerechnet. |

![Illustration der wachsenden Bibliothek](custom_components/private_library/www/illustrations/approved-fantasy-room.webp)

*Das Bücherzimmer ist Teil der Integration und wächst mit der Sammlung.*

## Neu in v1.2.0

[Funktionsanleitung mit Live-Screenshots](docs/funktionen.md) · [Änderungsverlauf](CHANGELOG.md#v120)

## Neu in v1.1.0

### Buch-Abos und Wartelisten

Öffne oben in der Bibliothek **Buch-Abos**. Unter **Status** wechselst du zwischen aktiven Abos, Wartelisten und gekündigten Abos. Über **Bearbeiten** legst du bei einem Abo den monatlichen Richtpreis, Skip-Grenzen für zwölf Monate und aufeinanderfolgende Skips sowie einen monatlichen Stichtag fest. Unter **Monat erfassen** wählst du **Skip**, **Behalten** oder **Verkauft**. Für bezahlte Monate kannst du Betrag und Zahlungsdatum speichern. Beim Überschreiten einer Skip-Regel erscheint eine Rückfrage.

Die Karte **Wartelisten** öffnet die Warteliste direkt. Wähle **Wartelistenplatz hinzufügen**, um den Anbieter oder das Abo, dein Eintragungsdatum und den erwarteten Einladungsmonat zu erfassen. Bei einer Aufnahme kannst du den Eintrag über **Bearbeiten → Status** auf ein aktives Abo umstellen.

### Vorbestellungen und Buchausgaben

Über **Vorbestellungen → Vorbestellung hinzufügen** erfasst du Kosten, Bestelldatum, Early Access, Versandstatus, den erwarteten Liefermonat oder ein Lieferfenster sowie Notizen und Probleme. Änderungen am Versandstatus erscheinen im Statusverlauf.

Beim Hinzufügen oder Bearbeiten eines Buchs findest du unter **Kauf** den optionalen Kaufpreis und das Kaufdatum. Gehört das Buch zu einer Vorbestellung oder einem Abo-Monat, wähle den passenden Eintrag unter **Kaufzuordnung**. **Statistik → Buchausgaben und Abo-Entscheidungen** zeigt die Monats- und Jahressummen in EUR. Verknüpfte Bücher zählen über den zugeordneten Kauf. Stornierte Vorbestellungen und übersprungene Abo-Monate werden bei den Ausgaben ausgelassen.

### Karten, Ansichtswechsel und eigene Regalbilder

Unter **Karten anpassen** blendest du Dashboard-Karten ein oder aus und ordnest sie per Ziehen neu an. **Ansicht wechseln** daneben schaltet durch Cover-Galerie, Liste, Regal mit Cover, Buchrücken und Farbschnitt. Die Regalansichten halten Bände derselben Reihe zusammen.

Im Buchformular kannst du unter **Cover** für Buchrücken und Farbschnitt jeweils eine Bilddatei auswählen oder ein Foto aufnehmen. Wenn kein eigenes Bild hinterlegt ist, erzeugt die Regalansicht eine Darstellung mit dem Buchtitel. Auf dem iPhone öffnet das mittige Plus zwischen **Kalender** und **Tracker** das Buchformular.

### Lesestatistik und gelesene Bücher

Unter **Statistik → Leseverlauf** wählst du ein ganzes Jahr, einen Monat oder einen Zeitraum aus mehreren Monaten. Für ein Quartal wählst du zum Beispiel Januar bei **Monat ab** und März bei **Monat bis**. **Gelesene Bücher im Zeitraum** zeigt Cover, Titel, Autor:innen und, falls vorhanden, Reihe und Band. Der neueste Abschluss steht oben.

Im Abschnitt **Lesetracker · Seiten pro Tag** zeigt **Lesen in Pixeln** die erfassten Leseseiten als farbige Tagesfelder. Der Durchschnitt für das laufende Kalenderjahr berücksichtigt alle Kalendertage seit dem 1. Januar einschließlich heute. Hörbuchfortschritt ist separat ausgewiesen.

### Verkäufe, Ankunft und Wunschliste

- Öffne ein Buch und wähle **Verkauft/Verschenkt**. Erfasse den Status und das Datum sowie bei einem Verkauf optional den Erlös in EUR. Der Bucheintrag und seine Lesedaten bleiben erhalten. Die Ausgabenstatistik zeigt den Erlös und zieht ihn im Verkaufsmonat von den Ausgaben ab.
- Bearbeite im **Buchkalender** eine bestellte Vorbestellung, aktiviere **Angekommen** und gib das Ankunftsdatum an. Der Kalender markiert den tatsächlichen Liefertag. Mehrere Einträge derselben Art zeigt er mit einer Zahl am Symbol. Tippe auf den Tag für alle Einträge.
- Die Dashboard-Karte **Wunschliste** öffnet deine Buchwünsche. Über **Buchwunsch hinzufügen** erfasst du Titel, Autor:innen und Notizen. Wunschbücher zählen nicht zum Bestand.

### JSON-Backup

Unter **Optionen → Daten & Sicherheit → Import & Backup** sicherst du Bücher einschließlich eigener Bilder sowie Abos, Vorbestellungen und die Wunschliste als JSON. Beim Wiederherstellen eines älteren JSON-Backups ohne Kaufdaten werden die Bücher wiederhergestellt und vorhandene Abos und Vorbestellungen beibehalten.

## Ansichten aus Home Assistant

Die Screenshots stammen aus der laufenden Integration. Einzelne Beschriftungen können je nach Version abweichen.

### Buchkalender und Erinnerungen

![Monatsansicht des Buchkalenders in Home Assistant](docs/images/calendar.webp)

Unter **Buchkalender → Termin hinzufügen** legst du eine Neuerscheinung oder einen SE Pre-Order an. Du kannst eine Person oder beide auswählen. In den Erinnerungseinstellungen wählst du pro Person die Companion-Geräte und den Zeitpunkt für Neuerscheinungen. Bei als vorbestellt markierten Neuerscheinungen entfällt die Erinnerung. SE Pre-Orders werden 30 und 5 Minuten vor dem Start angekündigt. Ein hinterlegter Bestelllink öffnet die Bestellseite direkt aus der Mitteilung. Nach der Bestellung lässt sich ein Lieferzeitraum hinterlegen.

### Lesetracker auf dem iPhone

<img src="docs/images/tracker.webp" alt="Lesetracker mit mehreren Büchern, Favoriten und Prozentanzeige" width="360">

Mehrere Bücher und Hörbücher lassen sich parallel verfolgen. Favoriten stehen oben. Ein Tipp auf den Titel klappt die Fortschrittseingabe aus. Bei Büchern aus dem eigenen Bestand übernimmt die Bibliothek den Lesestatus. Titel aus einer Leihbibliothek erfasst du im Bereich **Ausgeliehen**. Die Rückgabefrist erscheint im Kalender und das tatsächliche Rückgabedatum blendet den Titel im Tracker aus.

### Statistik

![Statistik mit Sammlungen, Leseverlauf und Tracker in Home Assistant](docs/images/statistics.webp)

Die Statistik zeigt den Leseverlauf und die pro Tag erfassten Seiten. Eigener Bestand und ausgeliehene Titel werden getrennt ausgewiesen. Für Hörbücher errechnet sich der Seitenfortschritt aus der Wiedergabeposition im Verhältnis zur Gesamtlaufzeit und zur Seitenzahl der Buchausgabe. Die Abspielgeschwindigkeit muss dabei nicht zusätzlich eingegeben werden.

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
