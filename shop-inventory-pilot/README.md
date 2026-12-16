# Electric Boyes Shop Inventory Scanner - Test Only

This is a **publicly accessible isolated test page**. It contains **only three synthetic demonstration products**. No employer catalogue, actual stock counts, supplier pricing, customer records, company photo assets, Supabase credentials, or private data are bundled.

**Use for camera and UI tests only**, not operational shop inventory. User-entered test counts and photos are saved locally in that browser, with manual JSON backup/restore. They are not synced to other devices or uploaded to GitHub. Input entered here may be lost if the device clears browser storage.

In the search box, type TEST-EMT-050, TEST-EMT-075, or TEST-TAPE-001 to select a known demo product. Actual supplier barcodes will generally produce the **unknown part** flow, which is intentional in this public pilot. Enter one example item, count it, add a photo, export backup, and confirm recovery. Do not use real production photos/quantities on a public demo link.

Original source lives in a separate private Electric Boyes iCloud project folder and was not changed by this deployment.

No backend or login in this staging build. House Count files and database are untouched.


## Visual map update (Dec 15)
- A–L rows top-to-bottom, four bins per rack section; 1–4 yellow, 5–8 blue, 9–12 yellow, 13–16 blue (latter groups from prior planning, field confirmation pending). Reference photo was not uploaded.
- Tap a coloured bin to browse its contents, then choose whole bin or a divider; counts remain distinct. Product photos appear if present.
- Shelf view: shelves 17–21 (17=5 levels, 18=4, 19=5, 20/21 default 1 until configured), add level/shelf, and enable front/back double-sided view when appropriate.
- Counts remain stored locally on this test browser; keep exports and do NOT enter shop production data.


## Simple counting UI (Dec 15 revision)
The app now uses one screen at a time. Main map → tap bin → three actions (Scan, Search, Add item). Saving a count returns to the selected location; Mark counted returns to map. Resume last location and More (backup/review) are kept accessible. Barcode, unit, and notes are folded into optional details. Shelf layout editing is hidden behind Edit shelf. No data schema change; browser-only test data and earlier local demo backups remain compatible. This is public synthetic data only and is not the employer inventory.


## Visual scan-first and bin-top-view development (Dec 16, 2026) — NOT PUBLISHED

Development branch: fix/shop-scanner-camera-2026-12-16. Main GitHub Pages app remains unchanged until owner approves deployment.

- Persistent floating Scan entry point from map, shelves, bins, and other screens. Camera remains running between confirmed scans until closed or page hidden. Stops on leaving the drawer.
- Both workflows: bin first -> divider -> scan -> +/- quantity; and scan first -> choose bin and divider -> add quantity. A pending scan never updates stock without an explicit confirmation.
- Tap bin -> top-down tray with add/name/remove-empty-divider actions; per-divider product names, photo preview if available, quantity and +/-1 controls. Removing an occupied divider is blocked; stored count events and locations remain intact.
- Unknown barcode -> provisional part with barcode prefilled after selecting destination. Supplier catalogue matching remains unconnected.
- Mark counted applies to all recorded divider sections. Legacy flat bin contents remain visible in an Unsorted area.
- The original local browser key eb_shop_physical_count_pilot_v1, schema 1, photo IndexedDB store and manual backup/restore are preserved. Optional binLayouts is saved inside the existing document; old browser data remains readable.
- Barcode-from-photo option restored; duplicate scan buttons reduced.

**Verification:** JS syntax checks passed. In an isolated headless Brave browser using a simulated camera at localhost, DOM checks passed for map navigation, divider add/rename/remove, quantity changes, negative-stock prevention, persistent scan drawer, barcode-to-product selection, scanner quantity into selected divider, scan-first -> choose bin, unknown barcode -> provisional item, and reload persistence. The actual html5-qrcode scanFile decoder read a generated QR image containing TEST-EMT-050. No physical iPhone camera/barcode test has been completed.

**Production limitations:** This publicly accessible demo has only three synthetic SKUs plus manually added test items; stock counts/photos are browser-only and not synchronized. No authenticated multi-user stock ledger or real Gescan catalogue sync exists. Whole-bin relocation (A2 -> B2 with all divider stock) is not built or tested. Do not use real sensitive stock details, prices, or private supplier data in this public demo. Owner approval is required before publishing the development branch.


## Bin orientation and illustration update (Dec 16, 2026, development)
- Every bin uses an open top-down tray with **back edge at the top and front edge closest to the worker at the bottom**.
- Physical divider count represents *walls*, not compartments: 0 walls = 1 full compartment, 1 wall = 2 compartments, 2 walls = 3 compartments and 3 walls = 4 compartments.
- Existing D1/D2/... recorded section IDs and quantity event history are not moved or rewritten. The visual representation is a layer on top of existing persistent sections.
- Unfilled compartments show plainly labelled EXAMPLE electrical parts with simple drawn illustration placeholders and sample quantities. These are **visual-only**, never part of the catalogue/counts/events, and can be hidden. Genuine stock shows saved photos if present or clearly illustrative line art until a photo is attached.
- Bin overview tiles now include a miniature tray divider diagram as well as the bin ID. The + Divider and − controls add/remove empty compartments; occupied section removal is blocked. Section names remain editable.
- Tested through 0 and 3 physical dividers at 390px viewport without horizontal overflow. The existing browser scanner and stock count regression tests continued to pass.
- This is still the public demo with browser-local stock and synthetic items, not an authenticated multi-user inventory system.


