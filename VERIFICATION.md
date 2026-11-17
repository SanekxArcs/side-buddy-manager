# Verification · 0.8.4

The usage-improvement regression suite covers undo/redo after 40 tab switches, sign-in-home review and repair, stable folder IDs and manual shared-tool attribution, exact recap preview payloads and independent language/freshness, lossless compact timelines, allowlisted diagnostics, folder destination selection, folder and empty-space context creation, duplicate-name warnings, and the bottom dock at 240–380 px. `tests/usage-improvements-browser.mjs` uses a disposable Chromium profile and synthetic data. AI permissions are mocked there; it makes no live Gemini request. Existing tracker service tests exercise project boundaries with deterministic time. Production-browser screenshots are saved under `screenshots/usage-bottom-*.png`.

Verified on 22 October 2026: TypeScript, all 160 unit/integration tests, production build, all 19 browser scenarios plus the stalled-upgrade scenario passed. After the final serialized project-read, native recency, and unchanged-home-consent adjustments, the focused usage, tracker, and active-tab-following browser scenarios passed again. The supplied 311-node / 1,618-interval format-2 backup still passes the current parser. The verified build was copied to the configured unpacked folder; Chrome still requires Reload. No real user data was restored or reorganized. Live Gemini, physical Windows sleep/idle, and the docked panel in the user's Chrome profile remain manual verification boundaries.

Canonical source: C:/Users/Sanekx Arcs/Documents/Repos/personal/side-buddy-manager.

Run npm run check for typecheck, unit tests, a production build and every browser scenario including stalled upgrade. npm run build:check builds without updating the installed unpacked directory; npm run build still runs the existing install-copy hook. npm run test:all-browser can be run separately after a build. The GitHub workflow runs the same checks without uploading diagnostics.

Phase-one regression coverage: malformed commands before browser/storage calls; atomic bulk home validation; UTF-8 backup size, workspace round-trip and atomic merge refusal; opt-in defaults and legacy settings; URL redaction/subdomain exclusions; retention and clearing all history; exact local recap previews across worker restart; duplicate-request prevention; pending recap invalidation after day deletion, clearing all history or privacy changes. Browser activity checks exercise preview-before-send, privacy settings, normalized exclusions, all-history deletion and narrow panels. These are verification procedures, not a claim that a particular CI run has passed.

AI/search unit coverage validates untrusted plans, foreign/duplicate IDs, stale fingerprints, expired proposals, atomic logical failure, preserved homes/pins, opt-in rules, safe rule scopes, Chrome projection/undo, Unicode/accent/typo ranking, bookmark indexing, literal highlights, JSON request shape and provider errors.

AI browser checks use the actual production bundle with a pregranted-permission fixture manifest and mocked Gemini HTTP responses. All tab/group/bookmark APIs run in real isolated Chromium. There is no real Gemini key or paid request. Native permission prompts, live provider/model quality, OS shortcut handling and the docked side panel in the real user profile are separate manual verification boundaries.

See README.md for full behavior, limits and other browser coverage. Screenshots are saved in screenshots/.

## Theme switching fix · 0.7.9

The header toggle now retains the selected dark and light variants independently instead of hardcoding White/Dark. The settings browser fixture selects each dark variant (AMOLED, Black, Blue, Red, Dark), switches to light, reloads the panel and switches back, verifying the original variant and search-document synchronization. A Beige → dark → light round trip is also checked. Full backup exports both mode choices as optional fields, keeping older format-2 files compatible. TypeScript, all 148 unit/integration tests, the production build and the targeted settings/full-backup browser scenarios passed. The tested build was copied to the configured unpacked installation; the user's Chrome extension still needs reloading.

## Full backup · 0.7.8 / protocol 14

Full-format unit/integration coverage uses real Dexie with fake IndexedDB and checks every portable field, folder-subtree snapshots, undo/redo, trash, saved homes, pin layout, statuses/rules, Unicode, tracker intervals/rules/recaps, preferences, models and a fixture API key. A multi-part (>1 MiB) round trip passes through the same background parser used for export/restore. Additional checks reject cyclic/missing graphs, foreign open references, duplicate activity IDs, unknown settings, a mismatched key flag, incomplete/out-of-order chunks, unreviewed restoration and replay after completion. A keyless export omits credentials. Abandoned chunks expire. Storage and library-write failures roll back all stores; failed rollback blocks subsequent writers and retains the recovery journal.

