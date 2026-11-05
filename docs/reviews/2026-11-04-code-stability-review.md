# Nested Tab Manager — 1.0 stability / correctness / performance review

Reviewed on 2026-11-04 against 0.8.25 (commit `2cdd31a`, "today's history export" + "move tab to new window"). Read-only review.

## Executive summary

- **Checks pass.** `npm run typecheck` → exit 0 (wxt prepare + tsc clean). `npm test` → 31 files / 253 tests passed. `npm run build:check` → exit 0, total 1.31 MB; one Vite warning: chunk `backup-preferences-*.js` is **701 kB** (shared by side panel *and* the injected palette). Note: the machine's active nvm Node is v10, which cannot run WXT/vitest; checks were run by prepending a Node 22/24 install to PATH. `npm run check` will fail for anyone on the default Node until `nvm use` — worth an `engines`/`.nvmrc` entry.
- **Architecture is sound for MV3.** All `chrome.*` listeners are registered synchronously at top level of `defineBackground`; periodic work uses `chrome.alarms`; the engine is a single serialized writer with zod-validated commands; persistence is one atomic Dexie snapshot with a `previous` copy; full-backup restore is journaled with rollback. No `any`, no `innerHTML`/`eval`, no TODO/FIXME. Nothing Critical.
- **The main 1.0 risk is write amplification, not corruption.** Three independent paths turn *every tab switch* into forced full-state IndexedDB writes (current + previous, including 30 undo snapshots) plus broadcasts and panel re-reads: follow-active `reveal`, the activity tracker's event capture, and the 5-second tracker poll that itself writes. Details in H1/H2.
- **One availability trap:** a single `activityReady` promise gates every message; if startup recovery rejects once, the worker is dead for its lifetime with an opaque Dexie error (H3). Related: the panel reloads the whole extension after a 4 s handshake timeout (M1).
- **Test coverage is strong on core logic** (engine, activity, backups, sync, duplicates) and absent on the glue: background wiring, handshake/reload, follow-active, activity polling store, native drag, windowing, palette injection, and all React components (browser scripts exist but are outside `npm test`).

## Findings

### High

**H1. Follow-active turns every tab activation into a forced persisted mutation + broadcast + re-read.**
`lib/use-follow-active.ts:386-393` sends `read` then `reveal` on each `tabs.onActivated`/focus change. In `core/engine.ts:1376-1379` `reveal` sets `expanded=true` on all ancestors and a fresh `focusRequest` uid token, and `engine.ts:1554` persists it with `force=true` (only read/reconcile/export are unforced). `db/database.ts:27-33` then writes the *whole* state twice (`previous` + `current`), including `history` (30 snapshots). `background.ts:146-152` broadcasts `stateChanged`, so `TabPanel.refresh` (`components/TabPanel.tsx:227-234`) issues another `read`. Meanwhile the same activation also fires the debounced `reconcile` and `track()` — four `pull()`s (windows.getAll + tabs.query + tabGroups.query each) per tab switch. Side effect: folders auto-expand on every switch, which is persisted and undo-invisible.
*Fix:* make `reveal` non-persisting (treat like `read` in `engine.ts:1554`, keep `focusRequest` in memory or `storage.session`), or have the panel compute the reveal locally from the `read` result and only send `edit expanded` when something actually needs expanding. Also skip `notify()` for `reveal` in `background.ts:195-200`.

**H2. Activity tracker write amplification from title ticks and from the panel's 5 s poll.**
`entrypoints/background.ts:25-29` calls `track()` for the active tab on any `info.title` change. Pages that tick their title (YouTube, chat "(3) …", timers) therefore run `capture()` per tick: `activity-service.ts:143-149` → `observed()` (idle.queryState + windows.getLastFocused + tabs.query + `engine.tabContext`, which runs a full engine `read`/`pull`) → `commit()` writes `meta.put` and `intervals.put` inside a transaction every time. Separately, while the panel is open `lib/use-activity.ts:267,306` polls `trackerRead` every 5 s for *today* (TabPanel always subscribes for the footer clock, `TabPanel.tsx:107`), and `trackerRead` is a write path: `activity-service.ts:299-304` commits the cursor, then `:336-344` recomputes `activitySummaryPayload` over all rows and SHA-256s it whenever a summary exists. Plus `WorkBuddyConnection.tsx:63` polls status every 5 s when open.
*Fix:* in `background.ts` only `track()` on `info.url` or `status==='complete'`, not `info.title`; make `trackerRead` read-only (commit only on explicit checkpoints/alarm), cache the digest by (`through`, `privacyEpoch`), and raise `POLL_MS` to 30–60 s or switch to a `trackerChanged` push message.