## Physical bin divider orientation correction (Dec 16, 2026)
Photo-confirmed: the removable metal dividers run **left-to-right across the full width** of each open yellow bin, separating spaces along its depth from the rear wall toward the front opening. They are not side-to-side compartment columns. In top-down view, D1 is the rearmost row; D2, D3, etc. appear below, toward the worker. 0 divider walls = 1 full compartment, 1 = 2 front-to-back compartments, 2 = 3, 3 = 4. The bin's front edge remains at the bottom of the graphic. Bin-overview miniature shows stacked horizontal bands.
No location IDs, stored quantities, count events, scanner actions, bin layouts, or photographs were migrated, uploaded, or altered. The user's reference photo is for orientation only, not included in the public demo.
QA on isolated mobile-sized headless Brave: 0–3 walls, all compartment bounding boxes shared an X position and appeared in ascending Y order; viewport had no horizontal overflow. Scanner control remained available, quantity added in D2 persisted after reload. Complete existing stock scanner UI regression checks also passed.


## Location reference photos (Dec 16, 2026) — TEST ONLY
- When opening a small bin or shelf level, use Photo / Visual layout to switch between the latest actual location picture and the existing illustrated dividers/counts. Take photo opens the phone camera; From Photos uses a saved image. No photo or stock count is required to start.
- Each supported location (e.g. A-01 or SHELF-17/LEVEL-1/FRONT) has its own image. Retaking saves the new photo and preserves one previous photo, recoverable with Restore previous photo. Photos are compressed to JPEG using the existing photo pipeline.
- Images are stored in the existing browser-local IndexedDB photo store, keyed by reserved SKU @LOCATION:<location>. Current image is slot 0; previous image is slot 1. The full JSON backup/restore includes these photo records, with no schema migration, private cloud upload, or product catalogue edits. Location photos do not add any stock counts.
- Next A-02 lets workers advance A1 → A2 → A3 → A4 → B1 etc., then continue by rack group. The global scanner remains available whether Photo or Visual layout is active.
- Reference pictures currently follow their location code, not an immutable removable-bin ID. Whole-bin moves still require a future verified bin-ID/movement workflow; do not rename/rearrange bins across real locations using this pilot.
- Critical limitation: The public demonstration has three synthetic catalogue items. Photos, counts, prior versions and backups live only in the same browser on the same device; clearing browser storage can lose them and they are not synced to employees. Export a full backup via More regularly. Avoid using this as the sole official shop inventory; authenticated shared image storage and ledger still require a separate approved design.
- Browser acceptance test covers camera/upload file input, compression, replacement + one previous-version recovery, JSON backup/restore compatibility, automatic photo on reopened location, visual toggle, next-bin progression, shelf level, and unchanged quantities/scanner. Real iPhone Safari physical photo capture is not yet independently verified.

## Scanner recovery from last simple standalone version — Dec 16, 2026

- Source: employer-owned 08 - Shop Inventory / Shop Scanner Location-First Pilot - 2026-12-15 / Shop Scanner.html. This has the simple Html5Qrcode start/stop flow from Dec 10–15 (not the pre-upgrade BarcodeDetector draft). The pinned html5-qrcode.min.js decoder is retained.
- Integrated that simple one-scan/one-result flow into the current visual bins and location-photo UI, preserving local counts, photos, dividers and app URLs. Floating Scan now invokes EBStartScanner() directly from the user tap, instead of a nested synthetic button click (which may be blocked by iOS camera permissions).
- After a successful barcode scan, release camera, show barcode and matching or unknown product in the drawer, and offer Scan Again. Scan Again discards only the unsaved prior selection, never saved stock. Reading barcode from a still photo reuses the same result flow.
- Known and unknown barcodes are both valid scan outcomes. This public demo carries only three synthetic catalogue entries; real supplier codes will show as Unknown until a private master catalogue is integrated.
- Verified with isolated headless Brave simulated live camera and actual barcode image decoder: single tap opens a live video element, known code stops camera and shows product, Scan Again creates another camera preview, manual stop/close works, still-image QR resolves the known test product. Existing bin/shelf photos, previous photo recovery, JSON backup/restore, dividers, count and scanner test suites passed.
- Still unverified: physical iPhone Safari camera and real retail UPC/EAN recognition on device. Use Safari directly, not the ChatGPT in-app viewer, if camera authorization is unavailable. This remains a local browser demo, not shared stock inventory.

## Open bin and separate product photos (Dec 16, 2026)
- Empty A1 has zero physical dividers, one full-width compartment, and no synthetic preview products by default. User can scan multiple distinct items into the open bin and add dividers only when physically installed. Dividers, when added, run left-to-right across the width, creating back-to-front sections.
- Each bin has its own location reference photo; each stocked item tile now has an Item photo control opening the existing product-specific camera/attachment flow. Photo mode no longer hides the stock/diagram below it, so whole-bin photo and individual product tiles are visible together.
- Browser-local only; actual photos on a user's iPhone cannot be remotely viewed without sharing or backup. Preserve photo/count backup format and stored data.
- Browser QA: zero dividers/one compartment/no synthetic sample items, scan adds a known item, Item photo action present, photo mode keeps bin diagram visible; previous location photo/scanner QA passed. Physical Safari capture remains to be tested.

## First intake: unknown barcode handoff (Dec 16, 2026)
- In the existing photo → scan/count → review bin flow, an unknown barcode now offers Next: photograph & count unknown, carries the scanned code into the provisional item form, and keeps the bin destination. Record visible packaging text, quantity, and an item photo, then save; stock remains in its bin for later matching.
- This does NOT send any item to Gescan or perform image/text recognition or external lookup. Such matching needs verified authorized supplier data access and a non-destructive review/match queue; do not label it automatic until implemented. Scanner drawer stays available; live camera is stopped after a decoded result and can be restarted by Scan Again.
- Browser QA: open bin, known scanner flow, unknown code retained and prefilled, manual form displayed, provisional save, location photos. Local browser only; backup before actual shop use.
