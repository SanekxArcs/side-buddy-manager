# Store images

All images use demo data only. No personal tabs, bookmarks or activity appear in them.

| Dashboard field | File | Size |
| --- | --- | --- |
| Store icon | `assets/store-icon-128.png` | 128×128, 96×96 artwork + 16 px transparent padding |
| Screenshot 1 | `assets/screenshot-01-workspace.png` | 1280×800 |
| Screenshot 2 | `assets/screenshot-02-save-and-resume.png` | 1280×800 |
| Screenshot 3 | `assets/screenshot-03-bookmarks.png` | 1280×800 |
| Screenshot 4 | `assets/screenshot-04-activity.png` | 1280×800 |
| Screenshot 5 | `assets/screenshot-05-make-it-yours.png` | 1280×800 |
| Small promo tile | `assets/promo-small-440x280.png` | 440×280 |
| Marquee promo tile | `assets/promo-marquee-1400x560.png` | 1400×560 |

## Regenerate

```sh
npm run build:check
node tests/store-assets.mjs    # seeds demo data in a fresh profile, captures panels to .artifacts/store-raw/
node tests/store-compose.mjs   # composes the store images above
```

`store-assets.mjs` needs network access so that live tabs and bookmarks get real favicons.
