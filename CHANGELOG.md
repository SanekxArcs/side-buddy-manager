# Changelog

Release history, newest first. See the [README](README.md) for setup and current features.

### Unreleased

- **Today history export for Claude:** a separate JSON export includes only today's recorded activity and saved recap, plus tracker settings and rules. Uses the local date regardless of the selected day and includes the current interval. Full history export remains available.

### 0.8.24

- **Full history export for Claude:** download a JSON file from the tracker's Day recap section with all retained activity, including the current interval, recorded URLs and titles, project/folder context, time rules, tracker settings, and saved AI recaps. The export is independent of the selected day and needs no AI credentials. Nothing is sent automatically; review the private file before uploading it. Deleted or expired history cannot be recovered.

### 0.8.23

- **Pinned icons fit their tile:** a tile's icon now fills the space left after a small margin and the label, so it no longer touches the top edge. Large tiles show icons up to 64 px with a sharper favicon, and small tiles shrink the icon instead of cropping it. The tile size comes only from the grid. The dot that marks a saved (closed) pinned tab moved to the top-right corner, away from the label.

### 0.8.22

- **Petrol theme:** a dark theme on a deep petrol-teal background (#025A6C) with a light aqua accent.

### 0.8.21

- **Twelve new themes and a separate accent colour:** six dark themes (Slate, Midnight, Purple, Forest, Coffee, Solarized) and six light ones (Paper, Sky, Mint, Lavender, Rose, Solarized light), grouped into dark and light in **Settings → Appearance**. Pick an **Accent color** from 12 presets or your own colour. It replaces the theme's own accent and stays when you switch themes. **Theme default** brings the theme's accent back. Full backups include the accent.

### 0.8.20

- **Motion throughout the panel:** folders open and close smoothly, moved rows and pinned tiles glide to their new place, and the active-tab marker slides between rows. Panels, menus and the settings page ease in. Details are in [animation guide](docs/FEATURES.md#appearance-and-accessibility). The panel follows the system _Reduce motion_ setting.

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
