# Agent Instructions

## Project Shape

- This is a static vanilla HTML/CSS/JavaScript PWA. There is no package manager, build step, or automated test suite.
- Pages live at the repository root. Shared behavior is in `js/script.js`; shared styles are in `css/style.css`; offline caching is in `service-worker.js`.
- `script.js` selects page behavior using `<body>` classes and expects page-specific element IDs to exist. Keep HTML, body classes, inline handlers, and script behavior aligned.
- `bulk.html` is currently a maintenance page. `bulk-old.html` contains the older bulk generator; inspect both before changing bulk behavior.
- `nfc.html` uses both `page-single` and `page-nfc` to reuse the single-page layout styles. The QR initializer must exclude `page-nfc` because that page has no `qrCanvas`.

## Development And Verification

- Open a page directly for basic static UI checks. Use `python -m http.server 8000` and visit `http://localhost:8000` to test service-worker or browser APIs; HTTPS or localhost is required for those APIs.
- NFC behavior requires a supported Android device/browser for Web NFC. Do not treat desktop testing as NFC verification.
- There are no automated test commands. Verify the affected page(s) manually and check the browser console for runtime errors.
- When changing deployed files or CDN dependencies, review `service-worker.js` cache entries and increment `CACHE_NAME` as appropriate. `cache.addAll` can fail if a listed resource is unavailable.

## Project References

- [README.md](README.md) has the user-facing overview and usage.
- [CLAUDE.md](CLAUDE.md) has supplemental project notes, but verify details against current source because some page and cache documentation may be out of date.