# Änderungsverlauf / Changelog

## v1.3.6

- Der Lesetracker verbucht beim Abschluss die übrigen Seiten am Abschlussdatum. Ältere Abschlüsse mit gespeichertem Datum werden einmalig ergänzt.

## v1.3.5

- Ausgeliehene Bücher und Hörbücher können ein Cover erhalten. Der Lesetracker und die Lesestatistik zeigen es bis zur Rückgabe. Beim Speichern des Rückgabedatums wird das Cover entfernt und der Fortschritt bleibt erhalten.

## v1.3.4

- Der Lesetracker zeigt bei Hörbüchern zusätzlich den in Seiten umgerechneten Fortschritt.
- Beim Öffnen der Statistik ist der aktuelle Monat vorausgewählt, wenn das laufende Jahr zur Verfügung steht.

## v1.3.3

- Die Farbschnittansicht überspringt das Zeichnen weit entfernter Reihen in unterstützten Browsern. Farbige Platzhalter verwenden eine Vollfläche, und aufwendige Effekte beim Überfahren entfallen in dieser Ansicht.

## v1.3.2

- Beim Öffnen erscheint zuerst die gestaltete Oberfläche mit Dashboard-Kacheln. Der Buchbestand lädt danach.
- Regalreihen werden in kleinen Blöcken aufgebaut und bleiben beim Scrollen sichtbar. Bilder laden weiterhin bei Bedarf.

## v1.3.1

- Kalender-Vorbestellungen mit Preis fließen auch bei fehlendem Bestelldatum in die Ausgabenstatistik ein, sofern ein Vorbestellungstermin vorliegt. Abbrechen aus der Vorbestellungskachel kehrt zur Kachelansicht zurück.
- Die drei Regalansichten rendern beim Scrollen nur die nahen Reihen. Die Jahranzeige in der Lesestatistik verwendet auch bei einem einzelnen Jahr das gewohnte Auswahlfeld.

## v1.3.0

- Vorbestellungen lassen sich alphabetisch, nach Lieferdatum oder nach Bestelldatum sortieren. Kachel und Kalender öffnen dasselbe Formular mit Bestellstatus, Preis in EUR oder USD und Lieferzeitraum. Auch frühere Vorbestellungen aus der Kachel erscheinen im Buchkalender.
- Für angekommene Vorbestellungen lässt sich eine vorausgefüllte Buchkarte anlegen oder eine vorhandene Karte verknüpfen.
- Buchrücken und Farbschnitte füllen die Regalreihen über die verfügbare Breite.
- „Lesen in Pixeln“ zählt gelesene Seiten und die Seitenäquivalente von Hörbüchern zusammen. Die Lese-Streak zeigt die aktuelle, längste und frühere Serien.

## v1.2.0

- Wunschliste mit eigener Illustration und optionaler ISBN und ASIN. Der Lesestatus „Wunschliste“ speichert vollständige Buchkarten in der Wunschliste und zählt sie beim Bibliotheksbestand nicht mit. Buch-Abos, Vorbestellungen, Wartelisten und Wunschliste öffnen ohne erneutes Laden des Buchbestands.
- Datums-, Monats- und Zeitfelder in Dialogen sind bündig. Der Desktop-Statusfilter für Vorbestellungen nutzt das native Auswahlmenü des Browsers.
- Buch-Abos haben eine Auswahl für den Startmonat und das Startjahr sowie einen monatlichen, zweimonatlichen oder quartalsweisen Rhythmus. Bestehende Kaufzuordnungen erscheinen in Buchdetails und im jeweiligen Abo-Monat mit Cover, Titel und Autor:in.
- Im Kalender bestellte SE Pre-Orders erscheinen in der Vorbestellungsübersicht und zählen, solange sie offen sind. Ein eindeutiger Titelabgleich vermeidet Doppelzählungen. Vorbestellungen und Kalendertermine lassen sich gegenseitig öffnen. Bei Bedarf lädt die Übersicht die Bestellungen direkt aus dem Buchkalender.
- Buchrücken und Farbschnitt sind im Buchformular eingeklappt. Eine korrigierte Seitenzahl aktualisiert den Lesetracker auch bei älteren, abweichenden Tracker-Einträgen. Der bisherige Lesefortschritt bleibt erhalten.
- Statistikbereiche lassen sich einzeln ein- und ausblenden. Buchkäufe, Vorbestellungen, Abos und Verkaufserlöse unterstützen EUR und USD. Die Ausgabenstatistik trennt beide Währungen. Das Jahresmenü zeigt Jahre mit erfassten Daten. Auf dem Desktop stehen Sammlung und Leseverlauf nebeneinander.
- Beim Öffnen erscheint „Lade Sammlung …“. Die Cover behalten nach Mausklick und Abbrechen ihren normalen Rand. Bei Tastaturbedienung bleibt der Fokus sichtbar.
- Die Statistik zeigt nur die Zeitraumfilter, die für sichtbare Bereiche gelten. Desktop-Auswahlmenüs folgen dem Design der Integration. Wenn bei „Lesen in Pixeln“ nur ein Jahr vorliegt, steht die Jahreszahl direkt über der Auswertung.
- Beim Anpassen der Dashboard-Kacheln bleibt die Buchgalerie stehen.
- Verkaufte und verschenkte Bücher verlassen den Bestandszähler. Zimmer, Regal und Fach werden geleert. Der Filter „Verkauft oder verschenkt“ öffnet weiterhin die Einträge, und Verkaufserlöse bleiben in der Ausgabenstatistik.

