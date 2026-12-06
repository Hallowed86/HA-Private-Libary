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

## Screenshots from Home Assistant

These screenshots were taken in the running integration. Some labels may vary by version.

### Book calendar and reminders

![Monthly book calendar in Home Assistant](docs/images/calendar.webp)

Open the book calendar and add a release or special-edition pre-order. Choose one or both recipients. Each person can have multiple Companion devices and their own release reminder schedule. A release marked as pre-ordered skips the reminder. Special-edition pre-order reminders arrive 30 and 5 minutes before the start. A saved order link opens the order page from the notification, and you can record the expected delivery window after ordering.

### Reading tracker on iPhone

<img src="docs/images/tracker.webp" alt="Reading tracker showing multiple books, favorites, and progress percentages" width="360">

Track several books or audiobooks at once. Favorites appear first, and tapping a title opens its progress form. The collection reflects the reading status of owned books. Keep library loans in the **Borrowed** tab. The due date appears in the calendar, and recording the actual return hides the title in the tracker.

### Statistics

![Collection, reading history and tracker statistics in Home Assistant](docs/images/statistics.webp)

See your reading history and pages logged per day, with separate figures for owned and borrowed books. Audiobook position is converted to pages using the total runtime and the page count of the print or digital edition. The playback position already reflects the listening progress at any speed.

## Install with HACS

1. [Open Private Library in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Hallowed86&repository=Private-Libary&category=integration) and download it.
2. Restart Home Assistant.
3. Open **Settings → Devices & services → Add integration**, select **Private Bibliothek** and confirm. **Library** then appears in the sidebar.

You can also add `Hallowed86/Private-Libary` under **Custom repositories** in HACS as an **Integration**. For a manual installation, copy the complete `custom_components/private_library` folder into your Home Assistant configuration and continue from step 2.

Existing YAML setups with `private_library:` continue to work. To switch, add the integration from settings, then remove the YAML entry. Both methods use the same stored collection.

Camera scanning requires a secure browser context and permission to use the camera. Reminders use devices registered with the Home Assistant Companion app.

## Data and access

Your collection, tracker, calendar and settings are stored in Home Assistant. Authenticated users on the same instance share the collection and calendar. Catalog configuration is restricted to administrators.

Online lookups send search fields to enabled catalog providers. Open Library is enabled by default. Google Books is optional and requires your own API key. Covers may also load from saved HTTPS image URLs. The library's JSON export covers books and custom covers. Use a full Home Assistant backup for the calendar, tracker and settings.

When reporting a problem, include the integration version, your Home Assistant version and the steps to reproduce it. Remove personal data, device identifiers and credentials from screenshots and logs before sharing them.
