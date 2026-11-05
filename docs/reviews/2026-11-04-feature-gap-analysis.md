# Nested Tab Manager — competitive gap analysis (November 2026)

Research scope: README.md, docs/FEATURES.md, CHANGELOG.md (full), wxt.config.ts, core/features.ts, shared/features.ts, components/GeneralSettings.tsx, components/TabPanel.tsx (command types), plus greps across core/ and components/. Chrome Web Store detail pages are behind a consent wall, so ratings/user counts come from mirror listings (chromeboard, extpose) and a May-2026 roundup; treat those numbers as approximate.

## 1. Inventory of what we already have (evidence)

- Nested workspaces → folders → subfolders with notes, statuses, favorites, custom icon/emoji/color (core/model.ts `notes`, `status`, `statuses`; ItemExtras labels "Project notes", "Custom icon", "Folder color").
- Live tabs + saved links in one tree; Save & close, Save & close all, Saved home / "Go home" / "Away from home" (core/home.ts, 0.8.0).
- Pinned grid with large tiles and saved-but-closed pins (core/pin-grid.ts, 0.7.0, 0.8.23).
- Local fuzzy search with filters, on-page overlay via Alt+Shift+K (core/search.ts, core/page-palette.ts), optional native bookmark search (optional `bookmarks` permission).
- Native Chrome tab groups mapping (`tabGroups` permission; "Mapped Chrome group", "Chrome groups" labels).
- Move tab/folder to new window with state kept, "Move back to main window", separated-window badge (0.8.7, 0.8.12).
- Manual Sleep (chrome.tabs.discard, engine.ts:1416), Never sleep, Keep open (0.8.11, 0.8.15).
- Duplicate review/cleanup incl. saved links (core/duplicates.ts, 0.7.7, 0.8.10).
- Domain/URL routing rules with preview (core/rules.ts, 0.7.6).
- Archive folders + archive suggestions after N idle days (core/folder-archive.ts, 0.8.13).
- Undo/redo, snapshots, Recently removed (30 days), workspace JSON export, full JSON backup/restore with review (core/backup.ts, core/full-backup-service.ts).
- Close policy per workspace (ask/save/remove, model.ts `ClosePolicy`).
- Opener-aware placement (engine.ts:185 `observeOpener`, tests/opener-placement.test.ts) — partial "tree of origin".
- Follow active tab (lib/use-follow-active.ts), tree keyboard navigation (KeyboardTree.tsx), Ctrl/Shift multi-select + bulk bar.
- 14+ themes + separate accent, reduced motion, EN/UK/PL.
- Optional activity tracker with privacy modes, retention, project attribution, exports for Claude (core/activity*.ts).
- Optional Gemini: grouping proposals, semantic search, day recap (core/ai.ts, core/features.ts).
- Optional Work Buddy local/Convex delivery of activity only.
- Exactly one keyboard command (`search-projects`, wxt.config.ts). No `contextMenus`, `omnibox`, `notifications`, `chrome_url_overrides` (grep: 0 hits). No tags (0 hits). No auto-sleep timer (only manual discard). No sharing/export-as-page. No license chosen yet (README).

## 2. Competitor snapshot (pricing + praised features)

