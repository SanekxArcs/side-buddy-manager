# Nested Tab Manager · 0.7.3

A slim, local Chrome MV3 side panel for daily project work. WXT + React + TypeScript, official shadcn/ui New York components, Tailwind CSS 4.3.3, Dexie, dnd-kit, Zod, Vitest and Playwright. Seven persistent themes: Dark, White, AMOLED, Black, Blue, Red and Beige. Core tab management is local. No analytics, custom server, remote fonts or favicon service. Optional AI uses your Gemini API key.

## Update the connected extension

The installed unpacked folder is the sibling `outputs/nested-tab-manager-chrome`. `npm run build` and `npm run zip` update it directly, copying the manifest last. Open `chrome://extensions` and click **Reload** on Nested Tab Manager. Keep Developer mode enabled. Keep the same folder to preserve the extension identity and local data.

The header shows v0.7.3. A compiled version/protocol handshake detects an old background worker and requests one automatic reload. Reopen the panel afterward. A repeated mismatch shows an error instead of silently ignoring buttons.

For a new installation, unzip `nested-tab-manager-chrome.zip`, enable Developer mode, choose Load unpacked and select its manifest folder. Chrome 116+ is required. Pin the toolbar icon and click it.

## Source location and connected Chrome build

The canonical source for this installation is `C:\Users\Sanekx Arcs\Documents\Repos\personal\tabs-manager`. The earlier Codex output source is an archived copy, not the working checkout.

`npm run build` and `npm run zip` publish to the existing installed folder, preserving the extension ID and IndexedDB data. This machine uses a gitignored `.nested-install.json` containing `unpackedDirectory`. Other checkouts can set `NESTED_TABS_INSTALL_DIR`, create that local JSON file, or use the default sibling `nested-tab-manager-chrome` folder. Source archives do not include machine-specific install configuration or dependencies.

## Custom folder statuses · 0.6.1

Right-click a folder. **Status** is now a compact selector at the top and saves immediately, without needing to blur a text field. Choose **No status** to clear it. Clicking an existing status badge also opens the folder menu.

Open **General settings → Statuses**, or **Manage statuses** beside the folder selector, to add, rename, recolor or delete shared statuses. The color picker uses the nine native Chrome group colors. Status badges always show that color. **Color follows status** also updates the folder icon and any mapped Chrome groups; it defaults on when a status is first assigned and can be switched off for manual folder colors.

Existing free-text statuses are migrated into the shared list. Renaming a status updates current folders and saved snapshots/history; recoloring updates folders that follow it. Deleting a status asks for confirmation and clears its assignments, including saved snapshots, while keeping folders/tabs and their last folder colors. Status configuration is global and is not part of project Undo. Definitions and colors are included in JSON backups; merge import preserves an existing local definition when names match.

`npm run test:statuses` checks immediate assignment, management shortcuts, custom create/rename/delete/colors, native group color changes, persistence, backups and 240–380px layouts.

## Compact panel and active-tab follow · 0.5.3

Pinned tiles stay above the independently scrolling folder/tab list, with their own short scroll area for large collections. Dragging between the pinned strip and folders remains supported.

The permanent workspace search field has been removed. Use the header magnifier or Alt+Shift+K for ranked global search, bookmarks, filters and optional AI search.

Active-tab following is automatic when the panel opens, Chrome activates another tab, or a normal Chrome window gains focus. The panel selects the corresponding workspace, expands ancestors, highlights the active row/tile and scrolls it into view. It follows the actual native window/tab ID, rather than whichever workspace was last browsed. Locate active remains available to jump back manually. Browsing folders is allowed until the next native activation/focus event; ordinary reconciliation does not keep resetting the scroll position. Switching native tabs while viewing Tracker updates the tab destination without closing Tracker.

`npm run test:follow` verifies a long nested list, sticky pins, compact search, native tab activation across two windows, workspace changes, ancestor expansion, scrolling, initial opening and pinned highlighting. Headless Chrome reports window focus imperfectly, so window transitions in this test also trigger real tab-activation events; physical desktop focus remains a manual verification boundary.

