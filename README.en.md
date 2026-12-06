# Private Library for Home Assistant

[Deutsche Dokumentation](README.md) · [MIT license](LICENSE)

![Mountain panorama from the library](custom_components/private_library/www/illustrations/hero-mountains.webp)

Private Library adds a shared book collection, book calendar and reading tracker to Home Assistant. A fresh installation starts with an empty library. The panel follows the language selected in Home Assistant, with German and English available. Reload the library after changing the language.

## Features

| Area | What it does |
| --- | --- |
| **Collection** | Track books, editions, locations, reading status, ratings and covers. Scan an ISBN or look up a title online. Import and export CSV and JSON. |
| **Calendar** | See publication dates, special-edition pre-orders, expected deliveries and loan returns in a monthly view. |
| **Reminders** | Choose who receives a reminder for each event. Set up two named recipients with one or more Companion devices each. SE Pre-Order notifications include the order link and arrive 30 and 5 minutes before the start. |
| **Reading tracker** | Track multiple books and audiobooks at once, prioritize favorites and keep borrowed titles separate from your owned collection. |
| **Statistics** | See pages read over time. Audiobook playback position is converted into equivalent book pages. |

![Illustration of the growing library](custom_components/private_library/www/illustrations/approved-fantasy-room.webp)

*The book room in the integration grows with your collection.*

## Install with HACS

1. Open **Custom repositories** in HACS.
2. Add [Hallowed86/Private-Libary](https://github.com/Hallowed86/Private-Libary) as an **Integration**.
3. Download **Private Bibliothek**.
4. Add the following once to Home Assistant's `configuration.yaml`:

   ```yaml
   private_library:
   ```

5. Check the configuration, restart Home Assistant and open the library in the sidebar.

For manual installation, copy the complete `custom_components/private_library` folder into `/config/custom_components/private_library` and follow steps 4 and 5. Back up your full Home Assistant configuration before updating.

Camera scanning requires a secure browser context and permission to use the camera. Reminders use devices registered with the Home Assistant Companion app.

## Data and access

Your collection, tracker, calendar and settings are stored in Home Assistant. Authenticated users on the same instance share the collection and calendar. Catalog configuration is restricted to administrators.

Online lookups send search fields to enabled catalog providers. Open Library is enabled by default. Google Books is optional and requires your own API key. Covers may also load from saved HTTPS image URLs. The library's JSON export covers books and custom covers. Use a full Home Assistant backup for the calendar, tracker and settings.

When reporting a problem, include the integration version, your Home Assistant version and the steps to reproduce it. Remove personal data, device identifiers and credentials from screenshots and logs before sharing them.