| Product | Model | What reviews/sites praise | Source |
|---|---|---|---|
| Workona | Free up to 5 spaces; Pro/Team subscriptions (aggregators $6–9/mo) | Spaces per project, autosave + cloud backups, cross-device sync, tab suspension, resources/cloud-doc integrations, team sharing | https://workona.com/ , https://workona.com/pricing , https://supasidebar.com/blog/toby-alternatives-chrome-2026 |
| Toby | Free capped at 60 saved tabs; Productivity $6/mo ($4.50 yearly); Team $10/mo | Drag-and-drop collections, new-tab board, "Next" pins, Smart Sort AI, share links. Complaints: 60-tab cap, forced account, new-tab override | https://www.gettoby.com/pricing , https://www.gettoby.com/ , https://supasidebar.com/blog/toby-alternatives-chrome-2026 |
| OneTab | Free; sync paid add-on (per roundup) | One-click collapse, memory saving, "share as web page". Complaints: data loss, duplicates | https://www.rabbitpair.com/en/blog/10-best-tab-manager-chrome-extensions-2025 , https://addons.mozilla.org/en-US/firefox/addon/onetab/reviews/2360176/ |
| Session Buddy | Free, no account, local, no sync | Crash recovery via history snapshots, unified search across open tabs/collections/history, 15+ import/export formats (Markdown, CSV, JSON, HTML). v4 rewrite caused data-loss complaints | https://sessionbuddy.com/ , https://extpose.com/ext/40737/en |
| Tabs Outliner | Free core; one-time payment for shortcuts/clipboard, local backups, Drive backups | Tree of tab origins, notes/separators/to-dos in tree, selective crash recovery, export tree to HTML/Docs | https://www.chromeboard.com/extension/tabs-outliner-eggkanocgddhmamlbiijnphhppkpkmkl |
| Tab Manager Plus | Free, MPL-2.0 | Fuzzy search with operators, block/list/row window views, tab-limit per window, duplicate highlight, state badges, "recent tabs" button; no tab-group support | https://github.com/stefanXO/Tab-Manager-Plus |
| Tabli | Free, MIT, no outbound connections | Fast window/tab switcher, saved windows with revert, popout window, switch-to-existing-tab on duplicate URL | https://www.github.com/antonycourtney/tabli-core , https://www.alternativeto.net/software/tabli/about/ |
| Tab Session Manager | Free, MPL-2.0, Chrome+Firefox | Auto-save on window close and interval, Google-API cloud sync, tab-group support, import from Session Buddy | https://addons.mozilla.org/addon/tab-session-manager/ , https://github.com/sienori/Tab-Session-Manager |
| Tabox | Free core; Pro $5.99/mo for AI/collab | Save window incl. groups/colors, folders of collections, auto-update collection from its window, Drive app-data sync, Ctrl+Shift+1–4 to open collections | https://github.com/gilgold/tabox/blob/main/USER_GUIDE.md |
| Cluster | Free | All windows+tabs overview, suspend, undo removal, audio indicator/mute, Ctrl+M hotkey (criticized on Mac) | https://chromewebstore.google.com/detail/cluster-window-tab-manage/aadahadfdmiibmdhfmpbeeebejmjnkef |
| Raindrop.io | Free unlimited; Pro ≈ $3/mo | Save all tabs to collections, full-text search (Pro), cross-browser | https://help.raindrop.io/browser-extension |
| Tab Wrangler | Free, GPL-3 | Auto-close idle tabs after N min, Tab Corral, lock/auto-lock domains, min-tab threshold | https://github.com/tabwrangler/tabwrangler |
| tabExtend | Free + paid | Notes/to-dos/reminders beside links, workspaces on new tab, sharing | https://www.tabextend.com/ |
| Sidebery (Firefox) | Free, MIT | Tree tabs, panels, containers, auto-snapshots, bookmarks/history panels, custom CSS | https://addons.mozilla.org/firefox/addon/sidebery/ , https://github.com/mbnuqw/sidebery |
| Tree Style Tab (Firefox) | Free | Tree sidebar, auto-grouping of new tabs, public API; Sidebery reported faster at scale | https://addons.mozilla.org/en-US/firefox/addon/tree-style-tab/ |
| Arc | Free; being sunset 22 Dec 2026 | Spaces, auto-archive after ~24h, Split View, Air Traffic Control routing | https://alternativeto.net/news/2026/10/the-browser-company-confirms-arc-browser-sunset-directs-users-to-ai-powered-successor-dia/ , https://dev.to/aggregata/working-with-the-arc-browser-1g40 |
| Vivaldi | Free | Workspaces with rules + Ctrl+Shift+N shortcuts, two-level tab stacks, tiling, hibernate | https://help.vivaldi.com/desktop/tabs/workspaces/ , https://vivaldi.com/press/releases/vivaldi-browser-tabs-two-level/ |
| Edge Workspaces | Free | Workspace = window with own tabs/favorites, locked tabs, auto-saved; sharing is Entra-tenant only (one 2026 blog claims sharing retired — unverified) | https://learn.microsoft.com/en-us/DeployEdge/microsoft-edge-workspaces |
| Chrome built-in | Free | Saved/synced tab groups (Chrome 120+), "Organize tabs" AI grouping, native vertical tabs (Chrome 146, 2026 per third-party sources) | https://9to5google.com/2023/12/21/chrome-120-tab-group-sync/ , https://nerdschalk.com/organize-tabs-using-ai-in-chrome/ , https://www.superchargebrowser.com/library/chrome-146-vertical-tabs-vs-extensions/ (vendor blog, unverified) |