## Folder archive and folder reordering · 0.7.1

Right-click a folder and choose **Archive folder**. Its parent and sibling position stay unchanged. Every expanded folder that has archived child folders gets a collapsible **Archive** at the bottom of its children. For example, **Client Leads → Archive → Completed client** stays beside that parent's active projects. Archived subtrees keep all nested folders, live/saved tabs, icons, statuses and saved homes. Open Chrome tabs remain open; **Save & close all** is separate.

The workspace's bottom **Archive** remains available as a global view. It mirrors the original parent paths, e.g. **Archive → Client Leads → Completed client**, including deeper ancestors. Only archived content and the parent paths needed to locate it appear; active sibling projects/tabs are omitted. Parent-path rows are navigation breadcrumbs, with independent collapse state, rather than copies of active projects. Archived pinned tabs appear in these archive trees instead of the active pinned grid. Both views display the same saved items; menus, dragging and restoring operate on their existing identity.

Search includes archived folders and tabs and marks them **Archived**. Choosing a result reveals its parent path and opens the matching local Archive section plus the global view, without unarchiving anything. **Restore folder** returns it to the normal list under its existing parent and position. A child explicitly archived separately stays archived when its parent is restored. Archive flags persist in IndexedDB, snapshots and JSON backups; local/global section expansion is remembered on this browser.

Drag a folder or tab onto the **top quarter** of a row to place it before that item, the **bottom quarter** to place it after, or the **middle of a folder** to nest it. A clear insertion line shows before/after; the folder highlights for nesting. This works with adjacent folder-only rows, nested folders, multiple selected items and first/last positions; no URL row or tiny separator target is required.

`npm run test:archive` checks local/global archive hierarchy, hidden active siblings, independent views/menus, search/reveal, collapse persistence, restoration and narrow layouts. `npm run test:folder-reorder` uses real pointer drags to verify upward/downward folder-only reordering, before/after indicators, nesting, moving back out, nested sibling ordering and reload persistence.

## Custom pinned grid · 0.7.0

The pinned section stays above the scrolling folder list. Its grid button configures **2–12 columns** and **1–24 minimum rows**, separately per workspace. Cells resize with the panel; extra rows appear when tiles need more space, with an independent scrollbar capped at 40% of the panel height.

Drag any tile to any cell, including empty space. Right-click a tile to set its width (columns) and height (1–8 rows), e.g. **2 × 2**. Dropping onto occupied cells keeps the dragged tile there and relocates overlapping tiles to free cells. Reducing grid columns fits tiles into the new width without hiding tabs. This changes extension layout only; native Chrome tab order and folder ownership stay independent. Dragging onto a folder still moves the tab into that folder.

Tiles have **no close, archive or three-dot buttons**. Right-click (or Shift+F10 / the context-menu key) opens their actions: switch/open, unpin, save & close, close, remove a saved pin, change size and customize its icon. Choose an emoji or upload PNG/JPEG/WebP (up to 5 MB, resized locally to a small icon). Reset icon restores the site's favicon. Large tiles show a truncated title. Middle-click still duplicates without saved routing rules.

Grid positions, sizes and icons survive save & close, reopen, panel/worker restart and native Chrome tab-order changes. They are included in JSON backups and project snapshots. Legacy pins keep their existing rank as their initial grid order. Newly pinned tabs fill free cells. Saved pins can be moved without opening them.

Run `npm run test:pin-order` for production-browser coverage of dimensions, 2×2 resizing, pointer moves into empty/occupied cells, custom emoji/image upload, archive/reopen, reload, native moves, backup and narrow layouts. Unit tests also verify collision resolution, validation and workspace isolation.

## New tab button

**+ New tab** beside Tabs / Tracker opens Chrome's native new-tab page in the last-focused normal Chrome window. The new live entry belongs to the selected workspace, is revealed immediately, and keeps that identity as you navigate. It is available from both views and does not create a saved home automatically. **Link** remains the separate action for adding a saved URL.

## New in 0.5.0: automatic daily activity tracker