**H3. One rejected startup promise disables the whole worker.**
`entrypoints/background.ts:18` `activityReady = backup.recover().then(() => activity.initialize())`. Every handler (`:19-23, 54-57, 83, 118, 139, 159, 176, 209`) chains on it; a single rejection (IndexedDB open/quota failure in `TransferDatabase` or `ActivityDatabase`, Dexie `UnknownError`) makes every command — including plain `read` — fail with the raw Dexie message until Chrome restarts the worker, and `reconcile` never runs. Suspected frequency: rare, but the failure mode is total.
*Fix:* catch inside `activityReady` (`.catch(e => { console.error(e); recoveryFailed = e; })`) so tree commands still work, retry recovery lazily on the next message, and surface a specific user message ("Storage unavailable…").

### Medium

**M1. Handshake timeout triggers `chrome.runtime.reload()`.** `lib/panel-request.ts:197-218`: if the handshake doesn't answer within 4 s the panel reloads the entire extension (closing itself and the palette), guarded only by a 60 s marker. A slow service-worker cold start (wake from sleep, heavy disk) looks identical to a stale worker. *Fix:* retry the handshake 2–3× with backoff; reload only on an *answered* version/protocol mismatch; otherwise show the manual-reload hint.

**M2. Work Buddy sync loads the entire interval table every minute.** `core/workbuddy-sync.ts:458-468` runs `activity.withBackup` (which also commits a checkpoint, `activity-service.ts:154-157`) and `intervals.toArray()` *before* checking whether local delivery is on or the cloud cadence is due (`:505-507`). With cloud-only at 60 min, 59 of 60 alarm ticks copy every row for nothing; with local on, every day in retention is re-serialised and hashed each minute. *Fix:* check `local.enabled` / `nextCloudAt` first; read only days ≥ cutoff via `where('day').aboveOrEqual`; cache per-day hashes keyed on row count + max `end`.

**M3. Partial-failure results are persisted but not undoable.** `core/engine.ts:790-803` mutates `this.state` in place; `:1557-1567` persists on error, but the `before` snapshot (`:844-847`) is only pushed on success (`:1547-1549`). Example: `bulk close` (`:1311-1318`) throws at tab 10 of 50 → the first 9 are closed and saved, the trial `nodes` already replaced (`:1308`), state persisted with `s.error`, and no undo entry. Same for `ruleUpsert` loops (`:1325-1328`) if `moveNode` throws mid-way. *Fix:* in the catch, if `signature(s) !== savedSignature`, push `before` to history before persisting.

**M4. Row rendering/drag scale.** Every `Row` registers 1 draggable + 3 droppables (`components/TreeRow.tsx:166-174`), is not memoised, and receives ~30 fresh closures per `TabPanel` render (`TabPanel.tsx:581-654`). Because of H1 the panel re-renders on every tab switch; below the 300-item virtualisation threshold (`WindowedList.tsx:139`) all rows re-render inside motion `ListItem`s, and dnd-kit measures up to 900 droppable rects on drag start. *Fix:* `React.memo(Row)` with id-dispatching callbacks (`onAction(id, kind)`), one droppable per row with before/inside/after derived from pointer Y (as `NativeTabDrag.tsx:255-272` already does), lower the virtual threshold to ~120.

**M5. Recovery metadata lives only in worker memory.** `engine.ts:171-173, 338-342`: `formerBindings`/`formerlyLive` drive the same-site rebinding for SPAs whose URL moved on. If the worker is killed and restarted inside the 120 s `recoveryUntil` window, exact-URL recovery still works but same-site fallback silently degrades to duplicates. *Fix:* persist `formerBindings` into `State` (e.g. `recoveryBindings`) alongside `recoveryIds`.