## 3. Gap table

| Feature | Competitors with it | Do we have it | Effort | Value |
|---|---|---|---|---|
| Auto-sleep idle tabs after N minutes | Workona, Tab Wrangler (auto-close), Edge, Vivaldi | Partial — manual Sleep only (engine.ts discard) | S | High |
| Auto-close/auto-save stale tabs with Corral | Tab Wrangler, Arc auto-archive | Partial — archive suggestions for folders only, not tabs | M | High |
| Crash/session recovery, periodic auto-snapshots | Session Buddy, Tab Session Manager, Sidebery, Workona | Partial — manual snapshots, tree persists, but no timed browser-state snapshots | M | High |
| Multiple keyboard commands (open panel, save & close, sleep, next/prev workspace, open collection N) | Tabox, Vivaldi, Tabs Outliner (paid), Cluster | No — one command only (wxt.config.ts) | S | High |
| Export as Markdown/CSV/HTML/plain links; copy links to clipboard | Session Buddy (15+ formats), Tabs Outliner, Vivaldi, OneTab | No — JSON only (core/backup.ts) | S | High |
| Tab annotations / notes per tab | Tabs Outliner, tabExtend, Toby | Partial — notes on folders only (model.ts `notes`) | S | Med |
| Context menu (right-click page → save to folder) | Tab Wrangler, Raindrop | No (`contextMenus` 0 hits) | S | Med |
| Omnibox keyword search | — (rare) | No | S | Low |
| Tags / cross-cutting labels | Toby, tabExtend, Tab Session Manager | No — statuses are folder-level | M | Low-Med |
| Cross-device sync of library | Workona, Toby, Tabox (Drive), Tab Session Manager, Chrome groups | No (README Limitations) | L | Med |
| Share collection as link/page | OneTab, Toby, Workona, tabExtend | No | M (needs hosting) | Low |
| Team/real-time collaboration | Workona, Toby, Edge | No | L | Low |
| Window overview (all windows at once, drag between windows) | Cluster, Tab Manager Plus, Tabli | Partial — separated-window badge + move back | M | Med |
| Tab-limit per window | Tab Manager Plus, Tab Wrangler (min tabs) | No | S | Low |
| Audio indicator + mute | Cluster, Tab Manager Plus, Sidebery | Partial — audible checked for sleep but no mute toggle; verify UI | S | Med |
| "Switch to existing tab" when URL already open | Tabli, our openBookmark | Partial — bookmarks only (features.ts) | S | Med |
| Auto-update collection from its window | Tabox, Workona | Yes (live tree is the window) | — | — |
| Routing new tabs by URL to workspace | Vivaldi rules, Arc Air Traffic Control, Sidebery, Workona | Yes (core/rules.ts) | — | — |
| AI grouping with review | Chrome Organize tabs, Toby Smart Sort, Tabox Pro, VertiTab | Yes (BYO key) | — | — |
| Native tab-group integration | Tabox, Tab Session Manager, Chrome | Yes | — | — |
| Tree of tab origins | Tabs Outliner, TST, Sidebery | Partial — opener placement, not visible parent/child nesting of tabs | M | Med |
| Custom CSS / themes | Sidebery | Yes (themes + accent); no custom CSS | S | Low |
| New-tab page dashboard | Toby, tabExtend, Workona | No | M | Low (users complain about overrides) |
| Containers/profiles | Sidebery (Firefox only) | No; not possible in Chrome | — | — |
| Reminders on saved links | tabExtend | No | M | Low |
| Firefox/Edge support | Most | No (README) | L | Med |
| Open-source license | TMP, Tabli, TSM, Tab Wrangler, Sidebery | No license chosen (README) | S | High |