Open **Tracker** next to Tabs. It starts automatically after this update, even when the side panel is closed. There is no need to start a task or keep Tracker open. Existing Work Buddy app/day history was reviewed as a reference; that separate app and its extension are unchanged and no integration is added.

- **Active foreground time:** only the active HTTP(S) tab in the focused normal Chrome window counts. URL changes create separate visits, preserving the full query string and fragment. Background tabs, incognito, Chrome/extension pages and time in other applications do not count.
- **Pause and idle:** pause/resume in Tracker, its Options, or General settings → Tracker. Idle detection is configurable at 30 seconds, 1, 2 or 5 minutes. Time counts until Chrome reports idle/locked, then stops; this is observed browser activity, not proof of attention or total work time.
- **Local calendar days:** intervals split at local midnight. Browse any date or the saved-day selector. This uses calendar days rather than Work Buddy's manual workday sessions. Historical records preserve the capture timezone and project/folder labels.
- **Reports:** Links aggregates exact full URLs and visit counts. Timeline shows chronological visit intervals. Group by domain, project/folder, custom rules, or all links. Long URLs have Show full URL. Rules support domains (including subdomains) and case-insensitive URL fragments; the first enabled rule wins. Reorder, disable or delete rules without moving any tabs, and regroup old days immediately.
- **Persistence:** activity uses a separate local Dexie database, retained until you clear it. Events checkpoint tab switches, navigation, focus/idle changes, and a one-minute Chrome alarm. A durable cursor supports worker restarts and avoids double counting. Gaps longer than 90 seconds and separate browser sessions are not fabricated as browsing time. Abrupt shutdown may lose up to the last checkpoint; sleep/lock/focus on the user's physical machine still deserves manual verification.
- **AI day recap:** explicit Summarize day with AI uses the same Gemini key/model selector. It sends that selected day's titles, full URLs, durations, captured project labels, time rules and current folder/workspace names. At most 2,000 URL/project combinations (ranked by time) and 500 current groups are included, with omitted counts for links. It reads no page content. The validated summary, highlights and suggestions are saved with that day and can be regenerated. Requests are optional; tracking works without an API key.
- **Data controls:** Options exports the selected day's complete intervals, time rules and summary as separate JSON. API keys are excluded. Clear this day asks for confirmation and preserves other days. Workspace backups intentionally stay separate from activity history. Activity JSON import, Work Buddy communication, screenshots and page-content collection are not implemented.

Verification: `npm run test:activity` runs the production worker/UI in an isolated Chromium profile, including real tab/navigation events and deterministic idle/Gemini fixtures. Unit tests cover midnight splitting, full URLs, custom grouping, pause, focus, incognito/internal-page exclusion, durable worker restart, separate browser sessions and sleep gaps. Live Gemini billing/model availability and physical Windows sleep/idle events are not exercised by these automated tests.

## Durable pinned tabs

Pinning a web tab in Chrome or Nested Tabs saves its home address automatically. Closing it in Chrome or using Save & close keeps its tile in the extension’s pinned strip. Closed pinned tiles have a small muted dot; clicking reopens the saved home as a native pinned Chrome tab. Pin/Unpin also works on closed saved links without opening them. External Chrome unpinning updates the saved pin preference. Removing a closed pinned tile explicitly removes its saved place.

## Quick save and close

The archive icon next to a live tab saves its home (if not saved yet) and closes its Chrome tab while keeping it in Nested Tabs. For pinned tiles, right-click and choose **Save & close**. Click the saved entry to reopen it.

A folder’s archive icon saves and closes all open tabs, including nested folders, while preserving the tree and existing home addresses. When all its tabs are closed, the icon becomes Play to open the whole group. A partially open group can also use **Open all** in its menu to restore missing tabs without duplicating live ones. **Save & close all** is available in folder/workspace menus. The × action remains separate.

## General settings and themes

Open the header gear **General settings** for five compact sections:

