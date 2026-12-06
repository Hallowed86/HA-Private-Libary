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

## Installation mit HACS

1. In HACS das Menü **Benutzerdefinierte Repositories** öffnen.
2. [Hallowed86/Private-Libary](https://github.com/Hallowed86/Private-Libary) als Kategorie **Integration** hinzufügen.
3. **Private Bibliothek** herunterladen.
4. Die Integration wie unten beschrieben einmal in `configuration.yaml` aktivieren und Home Assistant vollständig neu starten.

## Aktivierung in Home Assistant

Einmal in `configuration.yaml` ergänzen:

```yaml
private_library:
```

Danach die Konfiguration prüfen, Home Assistant neu starten und **Bibliothek** in der Seitenleiste öffnen.

Für die manuelle Installation den Ordner `custom_components/private_library` mit allen Unterordnern nach `/config/custom_components/private_library` kopieren. Anschließend die Integration wie oben aktivieren. Vor einem Update ein vollständiges Home-Assistant-Backup der Konfiguration sichern.

Der ISBN-Scanner benötigt einen sicheren Browserkontext und Kameraberechtigung. Die Kalendererinnerungen nutzen die in Home Assistant registrierten Companion-Geräte.

## Daten und Zugriff

Buchbestand, Tracker, Termine und Einstellungen werden lokal in Home Assistant gespeichert. Angemeldete Nutzer der Instanz teilen sich den Bestand und Kalender. Globale Katalogeinstellungen sind Administratoren vorbehalten.

Bei einer Online-Suche werden Suchdaten an die aktivierten Katalogdienste übertragen. Open Library ist standardmäßig aktiv. Google Books kann mit einem eigenen API-Schlüssel aktiviert werden. Cover lassen sich auch über die gespeicherte HTTPS-Bildadresse laden. Der Buch-JSON-Export sichert den Bestand und eigene Cover. Für Kalender, Tracker und Einstellungen ist ein vollständiges Home-Assistant-Backup erforderlich.

Fehlerberichte bitte mit Integrationsversion, Home-Assistant-Version und Schritten zur Reproduktion einreichen. Vor dem Teilen von Bildern oder Protokollen persönliche Daten, Gerätekennungen und Zugangsdaten entfernen.