## 4. Top 10 missing features by value/effort

1. **More keyboard commands.** Chrome allows 4 suggested keys but unlimited unbound commands; add open/close side panel, Save & close current tab, Sleep current, Jump to active in tree, next/previous workspace. Fits the side-panel model where the mouse trip to the panel is the main friction; everything stays local. (S, High)
2. **Auto-sleep idle tabs.** A global "sleep tabs unused for N minutes" switch reusing the existing discard path and honoring Never sleep/Keep open/audible rules already in engine.ts. Workona markets suspension as a headline feature; we already have the primitives. (S, High)
3. **Plain-text/Markdown/HTML export and "Copy links" on folders.** Session Buddy and Tabs Outliner are praised for this; it also makes folders pasteable into Notion/Obsidian/Slack and gives a lightweight "share" without hosting. Add to folder item menu next to Snapshot. (S, High)
4. **Timed browser-state snapshots (crash recovery).** Reuse the snapshot format on an alarm (e.g. every 15 min, ring buffer of N), restorable from Settings → Data. Addresses the number-one praised feature of Session Buddy and the data-loss fear in OneTab reviews. (M, High)
5. **Pick a license.** Not a feature, but every open-source competitor advertises MIT/MPL/GPL and roundups list "open-source" as a praise point; README currently says none selected. (S, High)
6. **Stale-tab auto-save (Tab Wrangler/Arc model).** Extend archive suggestions to tabs: "tabs untouched for N days are saved & closed, listed in Recently removed". We already have Recently removed, Keep open, and closePolicy, so it is mostly a scheduler plus a settings row. (M, High)
7. **Per-tab notes.** `notes` exists on nodes in model.ts but the UI exposes it for folders only; exposing it for tabs/saved links and indexing it in search gives Tabs Outliner-style annotations cheaply. (S, Med)
8. **Context menu "Save page to…"** with recent folders, plus "Save link to…" on hyperlinks. Lets users file things without opening the panel; needs only `contextMenus`. (S, Med)
9. **All-windows overview / switch-to-existing-tab.** A compact "Windows" view listing windows with counts and drag targets, and extend the bookmark-style "focus existing tab instead of opening a duplicate" to saved links. Cluster and Tabli are praised for exactly this. (M, Med)
10. **Visible parent/child tab nesting from opener.** We already record openers; optionally render child tabs indented under the opener (toggle), which is the Tabs Outliner/TST signature feature and matches our "nested" branding. (M, Med)

## 5. Our differentiators (market these)