- **Appearance:** Dark, White, AMOLED (pure black), Black (charcoal), Blue, Red and Beige. Changes apply immediately, persist locally and sync to open search pages.
- **AI:** the Gemini key, model selector, available-model loading and key removal. AI grouping choices remain next to the grouping preview.
- **Search:** optional Chrome bookmark access and quick-search shortcut guidance.
- **Workspaces:** select a workspace and choose its Ask / Save / Remove closure policy. Folder-specific styling, rules and native mapping remain in folder menus.
- **Data:** JSON import/export, snapshots/recovery and refresh of open tabs. Theme preferences and API keys are not included in workspace JSON.

Long names in AI previews truncate with a full-title tooltip; explanations wrap. Settings and grouping previews are checked at 240, 300 and 380 px widths.

Run `node tests/settings-browser.mjs` to verify themes, reload persistence, live palette synchronization, narrow settings layouts and closure-policy changes in an isolated Chromium profile.

## New in 0.3.0: search, bookmarks and AI grouping

**The whole tab row is draggable:** press and move the title, favicon or empty row space by at least 6px. Pinned tiles can also be dragged into folders. The grip remains available for keyboard dragging. Home, close, menu buttons, selection checkboxes and Ctrl/Shift selection stay independent; a drag does not activate/open the tab. Native image dragging is disabled on favicons.

The compact search dialog uses ranked multi-word matching across names, current/home URLs, paths, statuses and notes, with accent-insensitive matching and one-edit typo tolerance for words of at least four characters. Title prefixes rank above title words, URL and path matches. Global search is available from the header magnifier, the search-everywhere link and Alt+Shift+K. It supports All, Tabs, Saved, Bookmarks and Projects filters, highlighted matches, live updates and keyboard navigation.

**Include bookmarks** asks Chrome for the optional `bookmarks` permission. Search then reads the native bookmark tree, including folder paths, and refreshes on bookmark changes. Global search includes matching bookmarks when access is enabled. Clicking a bookmark focuses an already-open exact URL or opens it in the last-focused normal window. This release reads/opens bookmarks; it does not create, move, rename or delete them. Bookmark Helper remains a separate, unchanged extension and no private settings or API keys are shared.

### Configure optional AI