**M6. Pull cost is O(tabs × nodes) on window restore.** `engine.ts:403` (`s.nodes.some` per old binding), `ruleDestination` (`core/rules.ts:267-275`, `s.nodes.some` per rule per changed tab), `closeNode→workspace→ancestors` rebuilding a Map per call (`core/model.ts:211-226, 306-308`), and `moveNode→children` sorting per opener-placed tab. Fine at 2k nodes; a 100-tab restore into a 20k-node library is seconds. *Fix:* build `byId`/folder sets once per `pull()` and pass them in.

### Low

- **L1. Duplicated wiring.** Two `alarms.onAlarm` listeners (`background.ts:34-38, 99-101`); `setPanelBehavior` + `alarms.create('reconcile')` both at top level (`:240-241`) and in `onInstalled` (`:94-98`). Harmless; consolidate.
- **L2. Dead prop.** `searching` is always `false` (`TabPanel.tsx:635`; consumed at `TreeRow.tsx:78,210,307`).
- **L3. Secrets at rest.** Gemini key (`core/features.ts:27-31`) and Work Buddy write/access keys (`workbuddy-sync.ts:334-340, 393-405`) sit in `chrome.storage.local` plaintext; backups include the key only with explicit `includeApiKey` (`full-backup-service.ts:438`). Normal for extensions — document in PRIVACY.md and keep the backup default off.
- **L4. `web_accessible_resources`** exposes `palette.html` and `assets/*` to all http/https/file origins (`wxt.config.ts:35-41`); `use_dynamic_url` mitigates fingerprinting. The palette iframe only accepts a `nested-palette-close` message from its own frame/origin (`core/page-palette.ts:174-181`), and the palette posts to `'*'` with no data (`entrypoints/palette/main.tsx:30`). Acceptable; restrict `assets/*` to the palette's chunk if practical.
- **L5. Bundle.** The palette (injected into arbitrary pages) loads the same 701 kB chunk as the side panel. Code-split `UnifiedSearch` from settings/backup/AI/tracker.
- **L6. Oversized units.** `TabPanel.tsx` 1703 lines; `Engine.run` is a ~780-line if/else chain (`engine.ts:790-1569`). Split into a command-handler map; extract the selection/bulk bar, pinned section and dialogs from TabPanel.
- **L7. Today export** (`activity-service.ts:275-298`) loads all intervals then filters; use `where('day').equals(today)`.
- **L8. No quota handling.** `Database.save` failure surfaces as a generic error; the engine correctly keeps `savePending` and retries on the next command (`engine.ts:1562-1566`) but the user gets no "storage full" hint.
- **L9. Debounced reconcile timer** (`background.ts:51-62`) is in-memory; if the worker dies inside the 120 ms window the 1-minute alarm is the only catch-up. Acceptable.
- **L10. Coverage gaps (verified by grep).** No unit tests reference `background.ts`, `panel-request.ts`, `use-follow-active.ts`, `use-activity.ts`, `NativeTabDrag.tsx`, `WindowedList.tsx`, `lib/tree-drop.ts`, `core/page-palette.ts`, `core/home.ts`, or any React component. Browser scripts (`tests/*-browser.mjs`, `scripts/verify-browser.mjs`) cover some of this but only under `npm run check`.

Verified-good items worth keeping: zod `.strict()` on every command and backup schema with `satisfies Record<Command['type'],…>` guaranteeing coverage; `sender.id` + channel + per-origin checks for Work Buddy/backup commands (`background.ts:103-118, 139-145`); journaled restore with rollback and `blockForRecovery` (`full-backup-service.ts:574-601`); `shareUnchanged` structural sharing of undo snapshots; `keepWindowsOpen` before every close; opener/duplicate placement; `transferTab` guarded by `expectedWindowId`.

## Stabilization checklist for 1.0