- **Live tabs and saved links in one nested tree** with Saved home / Away-from-home return — no competitor found combines tree nesting, saved links, and home addresses in the Chrome side panel.
- **Local-first, no account, no telemetry, optional permissions** — the exact complaints driving people away from Toby and Workona (60-tab cap, forced account, cloud storage).
- **Reviewable AI with your own key and no cloud of ours**; competitors gate AI behind Pro (Tabox $5.99, Toby Smart Sort, VertiTab Premium).
- **Keep open / Never sleep, close-policy per workspace, archive suggestions** — safety rails that OneTab/Session Buddy users wish for after data-loss incidents.
- **Undo/redo + snapshots + Recently removed + full backup with review step**.
- **Pinned grid with saved-but-closed pins** (Toby's "Next" is the closest).
- **Privacy-controlled activity tracker with project attribution and Claude-ready export** — unique in this category.
- **Many themes, accent color, reduced motion, EN/UK/PL** — most competitors are English-only with light/dark.

## 6. Deliberately do NOT copy

- **Free-tier caps and mandatory accounts** (Toby 60 tabs, Workona 5 spaces): the loudest complaints in reviews and competitor marketing.
- **New-tab page override** (Toby, tabExtend, Workona): listed as a Toby complaint; conflicts with other new-tab extensions and inflates permissions.
- **Public "share as web page"** (OneTab): privacy complaints about indexed pages; our stance is local-first.
- **Hard-coded global hotkeys that collide with OS shortcuts** (Cluster Ctrl/Cmd+M): keep commands unbound-by-default beyond one or two, let users bind in chrome://extensions/shortcuts.
- **Real-time shared workspaces** (Edge, Workona Team): requires a server, identity, conflict resolution; Edge itself limits it to one tenant and reportedly retired sharing.
- **Auto-closing by default** (Tab Wrangler, Arc auto-archive): ship any stale-tab automation off by default with Recently removed as the safety net.
- **Big-bang storage rewrites** (Session Buddy v4 lost users' data): keep the protocol-version migration discipline and backup prompts before migrations.

## 7. Chrome Web Store listing practices observed

- Taglines are short outcome statements: Workona "Get your tabs under control", Toby "Close your tabs with confidence", Session Buddy "Tame Your Tabs"; official guidance caps the summary at 132 plain-text characters and leads with the main use case (https://developer.chrome.com/docs/webstore/best-listing).
- Five 1280x800 screenshots, full-bleed, each annotated for one workflow (save & close, search, folders, recovery, settings), matching icon/promo branding; localized screenshots per supported locale (we can do EN/UK/PL).
- 440x280 small promo tile with saturated colors, minimal text, readable at half size; no "Editor's Choice"-style claims.
- Top listings put privacy up front ("no account, data stays local", Session Buddy; "no third-party sharing", Cluster) and link a privacy policy and support URL; our PRIVACY.md and permission table map directly.
- Description = one overview paragraph then a short bullet list of features; list the permissions and why (reviewers of tab managers scrutinize `tabs` and host permissions), and state the update cadence since roundups warn about abandoned extensions being sold.

## Status after 0.8.29 (2026-11-05)

| # | Feature | Status | Where |
| --- | --- | --- | --- |
| 1 | More keyboard commands | Done | Six unbound commands in the manifest (`open-panel`, `save-close-tab`, `sleep-window`, `jump-to-active`, `next-workspace`, `previous-workspace`); handled in `entrypoints/background.ts`; link to chrome://extensions/shortcuts in Settings → Behaviour. |
| 2 | Auto-sleep idle tabs | Done | `sleepAfterMinutes` preference, `autoSleep` engine command on a 5-minute alarm; honours viewed, audible and Never sleep tabs. Off by default. |
| 3 | Plain-text/Markdown/HTML export, copy links | Done | `core/export-text.ts`; Copy links / Copy as Markdown / Download HTML in the folder and workspace menu. |
| 4 | Timed snapshots | Done | `autoSnapshot` every 15 minutes, ring of 8 whole-library copies flagged `automatic`, listed and restorable under Snapshots & recovery. |
| 5 | Licence | Done | MIT `LICENSE`; README and About updated. |
| 6 | Stale-tab auto-save | Done | `staleTabDays` preference, `autoSaveClose` hourly sweep with a one-hour throttle; saved link stays in place; panel toast reports the count. Off by default. |
| 7 | Per-tab notes | Done | Notes section in the tab menu, note icon on the row; search already indexed notes. |
| 8 | Context menu | Done | `contextMenus` permission; "Save page to…" (moves the current tab) and "Save link to…" (adds a saved link) with Inbox plus the 8 most recent folders; menus rebuild after tree changes. |
| 9 | Windows overview / switch-to-existing | Done | `components/WindowsOverview.tsx` in the header (replaces the bring-back badge); `switchToExisting` preference, on by default, applied in the engine's `openTab`. |
| 10 | Opener nesting | Done (visual) | `openedFrom` recorded at opener placement; `nestByOpener` preference indents the row with an arrow while opener and child share a parent. Tabs still cannot contain items. |