Open **AI group → AI settings**. Enter your own Gemini API key, save it and allow access to `generativelanguage.googleapis.com` when Chrome asks. Load models to see the models available for your key. The default is **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`). Choose a model from the compact selector; Load models adds the models returned for your key and remembers the list. Save AI settings persists your choice. Existing saved selections are preserved. No key is bundled or copied from Bookmark Helper. AI settings are local and excluded from project JSON exports, snapshots and source archives.

**AI grouping** analyzes the titles, URLs and existing folder paths of all open HTTP(S) tabs in managed normal, non-incognito windows. It does not read page bodies, cookies or navigation history. Chrome/internal/file pages are left unchanged. No tab moves during analysis. Review the proposed existing/new folders, expand their tab lists and uncheck individual tabs or entire groups. **Create routing rules** is off by default; enable it before analysis to request rule suggestions and keep it enabled when applying to create them. Turn it off to apply grouping alone.

**Create Chrome tab groups** is on by default. Each physical window gets its own native group; windows are never merged. Pinned tabs keep their pin and only change logical folder. Existing home URLs and custom names survive grouping. Proposed domain/URL rules are normalized and rejected if they would capture currently open tabs outside the proposed group. Rules are checked again after individual exclusions and stale-tab filtering.

Applying rechecks every tab ID, URL and parent folder. Closed, navigated or manually moved tabs are skipped; invalid/deleted destinations reject the logical batch before mutation. Proposals expire after 20 minutes and survive worker restarts in session storage. The result reports moved/skipped tabs, new folders and rules. Undo restores the tree/rules through Snapshots & recovery; Chrome membership is reconciled. It does not close/reopen tabs.

**Ask AI** in global search finds related items by meaning from up to 2,000 items in the selected source filter, favoring recent/favorite items when the library is larger. It runs only on explicit click. Ordinary search always stays local and works without AI. Grouping/search requests exceeding 350,000 input characters show a size error rather than silently omitting data. API errors, quotas, blocked/truncated replies and invalid IDs show an error and do not apply an AI proposal. Provider output is validated and rendered as text.

See [PRIVACY.md](./PRIVACY.md). Optional Chrome permission prompts and a working Gemini key are required for these features; they do not affect local tab management.

## Saved homes and custom names

- Right-click a tab. **Custom name** is saved on Enter or when leaving the field; navigation does not replace it with Chrome's page title. This is the extension's name, not an alteration of the website document title.
- **Save home** records the current URL, display name and pin state. **Update home** deliberately replaces that saved address.
- Browse normally in the live tab. An amber **⌂** indicates that its current URL differs from home. Click it or **Go home** to navigate the same tab back. Closed homes reopen at their saved address.
- A saved home survives closing its tab, native Chrome group, window or browser. **Save & close all** preserves existing homes and saves previously unsaved tabs before closing them. **Resume all** reuses live instances and opens missing saved links in the last-focused normal window.
- **×** closes a live tab. Protected homes remain in the tree. For transient unsaved tabs, × closes and removes the entry. On a closed saved entry, × explicitly removes the saved place. **Forget saved place** in settings removes protection; if already closed it removes the entry as well.
- Other unsaved closures use the workspace policy: **Ask** by default, Save, or Remove. Ask creates a durable Pending closure; Save turns the link into a protected home.

A home is a saved address and extension metadata. It does not capture cookies, login state, scroll position, form contents, website application memory or the browser's navigation history. Exact URL comparison includes query strings and fragments.

## Projects and organization

Unlimited nested folders, global workspaces across normal non-incognito Chrome windows, manual nesting/reordering, cross-workspace moves, live/saved indicators, Chrome favicons, pinned icon tiles and external pin/unpin reconciliation are included. Folder names/icons/chevrons expand or collapse the folder. Tab clicks activate the live tab and focus its window, or open its saved home.

Folder/workspace menus provide **Resume all**, **Save & close all**, **Snapshot**, notes and favorites. Folder status accepts a custom label or presets: Not started, In progress, Waiting, Done and On hold. **Color follows status** maps those presets to Chrome-compatible colors. Custom statuses keep the chosen color. Folder icons accept emoji or uploaded PNG/JPEG/WebP images; uploads are resized locally to 64×64. Default folder icons are filled. Manual folder color remains available.

**Select** shows checkboxes, including pinned tabs. Ctrl/Cmd-click toggles a row; Shift-click selects a visible range. Select visible selects the current visible rows and pinned tiles. Bulk actions move, save homes, open, or save and close the selected items. Folder selections include descendants for save/open/close. Moves validate the entire graph before applying, reject cycles, and move a selected parent only once. Drag any selected row to move the selection into a folder or between rows. The Move selector works across workspaces without dragging. Selection is cleared on workspace change.

Middle-click any regular or pinned tab to duplicate its current live page (or a closed entry's home). The copy has no custom name or saved home, is unpinned, and starts with automatic routing disabled. It remains in the same logical folder. Its **Automatic routing** switch can re-enable rules.

The current workspace and theme are remembered. Live active tabs have a subtle accent. **Locate active** reveals the active tab in the last-focused normal window.

## Automatic folder rules

In a folder menu, add either **Domain + subdomains** (for example `youtube.com`) or **URL contains** (for example `/projects/client-a/`). Domain matching is case-insensitive and boundary-aware: `m.youtube.com` matches; `evil-youtube.com` and `youtube.com.evil.test` do not. URL substring matching is case-sensitive.

Enabled rules run when added/changed and when a new tab or changed URL is observed, across windows. Apply rules now rescans existing eligible tabs. Lower numeric priority wins; ties prefer a longer pattern, then stable rule ID. The MVP UI creates equal-priority rules. Saved homes are excluded. Manually moving a tab disables its automatic routing until re-enabled, preventing a rule from fighting your choice. Deleting a rule does not move existing members back.

Rules organize the extension tree. Enable the folder's **Chrome groups** switch to also group its direct live, unpinned children in Chrome. Nested folders have independent mappings. Each physical window gets a separate native group. Chrome's native groups remain flat.

External native rename/color/collapse, membership changes, navigation, pinning, movement between windows and replacement tab IDs reconcile back into the tree. Deleting a folder/workspace keeps its contents and live tabs. Rules targeting a deleted folder are removed.

## Search from any page

**Alt + Shift + K** opens a centered command palette on the current ordinary webpage. Search names, URLs, folder paths, statuses and projects across every workspace; favorites rank first. Use arrows and Enter, or click a result. Tabs activate/open; folders and projects open the side panel, switch workspace and expand their ancestors. Escape or clicking the backdrop closes the palette and returns focus.

Chrome restricts injection into internal pages and some protected sites. There, the shortcut falls back to a small extension search window. The panel header's search icon opens that window too. Change the shortcut at `chrome://extensions/shortcuts` if another extension or your OS uses it.