The production full-backup browser scenario downloads a real JSON file, verifies library/history/trash/snapshot/tracker/settings contents, refuses a malformed file without replacing data, checks preview/acknowledgment/confirmation, restores changed data and preferences through the UI, and verifies current Chrome tabs remain open. A palette document cannot call secret-bearing backup commands. An injected interrupted journal is then recovered after closing and relaunching the actual isolated Chromium profile, restoring tracker records, the fixture key and preferences before UI use. UA layouts at 240/300/380 px pass overflow checks; the 240 px screenshot was visually inspected. No real key, paid request or real-profile restore is involved.

TypeScript, the production build and 148 tests across 15 files passed. All 18 browser scripts passed in the aggregate run. Its additional stalled-worker upgrade variant initially exposed an unbounded preference-hydration wait; bounded startup waiting fixed it, and both normal/stalled upgrade scenarios plus the expanded full-backup scenario passed again. The final open-reference membership optimization was typechecked, unit-tested, built and browser-tested. The build retains an advisory for the shared UI chunk (~515 kB); limits were not suppressed. Remote CI and real native permission prompts were not tested.

The existing sync-unpacked script copied this tested 0.7.8 build into the configured unpacked installation on 2026-10-21, preserving its directory/identity. The user still needs to reload Side Buddy Manager in chrome://extensions and reopen the panel. No export, restore or data inspection in the user's actual Chrome profile was performed.

## Feature cycle · duplicates · 0.7.7 / protocol 13

The duplicate module has 15 new unit/integration checks: exact query/fragment/protocol/case matching; separate open/saved lists and pending exclusion; workspace, archive and home-address scope; protected native flags and metadata-aware suggestions; ID/selection limits and one survivor per address; stable fingerprints across serialization and changing page-generated titles; 50,000-entry indexed grouping; durable homes before close; storage refusal with zero native closes; stale URL/active/survivor rejection; late candidate/survivor changes; activation during a native check; partial native failure without retries; saved-copy trash and complete original-home/metadata restoration.

The production-browser fixture uses an isolated Chromium profile and real native tab APIs. It checks two-step confirmation, active/pinned protection, query-distinct tabs, saved homes before close, retained keeper/other workspace, per-group/member pagination and cross-page confirmation, stale metadata blocking and complete restoration through the actual recovery UI. Ukrainian settings are checked at 240/300/380 px and a local screenshot is visually inspected. The fixture waits for committed page navigation; scanning explicitly reconciles Chrome, and automatic page-title updates do not invalidate URL-based cleanup. Browser/context snapshots use a stable field order for review fingerprints.

Final local results: TypeScript, production build and 133 tests across 14 files passed. All 17 browser scripts and the stalled-upgrade variant passed in the aggregate run. After the final archive badge/default-selection and 100-selection UI refinement, type/unit checks, production build and the duplicate-browser fixture passed again. Ukrainian screenshot layout was visually inspected. Git whitespace checks passed.

The shared UI chunk is approximately 501.6 kB minified and triggers the bundler's advisory 500 kB warning; the build succeeds and no warning threshold is overridden. Screen-reader speech, physical Chrome focus, the installed user profile and remote CI remain outside these automated checks. No installed-extension copy, real-user cleanup or AI request is performed.

## Phase three · 0.7.6 / protocol 12

Seven new unit/integration checks cover provider payload minimization, closed/duplicate/mismatched selections rejected before network use, proposals referencing unsent tabs/destinations, routing priorities/conflicts/protection, stale review rejection after actual browser metadata changes, static UI catalog coverage/parameter parity and preservation of interpolated user content. The earlier tests continue to run.

The new production-browser fixture covers keyboard Home/End through a virtualized 650-link tree, arrow navigation, expansion/collapse, Space selection, Shift+F10 menus and Escape focus restoration. It verifies that rule preview does not mutate rules or destinations, confirmation moves eligible tabs and saved homes remain protected. The actual mocked Gemini transport is inspected for excluded tabs and unrelated workspace metadata. Language changes persist, update a separate palette document, set the HTML language, preserve user titles and fit 240/300/380 px layouts. Ukrainian settings and the Polish panel screenshots were visually inspected locally.

