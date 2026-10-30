# Nested Tab Manager · 0.8.23

## Changelog

Newest first. Feature details are in the sections below.

### 0.8.23

- **Pinned icons fit their tile:** a tile's icon now fills the space left after a small margin and the label, so it no longer touches the top edge. Large tiles show icons up to 64 px with a sharper favicon, and small tiles shrink the icon instead of cropping it. The tile size comes only from the grid. The dot that marks a saved (closed) pinned tab moved to the top-right corner, away from the label.

### 0.8.22

- **Petrol theme:** a dark theme on a deep petrol-teal background (#025A6C) with a light aqua accent.

### 0.8.21

- **Twelve new themes and a separate accent colour:** six dark themes (Slate, Midnight, Purple, Forest, Coffee, Solarized) and six light ones (Paper, Sky, Mint, Lavender, Rose, Solarized light), grouped into dark and light in **Settings → Appearance**. Pick an **Accent color** from 12 presets or your own colour. It replaces the theme's own accent and stays when you switch themes. **Theme default** brings the theme's accent back. Full backups include the accent.

### 0.8.20

- **Motion throughout the panel:** folders open and close smoothly, moved rows and pinned tiles glide to their new place, and the active-tab marker slides between rows. Panels, menus and the settings page ease in. Details are in [Animations](#animations--0820). The panel follows the system *Reduce motion* setting.

### 0.8.19

- **Clearer folder structure:** tabs inside a folder now line up under the folder's icon, and the guide lines run from the folder's arrow. Open folders get a slightly lighter background. The drag grip and the empty space it took are gone, since the whole row drags. Keyboard dragging still works: screen readers and Tab focus still reach the hidden drag button.

### 0.8.18

- **Selection buttons by kind:** the selection bar now shows **Remove tabs (N)** whenever tabs or pinned tiles are selected and **Delete folders (N)** whenever folders are, each acting only on its own kind. Before, one button appeared and was disabled as soon as the selection mixed tabs and folders, or still held an item that had since been removed. Removed items also drop out of the selection.

### 0.8.17

- **Remove several tabs at once:** with tabs or pinned tiles selected, the selection bar has **Remove selected**. It asks for a second click, then closes the open ones and moves all of them, saved links included, to Recently removed. Kept-open tabs stay. Before, the bar could only save, close, open or move tabs, and delete folders.
- **Select several** in the item menu header starts a selection with that tab, tile or folder; Ctrl+ or Shift+click adds more.
- Protocol 25: reload the extension after updating.

### 0.8.16

- **No more duplicate pinned tabs after an update:** an extension update or reload starts a new session, and open tabs are matched back to their tree entries. Before, only an exact address matched, so a pinned app that had moved on (Gmail, Calendar, Slack, Docs) got a second, new entry next to its old one. Now a tab without an exact match returns to its former entry on the same site; a pinned tab only takes a formerly pinned entry, and among several on one site the one closest in the tab strip wins. A tab now on a different site still gets its own entry.

### 0.8.15

- **Closing never quits Chrome:** when **Save & close**, **Save & close all**, close, duplicate cleanup or AI grouping would close the last tabs of a window, a new tab opens there first and becomes active. Before, closing every tab closed the window, and with the last window Chrome itself.
- **Keep open:** a switch in a tab's item menu. Save & close all, closing selected tabs, duplicate cleanup and AI grouping skip the tab, and its own close buttons give way to a lock icon until you turn the switch off.
- **Never sleep:** a switch in a tab's item menu. Sleep all skips the tab, and Chrome's memory saver may not discard it either.
- Protocol 24: reload the extension after updating.

### 0.8.14

- **Tidier item menu:** the right-click menu of a tab or folder now reads top to bottom: actions for right now (open, pin, sleep, open all, open in a new window), then where the item lives (status, move to, favorite), then collapsible sections, then closing actions (save & close, close, archive, delete) at the bottom. Tabs have **Name & icon**, **Saved home** and **More**; folders have **Appearance**, **Project notes**, **Auto-routing rules** and **More**. Each section remembers whether you left it open. Rename and new subfolder are icons in the folder menu's header.
- **Full-panel settings:** Settings now cover the whole side panel and grow with it. Sections are grouped (General, Tabs & folders, Time tracking, Advanced); a wide panel shows them as a sidebar.
- **Work Buddy has its own settings section:** **Work Buddy on this PC** (local, no internet) and **Cloud sync** (internet, Convex) are separate cards with separate switches. Tracker options link to it instead of containing it.

### 0.8.13

- **Archive suggestions:** folders where no tab was opened for 30 days (Settings → Workspaces → **Archive suggestions**: off, 7, 14, 30, 60 or 90 days) appear in a collapsible list above the tree. For each one you can archive it, set a status, or keep it, which asks again after the same number of days. Folders with open tabs, empty, favorite and archived folders are skipped, and a folder stands in for stale subfolders inside it.
- Protocol 23: reload the extension after updating.

### 0.8.12

- **Open a folder in a new window:** **Open in new window** in a folder's item menu moves its open tabs into a new window, with page state kept, and opens its saved links there. The button shows how many tabs go along. Pinned tabs, pending closures and unreviewed sign-in addresses stay behind.
- **Bring back separated tabs:** when tabs are open outside the main window, a window button with their count appears in the panel header. One click moves them all back into the main window. Pinned tabs stay pinned, and emptied windows close.
- Protocol 22: reload the extension after updating.

### 0.8.11

- **Sleep tabs:** a moon button on a tab row puts that tab to sleep; on a folder row it puts all of the folder's open tabs to sleep. The same actions are in the item menu (**Sleep**, **Sleep all tabs**). Chrome unloads the page to free memory; the tab stays open in its place and reloads when you switch to it. The tab you are viewing and tabs playing sound stay awake. Sleeping tabs show a dimmed icon and title.
- Protocol 21: reload the extension after updating.

### 0.8.10

- **AI grouping covers every recorded tab in the scope:** saved links that are closed in Chrome are analyzed and moved along with open tabs, without being opened. **Include saved links** (on by default) turns this off. Window scope still contains only open tabs. Tabs in archived folders and closures awaiting your decision are left out, and archived folders are not offered as destinations.
- **Duplicates include saved links:** an open tab and a saved link, or two saved links, with the same address count as copies. The kept copy is a protected or annotated one first, then the saved link, then the older copy. Each copy has its own checkbox, and up to 100 are removed per apply. Removed copies go to Recently removed; open ones are closed.
- Applying skips a saved link that was opened, re-homed or moved since the proposal.
- Saved links' titles and addresses are now sent to Gemini when included; see PRIVACY.md.
- Protocol 20: reload the extension after updating.

### 0.8.9

- **AI grouping cleans duplicates:** the review lists open tabs whose exact address is already open in another tab being grouped. **Close duplicate tabs** is on by default. On apply, the extra copies close and their entries go to Recently removed, restorable for 30 days. One copy per address stays. Active, pinned, playing, away-from-home and annotated copies are never closed. The background rechecks the list before closing anything.
- Protocol 19: reload the extension after updating.

### 0.8.8

- **AI grouping no longer fails with "AI referenced an unknown destination folder."** Gemini now receives short labels (`f3`, `t12`) instead of 36-character IDs, which models sometimes garbled, and the reply is mapped back to real IDs.
- A proposal with a bad reference is repaired instead of rejected as a whole. An unknown destination folder becomes the existing folder with the same name, or a new folder. A workspace given as the destination becomes a new folder in it. A missing parent uses the destination's parent or the tabs' workspace. Unknown or duplicate tabs are left out. You still review every group before anything moves.

### 0.8.7

- **Folders on top** (Settings → Workspaces): folders stay above tabs in every folder and workspace, in your order. Automatic placements never put a tab between folders; only a manual drag does. Sort A–Z / By domain keeps folders as a separate block.
- **Separated windows:** open tabs outside the main window (the one with the most open tabs) show a window mark. Click it, or use **Move back to main window** in the item or pinned-tile menu.
- **Faster panel:** command responses no longer include full undo/redo and snapshot copies, only counts and summaries. Previously about 5 MB was sent per action for a 300-item tree.
- **Smaller undo history:** undo copies share unchanged items, so 30 steps are stored at roughly the size of one tree. The data format is unchanged.
- **Maintenance:** the side panel is split into focused files (tree row, pinned tile, item menu, dialogs, request helper, active-tab follow). Behavior is unchanged.
- Protocol 18: reload the extension after updating.
- Tests: the duplicates browser test waits for Chrome changes to settle before scanning. `projects-browser.mjs` still fails at its auto-follow step, as it already did in 0.8.6.

### Earlier versions

- **0.8.6** · Local delivery to Work Buddy on this PC; Convex kept as a scheduled cloud backup.
- **0.8.4** · Delete selected folders while keeping their contents; review fixes across sync, tracker, panel UI and translations.
- **0.8.2** · Work Buddy sync accepts the tracker's real interval IDs (fixes HTTP 400 uploads).
- **0.8.0** · Bottom dock, Recent projects and Working on, safer sign-in homes, compact timeline, diagnostics export.
- **0.7.8** · Full backup and restore.
- **0.7.7** · Duplicate review and cleanup.
- **0.7.6** · Tree keyboard navigation, Ukrainian and Polish, routing preview before applying.
- **0.7.5** · Performance and stability.
- **0.7.4** · Data and trust.
- **0.7.2** · Tree guides and compact row actions.
- **0.7.1** · Folder archive and folder reordering.
- **0.7.0** · Custom pinned grid.
- **0.6.1** · Custom folder statuses.
- **0.5.3** · Compact panel and active-tab follow.
- **0.5.0** · Automatic daily activity tracker.
- **0.3.0** · Search, bookmarks and AI grouping.

## Animations · 0.8.20

Short animations (about 0.15 s) show what changed, built with [Motion](https://motion.dev):

- **Tree:** folders open and close by height and the arrow turns. Rows that are moved, dragged or reordered glide to their new place. The marker of the active tab slides from the previous active tab. Row highlights (hover, selected, drop target, open folder) fade, and a sleeping tab's icon dims gradually. Switching workspace fades the tree in.
- **Pinned grid:** tiles pop in when pinned, shrink out when unpinned and glide to a new cell after a drag. Tiles lift a little on hover, and empty cells light up under a dragged tile.
- **Dragging:** the dragged row or tile lifts slightly under the pointer.
- **Panels:** the selection bar, pending closures, archive suggestions, the folder archive, error messages and the pinned section open and close by height. Handled items leave their list smoothly.
- **Navigation:** the Tabs/Tracker switch, the settings sections and the search filters have a highlight that slides to the chosen item. Tabs and Tracker slide in from their side, the settings page slides in, and each settings section fades in.
- **Search:** results fade in and the keyboard highlight glides between them.
- **Small details:** counters roll to their new value, the theme button's sun and moon rotate, the saved check pops in, and every expandable section in the Tracker opens smoothly.

Large trees (over 300 visible rows) skip row animations so scrolling stays fast. With the system *Reduce motion* setting on, movement is turned off. Motion keeps only quick fades.

## Keep open, never sleep, and no accidental quit · 0.8.15

- **A window is never emptied by the extension.** Chrome closes a window with its last tab, and quits with its last window. Now, before any extension action closes tabs (one tab, **Save & close all**, selected tabs, duplicate cleanup, AI grouping), a window that would be left empty first gets a new active tab. The saved links stay in the tree as before.
- **Keep open** (tab item menu): bulk closes leave the tab open: **Save & close all** on its folder or workspace, closing selected tabs, the Duplicates manager and AI grouping's duplicate removal. On its row a lock replaces the save & close and close buttons, and the menu shows *Kept open* instead of its close actions. Turn the switch off to close it. Chrome's own tab close button cannot be blocked by an extension.
- **Never sleep** (tab item menu): **Sleep all tabs** skips the tab and its moon button disappears. The tab is also marked as not discardable, so Chrome's memory saver leaves it loaded.
- Both switches are saved with the tab and included in backups.

## Item menu and settings layout · 0.8.14

- **Item menu order:** actions you take now come first, then where the item lives (status, **Move to**, **Favorite**), then collapsible sections, then actions that close or remove it in a footer. Rarely used settings no longer push the common ones down.
- **Tab sections:** **Name & icon** (custom name, emoji or uploaded icon), **Saved home** (save, update, go home, forget, edit the address; the header shows *At home*, *Away from home* or *Not saved*), **Pinned tile size** for pinned tiles, and **More** (automatic routing, duplicate).
- **Folder sections:** **Appearance** (icon, color, Chrome groups), **Project notes** (open when the folder has notes), **Auto-routing rules** (the header shows how many), and **More** (snapshot, sort). The header shows the tab count, how many are open and today's tracked time, with icons for a new subfolder and rename. **Color follows status** appears once a status is chosen.
- A section stays open or closed as you last left it, in this browser. A saved home with a sign-in address that needs review opens its section by default.
- **Settings** fill the whole side panel instead of a small centered box, so a wider panel gives them more room. Below 520 px the sections are one row of buttons; wider, a sidebar groups them into General (Appearance, Search), Tabs & folders (Workspaces, Statuses, Duplicates), Time tracking (Tracker, Work Buddy) and Advanced (AI, Data).
- **Settings → Work Buddy** holds both ways to reach Work Buddy as separate cards: **Work Buddy on this PC** goes over the local bridge without internet; **Cloud sync** goes through Convex. Each has its own switch, so either can be used alone. Shared project links sit with Cloud sync, which they need. Tracker → Options keeps only recording settings and a **Work Buddy** button that opens this section.

## Archive suggestions · 0.8.13

- **Settings → Workspaces → Archive suggestions** sets how long a folder may go unused: off, 7, 14, 30 (default), 60 or 90 days.
- A folder counts as used when a tab inside it, in any subfolder, was opened, saved, closed or rearranged. Answering a suggestion also counts, for that folder and everything inside it.
- Unused folders of the current workspace appear in the collapsible **Archive suggestions** list above the tree, longest idle first. Click a name to show the folder in the tree. The archive button archives it; the status menu gives it a status (from your custom statuses); the × keeps it and asks again after the same number of days. Restoring an archived folder also restarts its clock.
- Only the topmost unused folder is listed, so a stale project shows once instead of once per subfolder. Folders with open tabs (including sleeping ones), empty folders, favorites and archived folders are never suggested.
- Nothing happens automatically: a suggestion only changes the folder when you act on it, and archiving is an undo step as before.

## Sleeping tabs · 0.8.11

- Hover a tab or folder row and click the moon button, or choose **Sleep** / **Sleep all tabs** in the item menu. A folder or workspace puts every open tab inside it to sleep, including subfolders.
- Sleeping uses Chrome's tab discarding. The page is unloaded from memory, but the tab keeps its place, title and icon in Chrome and in the tree. Switching to it reloads the page; Chrome usually restores the scroll position, but unsent form input can be lost.
- The tab you are viewing in each window and tabs playing sound are skipped. Sleeping is not an undo step and does not change the tree.
- Sleeping tabs show a dimmed icon, a grey live dot and a dimmed title.

## Folders on top and separated windows · 0.8.7

- **Settings → Workspaces → Folders on top** (off by default, applies to every workspace). Folders form the top block of each folder and workspace, in the order you set. New tabs, tabs opened from links, and tabs moved by rules, AI grouping or Chrome groups land below the folders. A tab stays between folders only when you drag it there; it rejoins the tab block once no folder follows it or it leaves that container. **Sort A–Z / By domain** sorts folders and tabs as separate blocks. Turning the setting on moves loose tabs that sit between folders below them; turning it off leaves the order unchanged.
- The **main window** is the normal window with the most open tabs (the older one on a tie). Open tabs in any other window show a window mark on their row; click it, or choose **Move back to main window** in the item or pinned-tile menu. Chrome moves the existing tab, so page state is kept, and folders with Chrome groups regroup it in the main window.
- Since 0.8.12, a window button in the panel header shows how many tabs are open outside the main window and brings them all back at once. **Open in new window** in a folder's item menu does the opposite for one folder: its open tabs move into a new window and its saved links open there. Pinned tabs, pending closures and sign-in addresses that still need a review stay behind.
- Panels now receive a slim state: undo/redo as counts and saved snapshots as summaries; full copies stay in the background. Undo copies share unchanged items, so their stored size no longer grows with every structural edit.

## Daily workflow improvements · 0.8.0

- Main controls now live in a persistent bottom menu; the workspace picker and pinned grid stay above the tree. **More actions** opens Import, Export, recovery, refresh, and duplicate review. **Recent projects** reveals existing project folders and includes **Working on** with today's project totals.
- **New tab** sits below the tree in the former root-drop area. That area shows a root-move target only while dragging. **AI group** occupies the right side of the bottom navigation; **Tracker** displays today's total as hours:minutes. The manual Locate active and Link buttons are removed. Saved links remain available from the empty-space context menu. Selection controls appear only after Space or Ctrl/Shift-click selects rows, and disappear when cleared or after Escape. Ctrl+Space/Ctrl-click selects pinned tiles while plain Space retains keyboard dragging.
- **Folder** defaults to the current workspace root. The creation dialog includes **Create in** with full folder paths. Right-click a folder to create inside it, or empty tree space for **New folder at root**. Duplicate names display a warning while intentional duplicates remain allowed.
- Focusing/reopening tabs, going home, and expanding/collapsing folders preserve structural undo/redo. Existing history is retained. New navigation no longer uses its 30 slots.
- Saved sign-in/OAuth homes require review before reopening. **Edit saved home** offers an editable address, **Use current page as home**, and an explicit choice to retain a sign-in address. Original homes are never silently rewritten.
- Time follows the tab's folder automatically. An optional **Working on** project attributes shared tools without moving their tabs; it remains selected until changed back to **Automatic**. Folder details show today's inclusive project time. New records retain stable folder/project IDs alongside original capture labels; old records use their saved labels. Paused tracking stays paused.
- **Settings → AI → Recap language** independently chooses Ukrainian (default), English, or Polish. Recaps store their input cutoff and fingerprint; new activity or relevant input/language changes show a regeneration notice. Older recaps remain readable with unknown coverage. Switching statistics describe observed navigation, not proven attention or completed work.
- Tracker's **Compact** timeline groups only adjacent brief visits in the same domain/context. Expanding a group shows every raw interval; totals and raw history are preserved.
- Full backups exclude the API key by default. **Share diagnostics** downloads allowlisted counts only, without credentials, raw addresses, names, notes, history content, or recap text. Optional recap language, coverage and project fields round-trip in format-2 backups; older backups remain importable.

A slim, local Chrome MV3 side panel for daily project work. WXT + React + TypeScript, official shadcn/ui New York components, Tailwind CSS 4.3.3, Dexie, dnd-kit, Zod, Vitest and Playwright. Twenty persistent themes (twelve dark, eight light) and a separate accent colour. Core tab management is local. No analytics, custom server, remote fonts or favicon service. Optional AI uses your Gemini API key.

## Update the connected extension

The installed unpacked folder is the sibling `outputs/nested-tab-manager-chrome`. `npm run build` and `npm run zip` update it directly, copying the manifest last. Open `chrome://extensions` and click **Reload** on Nested Tab Manager. Keep Developer mode enabled. Keep the same folder to preserve the extension identity and local data.

The bottom menu shows v0.8.23 (protocol 25). A compiled version/protocol handshake detects an old background worker and requests one automatic reload. Reopen the panel afterward. A repeated mismatch shows an error instead of silently ignoring buttons.

The header's light/dark button remembers the most recently selected theme in each mode. For example, Blue → light → dark returns to Blue, and Beige → dark → light returns to Beige. Both choices survive panel reloads, synchronize with search documents and are included in full backups. Older full backups remain importable; missing mode choices fall back to the imported active theme and standard White/Dark.

## Full backup and restore · 0.7.8

Open **Settings → Data → Export everything** (the footer Export button opens this section). The single `nested-tabs-full-YYYY-MM-DD.json` contains all extension workspaces, tabs and saved homes, folders, names, notes, icons, pin layouts, statuses, routing rules, archives, saved snapshots, undo/redo history and trash, plus all retained tracker intervals/time rules/AI recaps, tracker privacy settings, theme, language, selected workspace/day, archive expansion, AI model/list and Gemini API key. **Include Gemini API key** is unchecked by default; enable it only for a private backup that needs credentials. The file is plain JSON, not encrypted: keep it private. Size limit: 256 MiB; exceeding limits fails visibly instead of truncating records. Large transfers use bounded messages rather than one oversized Chrome message.

**Restore full backup** validates the complete file and shows counts before a separate acknowledgment and confirmation. It replaces extension data/settings rather than merging a second library. A local recovery journal checkpoints library, tracker, credentials and preferences; failed writes roll back, and an interrupted restore is recovered before normal startup work. Reload the panel after success to apply restored preferences. Restore keeps existing Chrome tabs open, retaining their local identities or adding unmatched current tabs to Inbox. Previously open source tabs become saved links; their original window/order/pin metadata is retained in the file, without trusting foreign native IDs or automatically reopening browser windows. Existing home addresses are preserved. If a key was deliberately excluded, the destination's existing key is retained for imported AI settings.

This covers extension-owned portable data, not cookies, passwords, page/form state, navigation history, Chrome's native bookmark library or its separately saved native-group catalog. Chrome permissions cannot be transferred; grant bookmark/Gemini access again through settings on a new browser. Transient focus requests, native bindings, in-progress AI proposals, upgrade flags and internal recovery database copies are not portable user records. Temporary transfer chunks are deleted after completion/cancellation and abandoned jobs expire after an hour (removed on the next backup operation or startup). The rollback journal remains only if recovery is required.

The smaller **Export JSON / Export current workspace** controls retain the existing library-only merge format, without credentials, preferences or tracker history. The footer Import accepts both formats and sends full backups through preview/confirmation. `npm run test:full-backup` exercises production download, validation, restore, preferences, credentials, tracker and current-tab preservation in a disposable Chromium profile.

## Duplicate review and cleanup · 0.7.7

Open **Settings → Duplicates**. The default scope is the current workspace; **All workspaces** is available explicitly. Scan refreshes Chrome metadata, groups identical HTTP(S) addresses and leaves cleanup to a separate selection/review/confirmation step. Open tabs and saved copies are independent lists. Query parameters, fragments, protocol and case are preserved; pending closures and non-web addresses are excluded. Archived copies show their archive status and parent path.

Choose the copy to keep with its radio button and select extras with checkboxes. At least one copy of each address must remain in the chosen list/scope when applying. **Select safe extras** is available only for open tabs: it leaves copies with homes, custom names, notes, icons, favorites or archived context untouched. Active, pinned, audible, essential and away-from-home live tabs are protected; saved pinned/essential copies are also protected. Other saved copies require manual selection. Up to 100 copies can be processed per action. Results are paginated by 10 groups and 20 members; confirmation lists every selected copy across pages.

**Save and close** checkpoints all selected homes before the first native close, preserves their logical entries and metadata, then checks native addresses/protection flags and a kept survivor before each close. **Remove saved copies** moves only selected closed records, with all metadata, to **Recently removed** (30 days, up to 100 entries). Restore retains an existing original home, including its address, title and timestamp. Organization can also be undone from recovery; Undo does not reopen Chrome tabs.

Address, membership, protection or user-metadata changes require a fresh scan. Volatile page-generated titles do not invalidate an otherwise identical open-tab review; user-defined names do. The background repeats validation, rejects out-of-scope/protected IDs, skips concurrent native changes and reports closed/removed/skipped/unfinished counts. Native failures are not automatically retried. Concurrent browser changes cannot be made atomic; saved links preserve addresses, not forms, page sessions or navigation history, as explained before confirmation.

Duplicate review is local, translated in UA/EN/PL, uses no AI and adds no permissions. Run **npm run test:duplicates** for the production-browser fixture; it is also included in **npm run check**.

## Keyboard, languages and review before applying · 0.7.6

- **Tree keyboard navigation:** focus a row, then use ↑ / ↓, Home / End, → to expand or enter a folder and ← to collapse or return to its parent. Enter opens a tab or toggles a folder. Space toggles selection. Shift+F10 or the context-menu key opens actions; Escape returns focus to the row. Each tree has a roving row tab stop, with actions on its current row available through Tab. Navigation mounts and scrolls offscreen virtual rows. Pinned tiles keep their existing keyboard actions and drag handles keep keyboard dragging. Successful changes are announced through a polite live region.
- **Language:** Settings → Appearance → Language offers English (default), Українська and Polski. The choice applies instantly, persists locally and synchronizes with other panel/search documents. Interface text, accessible labels and common validation/provider errors use explicit dictionaries. User titles, URLs, notes, editable status names and AI-generated content remain unchanged. Unknown Chrome/system errors and detailed schema diagnostics retain their original text for diagnosis. Language preferences are separate from workspace exports.
- **Routing review:** Add rule, enabling an existing rule and Apply rules now first show a local preview. It lists move counts, protected homes/manual overrides, conflicts, winning rules and competing patterns. Lower priority numbers win, followed by longer patterns and rule ID. Only Confirm routing applies the action. The preview displays the first 100 matches; counts cover all matches. Relevant tab/rule/destination changes invalidate confirmation and are checked again by the background process. Disabling/deleting a rule does not move existing tabs.
- **AI scope before transmission:** the grouping dialog defaults to the current workspace. Choose a workspace, a Chrome window, or all workspaces/windows, then review titles/URLs and exclude tabs before Analyze. Only selected open HTTP(S) tabs and folder metadata from the declared workspace scope reach Gemini. Window scope includes folder destinations from workspaces represented by its selected tabs. Saved/closed tabs and excluded live tabs are omitted; page bodies are never read. Proposal validation rejects unsent tab IDs and destinations outside the supplied folder scope. Review of proposed moves remains a separate step.
- **Verification:** `node tests/phase-three-browser.mjs` exercises virtualized keyboard focus, selection, menu restoration, routing confirmation, the actual mocked provider payload, language persistence/synchronization and 240–380 px layouts. It is also included in `npm run check`.

## Performance and stability · 0.7.5

- **Cached reads:** a clean read returns an isolated copy of the current snapshot without scanning Chrome, creating undo history or writing IndexedDB. Native listeners mark the engine dirty synchronously; the next read refreshes it. Mutations still check browser truth, and explicit/periodic reconciliation remains available for missed events. Events arriving during a scan remain dirty for the next pass.
- **Durable writes:** unchanged reconciliation and unchanged same-session worker restarts do not overwrite the current/previous recovery records. Revisions let panels ignore duplicate refreshes. Save-and-close still checkpoints homes before touching Chrome tabs; storage failures retain the original error and keep the queue recoverable.
- **Light tracker reads:** foreground tracking requests just workspace/folder labels, rather than cloning the complete library and undo history every checkpoint.
- **Indexed, iterative trees:** parent/ID/binding indexes provide counts, paths and archive state. Traversal, archive sections and rendering no longer recurse through folder depth. Lists over 300 entries render a viewport window with overscan; revealing a distant tab/folder scrolls and mounts its row. Small lists keep the ordinary rendering and native drag behavior.
- **Search and bookmarks:** search items are memoized per snapshot, normalized text is cached between queries, and bookmark consumers share one index/native subscription set per extension document. Revocation clears bookmark results immediately and invalidates pending loads. Path metadata is shortened in the middle beyond 1,024 characters for extreme nesting; the actual hierarchy and exported names are preserved.
- **Navigation transitions:** URL events are retained while Chrome temporarily returns empty/blank query metadata. A transient empty value does not erase the last known address. Explicit navigation to about:blank is still accepted.
- **Verification:** `npm run test:large-tree` exercises the production UI with 10,000 saved links and a separate 2,500-level hierarchy, checks bounded DOM, reveal scrolling, search and stable recovery snapshots. Unit fixtures exercise 1k/10k/50k wide and deep structures; those are algorithm checks, not a claim of a live 50k-node UI benchmark. Every browser script has a three-minute process timeout in the aggregate runner.

## Data and trust · 0.7.4

- New installations start with tracking paused. Enable it in Tracker or Settings → Tracker. Existing enabled/paused, full-address and keep-until-deleted choices are preserved; a privacy notice invites existing users to review them.
- Choose domain only, address without query/fragment, or full address; URL credentials are always removed. Domain-only mode also replaces the page title with the domain. Workspace/folder labels remain. Domain exclusions include subdomains. These changes affect future recording; existing history remains until cleared or expired.
- Keep 7/30/90 local calendar days (including today), or keep until deleted. Shortening retention immediately deletes older intervals and recaps; daily cleanup continues while paused. Clear one day or all history with confirmation.
- Day recap first creates a local, five-minute preview. Review its exact JSON, then choose **Send recap to Gemini**. The same frozen payload is sent, once only. It applies current address privacy and exclusions even to older history, omits unrelated project names, and includes only relevant rules (URL rules only in full-address mode). Previews survive worker restart, are invalidated by deletion/settings changes and are cleaned up after expiry on a checkpoint.
- Deletion or privacy/rule changes discard pending AI results. A request already sent to Google cannot be recalled. Only one recap per day runs at a time.
- Runtime schemas validate every engine command before browser/storage work. Save/close batches validate all homes before committing them. Imports commit only after the combined library is validated. Exports must pass the importer before download; Settings → Data also offers **Export current workspace**. The size limit is 20 MiB of UTF-8 bytes.
- Run **npm run check** for typecheck, unit tests, a production build and every browser scenario (including stalled upgrade). This uses **build:check**, which does not copy files into your installed extension. The GitHub workflow runs the same checks and does not upload screenshots or other diagnostic artifacts.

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

Active-tab following is automatic when the panel opens, Chrome activates another tab, or a normal Chrome window gains focus. The panel selects the corresponding workspace, expands ancestors, highlights the active row/tile and scrolls it into view. It follows the actual native window/tab ID, rather than whichever workspace was last browsed. Following is automatic; the manual Locate active button was removed in 0.8.0. Browsing folders is allowed until the next native activation/focus event; ordinary reconciliation does not keep resetting the scroll position. Switching native tabs while viewing Tracker updates the tab destination without closing Tracker.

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

Open **Tracker** next to Tabs. Once enabled, it follows browser activity even when the side panel is closed; there is no need to start a task or keep Tracker open. As of 0.7.4 new installations require opt-in; existing recording choices are preserved. The separate Work Buddy app and its extension are unchanged and no integration is added.

- **Active foreground time:** only the active HTTP(S) tab in the focused normal Chrome window counts. Address detail and domain exclusions follow Tracker privacy settings. Background tabs, incognito, Chrome/extension pages and time in other applications do not count.
- **Pause and idle:** pause/resume in Tracker, its Options, or General settings → Tracker. Idle detection is configurable at 30 seconds, 1, 2 or 5 minutes. Time counts until Chrome reports idle/locked, then stops; this is observed browser activity, not proof of attention or total work time.
- **Local calendar days:** intervals split at local midnight. Browse any date or the saved-day selector. This uses calendar days rather than Work Buddy's manual workday sessions. Historical records preserve the capture timezone and project/folder labels.
- **Reports:** Links aggregates exact full URLs and visit counts. Timeline shows chronological visit intervals. Group by domain, project/folder, custom rules, or all links. Long URLs have Show full URL. Rules support domains (including subdomains) and case-insensitive URL fragments; the first enabled rule wins. Reorder, disable or delete rules without moving any tabs, and regroup old days immediately.
- **Persistence:** activity uses a separate local Dexie database, retained according to your settings. Events checkpoint tab switches, navigation, focus/idle changes, and a one-minute Chrome alarm. A durable cursor supports worker restarts and avoids double counting. Gaps longer than 90 seconds and separate browser sessions are not fabricated as browsing time. Abrupt shutdown may lose up to the last checkpoint; sleep/lock/focus on the user's physical machine still deserves manual verification.
- **AI day recap:** Summarize day with AI creates a local preview before any network request. Sending it uses the configured Gemini key/model and the reviewed, privacy-filtered addresses, titles, durations, project labels and relevant rules. At most 2,000 URL/project combinations and 500 related project labels are included. It reads no page content. Validated recaps are saved with that day unless deletion/settings changes invalidate the request. Tracking works without an API key.
- **Data controls:** Options exports the selected day's complete intervals, time rules and summary as separate JSON. API keys are excluded. Clear this day asks for confirmation and preserves other days. Workspace backups intentionally stay separate from activity history. Standalone day-activity JSON import, Work Buddy communication, screenshots and page-content collection are not implemented. Full backup/restore includes retained tracker history and recaps.

Verification: `npm run test:activity` runs the production worker/UI in an isolated Chromium profile, including real tab/navigation events and deterministic idle/Gemini fixtures. Unit tests cover midnight splitting, full URLs, custom grouping, pause, focus, incognito/internal-page exclusion, durable worker restart, separate browser sessions and sleep gaps. Live Gemini billing/model availability and physical Windows sleep/idle events are not exercised by these automated tests.

## Durable pinned tabs

Pinning a web tab in Chrome or Nested Tabs saves its home address automatically. Closing it in Chrome or using Save & close keeps its tile in the extension’s pinned strip. Closed pinned tiles have a small muted dot; clicking reopens the saved home as a native pinned Chrome tab. Pin/Unpin also works on closed saved links without opening them. External Chrome unpinning updates the saved pin preference. Removing a closed pinned tile explicitly removes its saved place.

## Quick save and close

The archive icon next to a live tab saves its home (if not saved yet) and closes its Chrome tab while keeping it in Nested Tabs. For pinned tiles, right-click and choose **Save & close**. Click the saved entry to reopen it.

A folder’s archive icon saves and closes all open tabs, including nested folders, while preserving the tree and existing home addresses. When all its tabs are closed, the icon becomes Play to open the whole group. A partially open group can also use **Open all** in its menu to restore missing tabs without duplicating live ones. **Save & close all** is available in folder/workspace menus. The × action remains separate.

## General settings and themes

Open the header gear **General settings** for five compact sections:

- **Appearance:** themes in two groups. Dark: Dark, AMOLED (pure black), Black (charcoal), Blue, Red, Slate, Midnight, Purple, Forest, Coffee, Solarized and Petrol. Light: White, Beige, Paper, Sky, Mint, Lavender, Rose and Solarized light. Below them, **Accent color** sets the colour of buttons, highlights, the active-tab marker and focus rings. Choose **Theme default**, one of 12 presets, or any colour with the colour picker. The accent keeps its hue on every theme: it is lightened on dark themes and deepened on light ones, so text stays readable. Changes apply immediately, persist locally, sync to open search pages and are included in full backups.
- **AI:** the Gemini key, model selector, available-model loading and key removal. AI grouping choices remain next to the grouping preview.
- **Search:** optional Chrome bookmark access and quick-search shortcut guidance.
- **Workspaces:** select a workspace and choose its Ask / Save / Remove closure policy. Folder-specific styling, rules and native mapping remain in folder menus.
- **Data:** JSON import/export, snapshots/recovery and refresh of open tabs. Theme preferences and API keys are not included in workspace JSON.

Long names in AI previews truncate with a full-title tooltip; explanations wrap. Settings and grouping previews are checked at 240, 300 and 380 px widths.

Run `node tests/settings-browser.mjs` to verify themes, reload persistence, live palette synchronization, narrow settings layouts and closure-policy changes in an isolated Chromium profile.

## New in 0.3.0: search, bookmarks and AI grouping

**The whole tab row is draggable:** press and move the title, favicon or empty row space by at least 6px. Pinned tiles can also be dragged into folders. A hidden drag button remains available for keyboard dragging. Home, close, menu buttons, selection checkboxes and Ctrl/Shift selection stay independent; a drag does not activate/open the tab. Native image dragging is disabled on favicons.

The compact search dialog uses ranked multi-word matching across names, current/home URLs, paths, statuses and notes, with accent-insensitive matching and one-edit typo tolerance for words of at least four characters. Title prefixes rank above title words, URL and path matches. Global search is available from the header magnifier, the search-everywhere link and Alt+Shift+K. It supports All, Tabs, Saved, Bookmarks and Projects filters, highlighted matches, live updates and keyboard navigation.

**Include bookmarks** asks Chrome for the optional `bookmarks` permission. Search then reads the native bookmark tree, including folder paths, and refreshes on bookmark changes. Global search includes matching bookmarks when access is enabled. Clicking a bookmark focuses an already-open exact URL or opens it in the last-focused normal window. This release reads/opens bookmarks; it does not create, move, rename or delete them. Bookmark Helper remains a separate, unchanged extension and no private settings or API keys are shared.

### Configure optional AI

Open **AI group → AI settings**. Enter your own Gemini API key, save it and allow access to `generativelanguage.googleapis.com` when Chrome asks. Load models to see the models available for your key. The default is **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`). Choose a model from the compact selector; Load models adds the models returned for your key and remembers the list. Save AI settings persists your choice. Existing saved selections are preserved. No key is bundled or copied from Bookmark Helper. AI settings are local and excluded from project JSON exports, snapshots and source archives.

**AI grouping** analyzes the titles/URLs of selected open HTTP(S) tabs and saved links, plus folder metadata, from the chosen workspace/window scope (see 0.7.6 above). **Include saved links** is on by default; window scope contains only open tabs. Tabs in archived folders and closures awaiting a decision are left out, and archived folders are never destinations. Saved links move without opening. It does not read page bodies, cookies or navigation history. Chrome/internal/file pages are left unchanged. No tab moves during analysis. Review the proposed existing/new folders, expand their tab lists and uncheck individual tabs or entire groups. **Create routing rules** is off by default; enable it before analysis to request rule suggestions and keep it enabled when applying to create them. Turn it off to apply grouping alone.

**Create Chrome tab groups** is on by default. Each physical window gets its own native group; windows are never merged. Pinned tabs keep their pin and only change logical folder. Existing home URLs and custom names survive grouping. Proposed domain/URL rules are normalized and rejected if they would capture currently open tabs outside the proposed group. Rules are checked again after individual exclusions and stale-tab filtering.

Applying rechecks every tab ID, URL and parent folder. Closed, navigated or manually moved tabs, and saved links that were opened, re-homed or moved, are skipped; invalid/deleted destinations reject the logical batch before mutation. Proposals expire after 20 minutes and survive worker restarts in session storage. The result reports moved/skipped tabs, new folders and rules. Undo restores the tree/rules through Snapshots & recovery; Chrome membership is reconciled. It does not close/reopen tabs.

**Duplicates** among the groups you apply, open tabs and saved links alike, are listed in the review under **Remove duplicates** (on by default), each with its own checkbox. Only exact address matches count; a saved link counts by its saved address. One copy always stays: a protected or annotated one first, then the saved link, then the older copy. Removed copies move to Recently removed, and open ones are closed. Copies that are active, pinned, playing, away from their saved home or carry notes, icons or a favorite mark are kept, as are open tabs with a saved home or custom name; the separate Duplicates manager handles those.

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

The current workspace and theme are remembered. Live active tabs have a subtle accent. Active-tab following is automatic; the manual **Locate active** button was removed in 0.8.0.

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

Library-only JSON export includes the current tree, homes, custom names, icons, statuses, notes and rules, excluding runtime tab/window IDs. It exports the current organization, not local undo history, trash or separate snapshots. Import validates IDs, graph structure and types, merges with new IDs, opens/closes nothing and disables imported rules. Legacy saved links become protected homes. Limits: 20 MB, 50,000 tree nodes, 5,000 rules. Reimporting deliberately creates a second copy.

Dexie schema v2 migrates existing saved links in place and retains an untouched `migration-v1-backup`. Current and previous state snapshots are saved transactionally in IndexedDB. Chrome bindings are trusted only within the matching browser session. Browser restart recovery matches exact URLs one-to-one, preferring formerly live entries, with a two-minute delayed restoration interval.

## Drag tabs between windows

Drag a live tab row (title, favicon or handle) or pinned tile outside the **whole Chrome window**, then release to detach it into a focused window near the pointer. Leaving only the side panel does not detach. The new window is created on release and uses the existing Chrome tab, retaining page/form state, saved homes, notes and project membership. Chrome closes a source window after its last native tab leaves. Failed creation leaves the original tab in place; errors appear in the panel.

Drop onto another open Nested Tabs panel to move the tab into that panel's window; dropping on a row also applies the usual tree placement. Tree insertion lines, folder/root drops, multi-selection moves, pin-grid placement and keyboard dragging remain available. Saved links retain their existing tree-only drag behavior. Chrome's native tab strip and arbitrary web pages are not extension drop targets.

Run `node tests/tab-detach-browser.mjs` after building. It exercises real native mouse dragging inside the panel and injects outside-release/cross-panel events against the real Chrome APIs, including page-state preservation, failure, cancellation and last-tab behavior. OS delivery outside the window, the actual docked side panel, Escape during an OS drag and mixed-DPI/multi-monitor drop positions still require manual verification.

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

- Dedicated archive and template management, essentials strip, a full window chooser (moving a folder's tabs into an existing window), scheduled snapshots, scheduled reminders and advanced rule priorities/regex are not implemented.
- No cloud/device sync, collaboration, full browser history restoration or Firefox support. Large-tree row rendering is windowed; mutations, imports and undo still use full logical snapshots, so very large histories remain a memory/serialization tradeoff.
- Chrome does not expose its separate saved-but-closed native group catalog. Open a native saved group once to import it; save its tabs/homes inside the extension to retain an independent local copy. There is no hidden-catalog synchronization.
- Native-tab-strip ordering is not projected from tree drag order. Group membership is; external Chrome index changes update live entries.
- Identical URLs cannot identify separate form/login/history state after a full browser restart. Restore races beyond the recovery interval may create extra entries.
- Chrome API operations and IndexedDB cannot commit in one transaction. Save-and-close persists homes before closing, but unexpected process termination during other operations remains a recovery edge case. Export important work regularly.
- Internal URL reopening uses a limited allowlist: blank/new tab, settings, extensions, history, downloads and bookmarks, plus HTTP(S)/file URLs. Chrome may impose further restrictions. Incognito, popup and DevTools windows are outside the managed tree.

## Source map

| File                             | Purpose                                                     |
| -------------------------------- | ----------------------------------------------------------- |
| `core/engine.ts`                 | Serialized commands, Chrome reconciliation, project actions |
| `core/model.ts`                  | Tree, saved-home model, migration defaults, closure policy  |
| `core/rules.ts`                  | Safe domain/URL matching and deterministic routing          |
| `core/backup.ts`                 | Validated portable tree import/export                       |
| `db/database.ts`                 | Transactional persistence and v1 migration backup           |
| `components/TabPanel.tsx`        | Panel shell: tree, multi-select, drag/drop, dock, dialogs   |
| `components/TreeRow.tsx`         | One tree row, its drag/drop targets and the root drop area  |
| `components/PinnedTab.tsx`       | One pinned-grid tile and its menu anchor                    |
| `components/ItemDetails.tsx`     | Item menu layout: actions, placement, sections, footer      |
| `components/PanelDialogs.tsx`    | Create/rename and delete-container dialogs                  |
| `components/CompactControls.tsx` | Compact icon button/select and container path labels        |
| `components/ArchiveHints.tsx`    | Archive suggestions above the tree (`core/folder-archive`)  |
| `components/ItemExtras.tsx`      | Menu section fields (icon, name, home, notes, rules), Library |
| `lib/panel-request.ts`           | Version handshake and command requests from panels          |
| `lib/use-follow-active.ts`       | Follow Chrome's active tab and focused window               |
| `entrypoints/palette/`           | Global search UI                                            |
| `core/page-palette.ts`           | On-demand page overlay with isolated iframe                 |
| `components/ui/`                 | Official locally owned shadcn components                    |
| `tests/`                         | Unit, persistence, actual Chrome and upgrade checks         |

[Chrome tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [Groups API](https://developer.chrome.com/docs/extensions/reference/api/tabGroups) · [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) · [Commands API](https://developer.chrome.com/docs/extensions/reference/api/commands) · [WXT](https://wxt.dev/guide/essentials/entrypoints)

## AI/search verification boundary

`npm run test:ai` loads the production JavaScript in an isolated Chromium profile. Its fixture manifest pregrants the production optional bookmark/Gemini permissions to avoid native permission bubbles in headless CI. Gemini is replaced at the worker fetch boundary with structured test responses: there is no paid request, real API key or claim about live model quality. It exercises settings/model loading, proposal review, existing/new groups, cross-window projection, stale-tab skips, home/pin preservation, opt-in rules, rule execution, undo, whole-row/favicon/pinned-tile dragging, bookmark/local/semantic search, missing-key feedback and secret-free library exports. Native permission-prompt acceptance, live Gemini service behavior with your own key and OS-level shortcut delivery need a manual check.

Status order: open **Settings → Statuses** and use **↑ / ↓** beside a status. Folder selectors use this saved order; **No status** remains first. The order survives restarting the extension and is included in JSON exports.

## Tree guides and compact row actions · 0.7.2

Subtle connector lines show folder nesting in the main tree, local folder archives and the global archive paths. Lines follow visible siblings and stop at the final branch, updating when folders or archives collapse. Row ellipsis buttons are removed. Right-click a folder/tab, or focus its title and press Shift+F10 / the context-menu key, for all item actions. Saved tabs keep their Home action at the far right, after close/remove; the amber away-from-home indicator and return-to-saved-URL behavior are preserved. Tabs without a saved home reserve no Home/menu button space.

Tracker groups start collapsed on opening Tracker or changing the date/grouping mode. Click a group heading to expand it; background tracking refreshes preserve that choice.

## Work Buddy daily timeline

Settings → **Work Buddy** (also reachable from Tracker → Options) can send recorded foreground browser activity to the same private Convex backend used by Work Buddy. Import your local `.env.workbuddy-sync`, then click **Connect and allow server access**. Use the same paired PC ID in the desktop app. Recording and cloud sharing are separate switches; enable the browser's Automatic tracking if it is paused.

Only cleaned addresses, recorded titles, timestamps and project/workspace/folder labels are shared. For project linking, the folder names and paths of all workspaces are also sent to the connected Work Buddy deployment as a folder catalog; it is re-sent only when it changes. URL credentials, query strings and fragments are removed before upload. Current domain/privacy exclusions are applied again to retained history. Source identity survives worker/browser restarts; failed uploads retry on the next minute alarm. Deleted days become empty replacements on the next successful sync. Unlimited local retention is capped at 90 cloud days.

Connection keys remain in this extension profile, outside builds and backups. The imported read key is discarded. Disable sharing with the connection switch; this leaves the last cloud copy. To delete a day, delete it in the tracker while connected and sync successfully. Reload the unpacked extension in `chrome://extensions` after rebuilding.

## 0.8.6 · Local delivery to Work Buddy, Convex as backup

Per-minute cloud sync plus Work Buddy's per-minute cloud reads were using up the free Convex data egress. Tracker → Options → **Work Buddy connection** now has **Work Buddy on this PC**: paste the extension access key from Work Buddy → Settings → Browser extension, click **Connect to Work Buddy on this PC** and allow access to `http://127.0.0.1:49837`. The extension reads the paired PC ID from Work Buddy, and from then on changed days are posted straight to Work Buddy's loopback bridge on the one-minute alarm. Nothing leaves the PC on that path and no cloud quota is used. Delivery pauses with an explanatory status while Work Buddy is closed and catches up when it starts.

The Convex connection stays as a backup: **Cloud backup every** 15 minutes, 1, 3 or 24 hours (default 1 hour), with **Sync now** forcing an immediate upload. A failed backup retries after five minutes. Shared project links still go through Convex and refresh with the backup or **Refresh projects**. Work Buddy's own cloud reads are off by default in its new version, so both apps must be updated together.

## 0.8.2 · Work Buddy sync compatibility

The shared activity endpoint now accepts the browser tracker's real colon/day interval IDs. This resolves HTTP 400 uploads without changing stored IDs or deleting browser history. Reload the unpacked extension in `chrome://extensions`; its updated error message identifies the affected day and safe server validation reason if a later upload is rejected. Update Work Buddy too for browser readback and corrections with those IDs. The shared development backend fix is already deployed.
