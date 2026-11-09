# Contributing

Thanks for helping improve Side Buddy Manager. Keep changes focused and describe the user-visible behavior they address.

## Local setup

Use Node.js 22.12+, npm, and Chrome 116+.

```sh
npm ci
npm run dev
```

For a production extension, run `npm run build:check` and load `.output/chrome-mv3` at `chrome://extensions` with Developer mode enabled. Reload after rebuilding.

`npm run build` and `npm run zip` also copy into a stable installation. Check the [README](README.md#stable-unpacked-installation-and-packaging) before using them so you do not unexpectedly overwrite another unpacked installation.

## Before opening a pull request

- Explain the problem, the approach, and remaining limitations.
- Add or update tests for behavior changes. Preserve live Chrome tab identities when moving tabs; avoid close-and-reopen substitutes.
- Keep English, Ukrainian, and Polish UI strings in sync through `lib/locales.ts`.
- If background commands or message schemas change, update `PROTOCOL_VERSION` in `shared/protocol.ts` and consider old-worker/upgrade behavior.
- Update documentation when setup, permissions, data handling, or workflows change.
- Include sanitized before/after screenshots for visual changes. Distinguish automated tests from manual checks.

Run these checks:

```sh
npm run typecheck
npm test
npm run build:check
npx playwright install chromium
npm run test:all-browser
```

Or run `npm run check` after installing Chromium. Browser tests use isolated profiles. AI scenarios mock the provider; a passing suite does not prove real-key behavior or native permission prompts. See [VERIFICATION.md](VERIFICATION.md).

## Reporting a bug

Open a GitHub issue with:

- Chrome version, operating system, and extension version.
- Minimal reproduction steps, expected behavior, and actual behavior.
- Whether the issue occurs after rebuilding and reloading.
- Sanitized screenshots or errors, if useful. Prefer a disposable profile.

Do not post full backups, activity exports, API keys, Work Buddy connection files, personal URLs, or screenshots showing private browsing data. **Share diagnostics** is designed for aggregate diagnostics; review anything before publishing it.

## Repository hygiene

Keep generated builds, dependencies, test output, private reports, local install settings, and secrets out of commits. Documentation screenshots belong in `docs/images/` and must use demonstration data. Already tracked files remain tracked even after an ignore rule is added.

## Licensing

There is currently no project-wide license. Do not change licensing terms as part of an unrelated contribution. Preserve existing third-party notices.
