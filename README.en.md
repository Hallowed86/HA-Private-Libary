# Private Library for Home Assistant

[Deutsche Dokumentation](README.md) · [MIT license](LICENSE) · [Changelog](CHANGELOG.md)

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

## What's new in v1.3.6

- Preorders and the book calendar share an editor. Filter by shipping status and sort by title, delivery date or order date. When a preorder arrives, create a prefilled book card or link an existing one.
- The reading tracker shows audiobook progress in equivalent pages. Marking a title complete logs its remaining pages on the completion date.
- Upload an optional cover for a borrowed title. The tracker and reading statistics show it until the return is recorded.
- Reading in Pixels combines tracked reading and audiobook pages. Reading Streak shows the current, longest and past streaks. Statistics opens on the current month when the current year is available.
- The styled dashboard appears before the collection loads. Shelf views fill the available width with books and build rows in batches.

## What's new in v1.2.0

[Feature guide with live screenshots (German)](docs/funktionen.md) · [Changelog](CHANGELOG.md#v120)

## What's new in v1.1.0

### Book subscriptions and waitlists

Open **Book subscriptions** at the top of the library. Use **Status** to switch between active subscriptions, waitlists and cancelled subscriptions. In **Edit**, you can set the standard monthly cost, skip limits for a rolling twelve-month period and for consecutive skips, and a monthly deadline. Choose **Log month** to record **Skip**, **Keep** or **Sold**. For paid months, you can enter the amount and payment date. A confirmation appears if a skip exceeds a configured rule.

The **Waitlists** card opens the waitlist directly. Use **Add waitlist entry** to record the provider or subscription, your join date and the expected invitation month. Once accepted, switch the entry to an active subscription through **Edit → Status**.

### Preorders and book spending

Choose **Preorders → Add preorder** to record the cost, order date, early access, shipping status, estimated delivery month or range, notes and issues. Shipping status changes appear in the status history.

When adding or editing a book, open **Purchase** to enter an optional price and purchase date. If the book came from a preorder or subscription month, select it under **Purchase link**. **Statistics → Book spending and subscription decisions** shows monthly and annual totals in EUR. Linked books count through their associated purchase. Cancelled preorders and skipped subscription months are excluded from spending.

### Dashboard cards, view switcher and custom shelf images

Use **Customize cards** to show, hide or drag dashboard cards into a different order. The **Switch view** button next to it cycles through the cover gallery, list, shelf with covers, spines and sprayed edges. Shelf views keep volumes in the same series together.

In the book editor, go to **Cover** to choose an image file or take a photo for each spine and sprayed edge. If no custom image is available, the shelf uses a generated illustration with the book title. On iPhone, the centered plus between **Calendar** and **Tracker** opens the add-book form.

### Reading statistics and finished books

Under **Statistics → Reading history**, select a full year, one month or a range of months. For a quarter, for example, select January as the **Start month** and March as the **End month**. **Books finished in this period** shows the cover, title, author and any series and volume information, with the most recently finished books first.

Under **Reading tracker · Pages per day**, **Reading in pixels** displays tracked reading pages as colored daily cells. The current-year daily average includes every calendar day from January 1 through today. Audiobook progress is reported separately.

### Selling, receiving and wishlisting books

- Open a book and choose **Sold / gifted**. Record the status and date, plus optional sale proceeds in EUR. The book and its reading history stay in the library. Spending statistics show the proceeds and subtract them from spending in the month of sale.
- In the **Book calendar**, edit an ordered preorder, set the shipping status to **Arrived** and enter its arrival date. The calendar marks the actual day it arrived. A count beside a symbol shows how many events of that type are on the day. Select the day to see all events.
- Use the **Wishlist** dashboard card and **Add a book to the wishlist** to track titles, authors and notes. Wishlist entries stay separate from the owned collection.

### JSON backup

Under **Options → Data & security → Import & backup**, you can save books with their custom images, subscriptions, preorders and the wishlist as JSON. Restoring an older JSON backup without purchase data restores the books and keeps your current subscriptions and preorders.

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