## v1.1.0

- Buch-Abos mit Skip-Regeln, Verbrauchsanzeige und monatlichen Entscheidungen. Wartelisten mit Eintragungsdatum und erwartetem Einladungsmonat.
- Vorbestellungen mit Kosten, Lieferfenster nach Monat und Jahr, Versandstatus, Verlauf, Notizen und Problemen.
- Illustrierte Dashboard-Karten für Buch-Abos, Vorbestellungen und Wartelisten. Alle drei lassen sich in der Kartenansicht verschieben und ausblenden.
- Optionale Kaufdaten und Kaufzuordnungen für Bücher sowie Monats- und Jahressummen in EUR.
- Mittige Hinzufügen-Schaltfläche und einzeilige Beschriftungen in der Smartphone-Navigation.
- Neben „Karten anpassen“ schaltet eine Taste zwischen Galerie, Liste und den Regalansichten Cover, Buchrücken und Farbschnitt um. Eigene Buchrücken- und Farbschnittbilder lassen sich aus Dateien oder per Kamera hinzufügen.
- JSON-Backups können Abo- und Vorbestellungsdaten enthalten. Umfangreiche Wiederherstellungen werden in Teilen übertragen und in einem Schritt gespeichert.

- Lesestatistik mit farbiger Jahresmatrix, Durchschnitt pro bisherigem Kalendertag und nach Enddatum sortierter Leseliste für frei wählbare Monate.
- Bücher als verkauft oder verschenkt markieren. Verkaufserlöse fließen im Verkaufsmonat in die Nettoausgaben ein.
- Bestellte Vorbestellungen im Buchkalender mit Ankunftsdatum abschließen. Mehrere Termine derselben Art erscheinen mit einer Zahl am Kalendersymbol. Eigene Wunschliste für Titel, Autor:innen und Notizen.

[Anleitung auf Deutsch](README.md#neu-in-v110) · [English instructions](README.en.md#whats-new-in-v110)

### English

- Manage active and cancelled book subscriptions, skip rules and monthly decisions. Waitlists record a join date and expected invitation month.
- Track preorders with costs, delivery months, shipping status and history, notes and issues.
- Open subscriptions, preorders and waitlists from illustrated dashboard cards. Customize their order and visibility.
- Record optional prices and purchase dates, link books to purchases, and view monthly and annual spending in EUR.
- On iPhone, add books with the centered plus between Calendar and Tracker. Switch between gallery, list and shelf views, and add custom spine and sprayed-edge photos.
- Back up purchases and custom images in JSON. Older backups can still be restored, and large restores are applied in a single save.

- See reading days in a yearly heatmap, the year-to-date daily average, and books finished in a selected monthly range.
- Record sold or gifted books and count sale proceeds in net spending. Mark calendar preorders as arrived with a date, and manage book wishes in a wishlist.

## v1.0.0 · 6. Dezember 2026

Erste öffentliche Fassung mit HACS-Struktur, MIT-Lizenz und deutscher sowie englischer Oberfläche. Enthält Büchersammlung, Buchkalender, Erinnerungen, Lesetracker und Statistik aus der bisherigen Entwicklung.

First public release with HACS packaging, an MIT license, and a German and English interface. Includes the book collection, calendar, reminders, reading tracker and statistics.
