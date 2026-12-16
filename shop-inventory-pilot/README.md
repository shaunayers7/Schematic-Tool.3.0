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
