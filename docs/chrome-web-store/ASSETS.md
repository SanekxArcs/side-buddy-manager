# Store images

All images use demo data only. No personal tabs, bookmarks or activity appear in them.

Screenshots and promo tiles exist for every listing language: `en`, `uk` and `pl`. In the
dashboard, upload each language's set under that language (Store listing → language selector).
The interface, demo data and marketing copy are all in that language.

| Dashboard field | File | Size |
| --- | --- | --- |
| Store icon (all languages) | `assets/store-icon-128.png` | 128×128, 96×96 artwork + 16 px transparent padding |
| Screenshot 1 | `assets/<lang>/screenshot-01-workspace.png` | 1280×800 |
| Screenshot 2 | `assets/<lang>/screenshot-02-save-and-resume.png` | 1280×800 |
| Screenshot 3 | `assets/<lang>/screenshot-03-bookmarks.png` | 1280×800 |
| Screenshot 4 | `assets/<lang>/screenshot-04-activity.png` | 1280×800 |
| Screenshot 5 | `assets/<lang>/screenshot-05-make-it-yours.png` | 1280×800 |
| Small promo tile | `assets/<lang>/promo-small-440x280.png` | 440×280 |
| Marquee promo tile | `assets/<lang>/promo-marquee-1400x560.png` | 1400×560 |

## Regenerate

```sh
npm run build:check
node tests/store-assets.mjs --lang en   # fresh profile + demo data, captures to .artifacts/store-raw/en/
node tests/store-assets.mjs --lang uk
node tests/store-assets.mjs --lang pl
node tests/store-compose.mjs            # composes every captured language (or --lang uk)
```

Run the captures one at a time: parallel runs slow page loads and lose favicons.
`store-assets.mjs` needs network access so that live tabs and bookmarks get real favicons.

- Demo data per language: `tests/store-i18n.mjs`
- Marketing copy per language: `tests/store-copy.mjs`
- Controls are found through the app's own translations (`lib/locales.ts`), so a new UI string
  without a translation stays English in the screenshots too.

## Promo video

```sh
node tests/promo/build.mjs --lang uk    # capture → render 16x9 and 9x16 → soundtrack → mux
```

Output goes to `.artifacts/promo/out/<lang>/side-buddy-promo-<lang>-<format>.mp4`. On-screen
text per language is in `tests/promo/comp-text.js`. Add `--skip-capture` to re-render from an
existing capture.