The extension uses `activeTab` and `scripting` only after the shortcut is invoked. It inserts an isolated extension iframe and does not read the webpage content or run an always-on content script. The palette's resources are packaged locally.

Chrome controls the docked panel's placement and minimum width. Choose left/right in Chrome Settings → Appearance → Side panel; drag the divider to resize it. The extension content supports 240px but cannot override Chrome's minimum or replace the native tab strip with an icon rail. [Chrome side panel help](https://support.google.com/chrome/answer/13156494?hl=en).

## Snapshots, recovery and backups

The footer clock opens **Snapshots & recovery**. A folder/workspace snapshot stores a named copy of its tree, homes, metadata and rules. **Restore copy** creates a separate saved project; it does not overwrite current work or open tabs. Restored rules start disabled. The last 30 snapshots are retained. These copies can serve as basic reusable project starting points.

**Undo tree change / Redo** restores organization and rules, up to 30 changes. It does not close or reopen Chrome tabs. Already-open entries introduced later are preserved in Inbox. Recently removed tab entries can be restored as saved homes; at most 100 are kept for 30 days. Emptying recovery data is not automatic beyond these limits.

JSON export includes the current tree, homes, custom names, icons, statuses, notes and rules, excluding runtime tab/window IDs. It exports the current organization, not local undo history, trash or separate snapshots. Import validates IDs, graph structure and types, merges with new IDs, opens/closes nothing and disables imported rules. Legacy saved links become protected homes. Limits: 20 MB, 50,000 tree nodes, 5,000 rules. Reimporting deliberately creates a second copy.

Dexie schema v2 migrates existing saved links in place and retains an untouched `migration-v1-backup`. Current and previous state snapshots are saved transactionally in IndexedDB. Chrome bindings are trusted only within the matching browser session. Browser restart recovery matches exact URLs one-to-one, preferring formerly live entries, with a two-minute delayed restoration interval.

## Develop and verify

Use Node 22.12+ and npm. The lockfile fixes dependency versions.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:projects
npm run test:ai
npm run test:upgrade
node tests/upgrade-smoke.mjs --stalled
npm run zip
```

Browser checks load the actual built MV3 extension in disposable Chromium profiles, never your real profile. Baseline checks cover tab/group APIs across two windows, pin/unpin, closures, import, drag/drop, theme persistence, focus trapping and 240–380px layouts. Project checks cover real home save/navigation/return, custom names, protected closure, middle-click duplication, status/icon/rules, bulk moves, snapshot copies, global search, embedded palette resources and folder reveal. Upgrade checks reproduce an old or stalled worker and verify recovery followed by real Pin and × actions. Screenshots are in `screenshots/`.

Unit/integration tests cover home preservation through navigation/closure/restart, project resume, atomic bulk validation, snapshots, tree undo, trash, safe domain matching, rule routing, duplicate isolation, backup metadata, v1 database migration, deep trees, close policies, worker/session recovery and Chrome API failures.

Automated browser tests open the side-panel document as an extension page and exercise the palette embed directly. Physical shortcut delivery by your OS, the actual docked side panel's placement, full GUI restart/session restore and prolonged use with your real profile still need a manual check. A build passing does not prove those interactions.

## Remaining work / boundaries

- Dedicated archive and template management, essentials strip, window chooser, duplicate cleanup, tab discard/memory controls, scheduled snapshots, scheduled reminders and advanced rule priorities/regex are not implemented.
- No cloud/device sync, collaboration, full browser history restoration, Firefox support or virtualized large-tree rendering. Full state snapshots trade simplicity for memory usage on very large libraries.
- Chrome does not expose its separate saved-but-closed native group catalog. Open a native saved group once to import it; save its tabs/homes inside the extension to retain an independent local copy. There is no hidden-catalog synchronization.
- Native-tab-strip ordering is not projected from tree drag order. Group membership is; external Chrome index changes update live entries.
- Identical URLs cannot identify separate form/login/history state after a full browser restart. Restore races beyond the recovery interval may create extra entries.
- Chrome API operations and IndexedDB cannot commit in one transaction. Save-and-close persists homes before closing, but unexpected process termination during other operations remains a recovery edge case. Export important work regularly.
- Internal URL reopening uses a limited allowlist: blank/new tab, settings, extensions, history, downloads and bookmarks, plus HTTP(S)/file URLs. Chrome may impose further restrictions. Incognito, popup and DevTools windows are outside the managed tree.
- Full ARIA tree arrow navigation is not implemented; controls use normal Tab navigation. The command palette supports arrows, Enter and Escape.

## Source map

| File                        | Purpose                                                     |
| --------------------------- | ----------------------------------------------------------- |
| `core/engine.ts`            | Serialized commands, Chrome reconciliation, project actions |
| `core/model.ts`             | Tree, saved-home model, migration defaults, closure policy  |
| `core/rules.ts`             | Safe domain/URL matching and deterministic routing          |
| `core/backup.ts`            | Validated portable tree import/export                       |
| `db/database.ts`            | Transactional persistence and v1 migration backup           |
| `components/TabPanel.tsx`   | Compact tree, multi-select, drag/drop, pinned tiles         |
| `components/ItemExtras.tsx` | Homes, folder metadata/rules, snapshots and recovery        |
| `entrypoints/palette/`      | Global search UI                                            |
| `core/page-palette.ts`      | On-demand page overlay with isolated iframe                 |
| `components/ui/`            | Official locally owned shadcn components                    |
| `tests/`                    | Unit, persistence, actual Chrome and upgrade checks         |

[Chrome tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [Groups API](https://developer.chrome.com/docs/extensions/reference/api/tabGroups) · [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) · [Commands API](https://developer.chrome.com/docs/extensions/reference/api/commands) · [WXT](https://wxt.dev/guide/essentials/entrypoints)

## AI/search verification boundary

`npm run test:ai` loads the production JavaScript in an isolated Chromium profile. Its fixture manifest pregrants the production optional bookmark/Gemini permissions to avoid native permission bubbles in headless CI. Gemini is replaced at the worker fetch boundary with structured test responses: there is no paid request, real API key or claim about live model quality. It exercises settings/model loading, proposal review, existing/new groups, cross-window projection, stale-tab skips, home/pin preservation, opt-in rules, rule execution, undo, whole-row/favicon/pinned-tile dragging, bookmark/local/semantic search, missing-key feedback and secret-free exports. Native permission-prompt acceptance, live Gemini service behavior with your own key and OS-level shortcut delivery need a manual check.

Status order: open **Settings → Statuses** and use **↑ / ↓** beside a status. Folder selectors use this saved order; **No status** remains first. The order survives restarting the extension and is included in JSON exports.

## Tree guides and compact row actions · 0.7.2

Subtle connector lines show folder nesting in the main tree, local folder archives and the global archive paths. Lines follow visible siblings and stop at the final branch, updating when folders or archives collapse. Row ellipsis buttons are removed. Right-click a folder/tab, or focus its title and press Shift+F10 / the context-menu key, for all item actions. Saved tabs keep their Home action at the far right, after close/remove; the amber away-from-home indicator and return-to-saved-URL behavior are preserved. Tabs without a saved home reserve no Home/menu button space.

Tracker groups start collapsed on opening Tracker or changing the date/grouping mode. Click a group heading to expand it; background tracking refreshes preserve that choice.