Additional archive coverage checks local/global rows and ancestor breadcrumbs with arrow keys. A fallback tree entry point preserves Shift+Tab access after scrolling unmounts the current roving row. This case was reproduced, fixed and passed in the final fixture. The original AISettings.tsx customization was preserved while its interface strings were localized.

Final local results: TypeScript, production build and 118 tests across 13 files passed. All 16 browser scripts and the stalled-upgrade variant passed in the aggregate run. After the additional focus fix, the phase-three, general smoke, folder-archive and large-tree scenarios passed again. Screenshots remain local; the installed extension and remote CI were not updated/run.

Built-in interface text and common application/provider errors are translated; arbitrary user status names, AI content and unknown Chrome/system/schema diagnostics remain as data/original diagnostics. Automated Chromium does not verify screen-reader speech, native permission prompts, physical keyboard shortcuts or a docked panel in the user's profile. No paid/live Gemini call or installed-extension update is performed by these checks.

## Phase two · 0.7.5 / protocol 11

Coverage includes clean reads with zero Chrome scans/IndexedDB saves, unchanged reconciliation and same-session restart with zero full-state writes, invalidations arriving during a scan, copy isolation, lightweight tracker context, disk failure before close, queue recovery, changed browser IDs, transient blank URL observations and explicit about:blank navigation. Bookmark-store tests cover a single shared load/subscription, last-consumer cleanup, permission revocation and stale load rejection.

The production large-tree browser fixture imports 10,000 saved links and a separate 2,500-level expanded hierarchy. It checks fewer than 150 mounted tree rows, distant reveal scrolling, local search, stable previous recovery records across passive reads, narrow layout and absence of runtime errors. This runs automatically with the other browser checks.

Single local algorithm sample on 2026-10-21 (not a p95 or cross-machine promise):

| Fixture size | Deep index + sections + traversal | Wide index + first search | Warm cached search |
| ------------ | --------------------------------- | ------------------------- | ------------------ |
| 1,000        | 5.0 ms                            | 5.5 ms                    | 0.9 ms             |
| 10,000       | 36.8 ms                           | 34.9 ms                   | 4.1 ms             |
| 50,000       | 144.2 ms                          | 185.1 ms                  | 13.1 ms            |

One isolated Chromium sample measured import of the combined fixture at 1.97 s, revealing a link in the 10k workspace at 1.84 s, local search at 0.187 s and revealing the 2,500th folder at 1.70 s. These timings include the test command/UI path and do not measure physical docked-panel behavior, native input or real-world Chrome profiles. Test snapshots are visually inspected; screenshots and metrics stay local in screenshots/.

AI regression checks exposed a navigation race where query metadata briefly returned an empty/blank address after Chrome had reported the requested URL. The engine now retains observed URL events, protects the last known address and clears retained observations on tab removal/replacement. Regression tests also allow an explicit about:blank navigation.

Final local results: TypeScript, production build and 111 tests across 12 files passed. All 15 browser scripts and the stalled-upgrade variant passed across the final and targeted continuation runs. The new-tab fixture now waits for actual navigation rather than assuming the creation callback is a committed URL. The repeated projects-fixture stall was traced to keyboard dispatch when Escape destroys the focused iframe; its completion now requires observed DOM dismissal, which passed in a fresh normal run. The real Escape action and assertions remain exercised.

No remote CI run or installed-profile update was performed. The existing AISettings.tsx edits remain untouched. Full logical undo snapshots and public snapshot serialization remain a memory tradeoff for very large histories; this phase optimizes passive reads, indexing and row rendering rather than replacing the persistence format.

## Local verification · 2026-10-21

- TypeScript and production build passed for 0.7.4 / protocol 10.
- 96 unit/integration tests passed across 11 files.
- All 14 browser scripts passed, plus the stalled-upgrade variant. The final tab-target guard and snapshot-title bound were subsequently typechecked, unit-tested, rebuilt and checked with the projects browser scenario.
- That additional projects run stalled once without a reported assertion and was interrupted; a fresh run with Playwright step logging passed. The cause of the isolated stall was not established.
- Tracker privacy settings were exercised in isolated Chromium at 240/300/380 px; the 380 px screenshot was visually inspected.
- Git whitespace checks passed. The configured GitHub workflow has not been run remotely in this session.
- No real Gemini request, native permission-prompt test, physical Windows sleep/lock test or installed-profile update was performed. The user's pre-existing AISettings.tsx edits were preserved.