1. Make `reveal` non-persisting and non-broadcasting (H1); verify with a test that a tab switch causes zero `repo.save` calls.
2. Stop `track()` on `info.title`; make `trackerRead` read-only; cache the summary digest; poll ≥30 s or push (H2).
3. Wrap `activityReady` so recovery failure degrades instead of disabling the worker; add a clear storage-error message (H3).
4. Replace the 4 s handshake → `runtime.reload()` with retries; reload only on confirmed mismatch (M1).
5. Gate Work Buddy sync reads on cadence/enablement and query by day range (M2).
6. Push the `before` snapshot to history on partial failure (M3) and add a test for "bulk close fails mid-loop is undoable".
7. Memoise `Row`, cut droppables to one per row, lower the virtual threshold; measure with `tests/large-tree-browser.mjs` (M4).
8. Persist `formerBindings` for restart-safe recovery (M5).
9. Index `pull()` once per run; benchmark a 500-tab restore into a 20k-node library (M6).
10. Add `.nvmrc`/`engines` (Node ≥22) so `npm run check` works on the default toolchain.
11. Code-split the palette entry; target < 250 kB for the injected UI (L5).
12. Add unit tests for `panel-request` handshake logic, `use-follow-active` (fake chrome), `use-activity` store, `tree-drop`, `page-palette` (jsdom), and at least a smoke RTL render of `TabPanel` with a 300-node state.
13. Run the full browser suite (`npm run test:all-browser`) in CI or a documented pre-release step; it is currently the only coverage for drag/drop, windowing and the palette.
14. Handle `QuotaExceededError` explicitly with a user-facing "storage full — export a backup" message (L8).
15. Remove duplicate alarm/panel wiring and the dead `searching` prop; split `Engine.run` into per-command handlers and `TabPanel` into ≤400-line pieces (L1, L2, L6).

## Status after 0.8.27 (2026-11-05)

| Item | Status | Notes |
|---|---|---|
| H1 reveal write amplification | Done | Reveal skips the Chrome pull when nothing changed, persists only if a folder was expanded, and the panel that asked is not re-notified. Test: tests/stability.test.ts. |
| H2 tracker write amplification | Done | No capture on title-only updates; tracker reads extend the open visit without observing Chrome and write nothing when no visit is open; recap staleness cached; background pushes a trackerChanged message so the panel polls every 20 s instead of 5 s. |
| H3 startup promise disables worker | Done | Recovery failure is caught; tree commands keep working, tracker/backup/Work Buddy commands report a clear storage error. |
| M1 handshake reload | Done | Three handshake attempts (3/4/5 s) before the one-time reload. Test: tests/panel-request.test.ts. |
| M2 Work Buddy sync reads | Done, scope changed | Local bridge removed entirely. Cloud backup once a day, retry after 30 min, cadence checked before any database read, only the last 90 days read. Alarm every 30 min. |
| M3 partial failure undo | Done | Undo entry pushed when a failed command changed the tree. Test in tests/stability.test.ts. |
| M4 row rendering / droppables | Deferred | Needs stable row callbacks and a drag/drop redesign; too risky to do blind. Virtual threshold left at 300 because browser tests assert on rendered rows. |
| M5 recovery bindings in memory | Done | Persisted as State.recoveryBindings, cleared after the window. Test in tests/stability.test.ts. |
| M6 pull cost | Partly | Per-binding node scan and per-rule folder scan replaced by sets. ancestors/workspace maps still rebuilt per call. |
| L1 duplicate wiring | Done | Single alarm listener; onInstalled only reconciles. |
| L2 dead prop | Done | searching removed. |
| L3 secrets at rest | No change | Documented behaviour; backup default stays off. |
| L4 web_accessible_resources | No change | |
| L5 palette bundle | Deferred | Needs code-splitting of the shared chunk. |
| L6 oversized units | Deferred | Pure refactor, no stability gain by itself. |
| L7 today export | Done | Reads only today's rows. |
| L8 quota handling | Done | QuotaExceededError mapped to a plain message. |
| L10 coverage gaps | Partly | New unit tests for handshake, reveal, partial failure, recovery restart, tracker reads, daily cadence. |
| Checklist 10 (.nvmrc/engines) | Done | |
| Checklist 13 (browser suite) | Run manually | npm run test:all-browser executed before release. |

Known pre-existing failure: tests/projects-browser.mjs step "Auto-follow moved the panel to the newly active ordinary page in Inbox" fails on the committed code as well (verified by stashing the working tree). The installed Chromium reports an opener for pages Playwright creates, so the page is placed beside its opener in the Dashboard folder rather than in Inbox. Not caused by 0.8.27; fix the test or the opener rule separately.
