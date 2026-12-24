# Feature guide

[README](../README.md) · [Privacy policy](../PRIVACY.md) · [Changelog](../CHANGELOG.md)

## Workspaces, folders, and saved addresses

A workspace is a persistent tree, not a separate Chrome profile. Folders contain live tabs, saved links, and subfolders. Notes, favorites, custom icons, and statuses give folders context.

**Save address** remembers an item's return address. Navigation does not replace that address, and a custom name survives browsing. **Save & close** saves the link before closing the live tab. Saved links remain until reopened or removed. New workspaces save a link when a tab closes; each workspace can instead ask every time or remove the entry (workspace menu → **On close**).

Each row shows at most three actions (save & close or open all, close or remove, and a **⋯** menu); they brighten when the row is hovered, keyboard-selected or focused. Right-click, Shift+F10 or **⋯** opens the item menu with pin, sleep, notes, rules, snapshots and more. **Ctrl/Cmd+Z** undoes the last tree change and a short confirmation with **Undo** follows moves, deletions, archiving and removals.

Domain/URL rules can route new matching tabs to a folder. A folder's rules section also suggests rules on its own: domains and address parts (path prefixes with ids, id-like query values) that two or more tabs in the folder share and no tab elsewhere uses. Logical folders and native Chrome tab groups are related but different: Chrome groups cannot nest and are scoped to individual windows.

## Pins, selection, and windows

The pinned area has a customizable grid, including larger tiles and saved-but-closed pins. Reopen a saved pin from its tile.

Use Ctrl/Shift selection or **Select several** for bulk actions. Tab removal and folder deletion have separate actions. Recently removed can recover items while recovery data is retained.

Moving a live tab between Chrome windows preserves its existing tab identity and browser state, rather than reopening the URL. Folder actions can also open tabs in a separate window. Tree ordering does not reorder Chrome's native tab strip.

**Keep open** protects a tab from the extension's closing/cleanup actions until disabled. **Never sleep** excludes it from Sleep all and disables Chrome auto-discard for that tab. Sleeping releases memory where Chrome permits; it is not saving and closing.

**Settings → Behaviour** adds two timers, both off by default: **Sleep unused tabs** unloads open tabs nobody looked at for 15 min to 4 h, and **Save & close stale tabs** saves and closes tabs untouched for 3 to 30 days once an hour, leaving the saved link in place. The viewed tab, audible tabs, pinned tabs and tabs marked Keep open or Never sleep are left alone.

Tab groups opened by AI agents get their own **Agents** section below the tree: a Chrome tab group whose name starts with an emoji (the ✅ and ⌛ groups Claude opens) is listed there instead of among your folders, and the folder menu moves any top-level folder in or out. **Close idle agent groups**, off by default, closes the tabs of an agent group once nothing changed in it for 15 min to 3 days; they go to Recently removed. Tabs the agent closes itself leave the panel too, and the clear button on the heading empties the list, with links left from closed tabs. Prevent duplicates, Switch to an open copy, Close empty tabs and routing rules leave agent groups alone, and also a group named just Claude or Claude (…).

**Clear tabs without a folder** (Auto group → Rules) closes and removes everything that sits in no folder, except pinned and marked tabs. **Repeated folders** (Auto group → Duplicates) appears when a folder at the top repeats one kept elsewhere, and merges it back. Opening more than 10 tabs at once asks first.

**Tabs closed in Chrome** (Settings → Behaviour → Closing and cleanup) chooses what happens to a tab closed outside the panel: the workspace's On close choice (default), removal unless you saved the link, or removal always. Pinned and marked tabs, and tabs closed with their whole window, stay.

A tab playing sound shows a pulsing speaker; folders and workspaces show it too, so a collapsed folder still points at the player. The header speaker lists every playing tab across workspaces. Hovering a tab's speaker offers **Mute tab**. **Settings → Behaviour → Media controls** (off by default; Chrome asks once for site access) adds play/pause, previous/next (on row hover) and a volume bar on the speaker. Next/previous know YouTube, YouTube Music, Spotify, SoundCloud and players with labelled buttons; a paused player keeps its Play button until the tab closes or leaves the site.

The **Windows** button in the header lists every normal window with its tab count and front page; click one to focus it, or bring separated tabs back to the main window. Opening a saved link whose address is already open switches to that tab (**Switch to an open copy**). **Nest by opener** indents a tab under the tab it was opened from.

**Keyboard commands** beyond search are unbound until you pick a key in chrome://extensions/shortcuts: open the side panel, save & close the current tab, sleep the other tabs in the window, show the current tab in the tree, next and previous workspace. The right-click menu offers **Save page to Nested Tabs** (files the current tab into Inbox or a recent folder) and **Save link to Nested Tabs**.

A folder or workspace menu can **Copy links**, **Copy as Markdown** or **Download HTML**. Tabs and saved links take **Notes** like folders do. The whole library is also copied automatically every 15 minutes when something changed; the last 8 copies live under **Snapshots & recovery → Automatic snapshots**.

## Search and bookmarks

Open search from the panel or use **Alt+Shift+K**. Use arrow keys to navigate, Enter to open, and Escape to dismiss. Restricted pages may block the overlay; use panel search there. Paste or type an address and Enter opens it; the start of a known site's name ("git" for github.com) offers that site first, above folders and tabs. Sites come from your open tabs, saved links and bookmarks, not from browsing history.

Local search ranks names, current/saved URLs, paths, statuses, and notes. It supports multiple words, accent-insensitive matching, and limited typo tolerance. Filters separate tabs, saved links, bookmarks, and workspaces. AI search appears once a Gemini key is saved.

**Settings → Bookmarks → Bookmark access** requests optional access to native bookmark titles, URLs, and folder paths. Changes refresh the index. The extension does not create, move, rename, or delete native bookmarks.

## Recovery and backups

- **Undo/redo and snapshots:** recover logical library changes, not complete browser sessions.
- **Recently removed:** recover removed entries while retained.
- **Workspace JSON export:** a portable library-only merge format, without tracker history, preferences, or credentials.
- **Full backup:** portable library records, retained activity and recaps, settings, and preferences. Gemini credentials are excluded by default and can be explicitly included.

Full restore validates the file, shows a review, and requires confirmation before replacing extension data. Current Chrome tabs remain open; imported open-tab references become saved links. Cookies, passwords, page contents, and navigation sessions are not included. Repeat Chrome permission grants on a different installation.

Backups are unencrypted private files. Store them outside this repository and export important work regularly. They are not general cloud synchronization.

## Built-in guide

A first-run card in the Tabs view opens a short illustrated introduction: what the extension is for (the whole nested project tree stays, the tabs do not have to stay open) and how saving and reopening work. Every view has a **?** button at the top that opens its own step-by-step guide, with a numbered drawing of the controls and a matching numbered list: Tabs (top rows, tree, pins, menus, search, bottom bar), Bookmarks, Tracker, and Tasks. The guide follows the interface language, theme and accent, and can be walked with the arrow keys.

## Appearance and accessibility

Choose dark/light theme variants and a separate preset or custom accent in **Settings → Appearance**. Full backups include these choices. The interface supports English, Ukrainian, and Polish.

Folder expansion, row/tile movement, menus, and panels animate while respecting the system's reduced-motion setting. Keyboard navigation and focus remain available independently of dragging.

## Optional Gemini AI

Set your own key and model in **AI settings**, and grant optional Google host access. No key is bundled. Use **Load models** to see choices available to your account.

- **Grouping:** choose a workspace/window scope, inspect selected titles and URLs, and exclude items before analysis. Review proposed folders and individual items before applying. Routing-rule creation is optional. Analysis does not move tabs.
- **Ask AI in search:** explicitly request related items by meaning. Ordinary local search never needs a provider.
- **Day recaps:** create a local activity-evidence preview, then explicitly send it to Gemini.

These actions send selected metadata, not page bodies or cookies. Requests may incur provider charges or encounter quotas. Invalid/stale proposals are checked before applying. Review the [privacy policy](../PRIVACY.md) before enabling AI.

## Optional activity tracker

New installations start paused. Enable recording for foreground HTTP(S) activity, not retroactive Chrome history. Chrome-reported idle/locked periods, incognito, and browser-internal pages are excluded.

Choose domain-only, cleaned-address, or full-address detail; set exclusions/retention; attribute future activity to a project; and export or clear recorded days. Privacy changes affect future capture; recap payloads also reapply current filtering. Older local records remain until deleted or expired.

Observed browser time is not proof of attention or a complete work-time measurement.

## Optional work day

- Off by default. Turn it on in **Settings → Work day** or **Tracker → Work**. It is a manual timer beside the tracker: the tracker still records pages by itself, the work day is started and ended by hand, so it also covers work outside the browser.
- The card at the top of the Tracker view and the button in the menu bar start, continue and end the day, start lunch or a break, pause a rest for a moment and show the time worked, the planned finish and overtime. The start time can be corrected.
- Reminders are Chrome notifications with buttons (the notification permission is asked when you turn the feature on) and an optional sound: start the day, lunch (at a time or after so many minutes of work), a break after a stretch of work, the end of a rest (it rings every minute until you return or mute it) and the end of the day. A break can start by itself.
- After the computer was idle or locked longer than the chosen time, you decide whether that time was work, a break or time off the day.
- Lunch and breaks are not work time. Lunch longer than its allowance, a late start and time off move the planned finish later; work after the planned finish is overtime.
- **Tracker → Work** has a month calendar coloured by hours worked. Days can be marked as vacation, sick leave, public holiday or day off; a marked day gets no reminder to start. Days with overtime glow until the hours are taken back: enter the hours to take (oldest days first) or tick one day. Finished days can be edited or deleted.
- Totals for the week and the month list hours per project. They come from the tracker's projects ("Working on" or the tab's folder); work the tracker did not see follows the project chosen by hand just before it, or is listed as other work. The totals are kept with the day, so they outlive the tracker's retention.
- **Import from Work Buddy** reads the desktop app's backup file. Work days are part of full backups.
- While **Share with AI agents** is on, agents on this computer also see each work day: start, end, time worked, lunch and breaks, overtime, marks and hours per project.
- A day left running past midnight is ended at midnight. Reminders need Chrome to be running.

## About and support

**Settings → Advanced → About** shows the installed version and links to the GitHub repository, the issue tracker and the changelog, plus a short note about the author. The project is open source: anyone can download, build and modify it. A **Leave a tip** button opens [pay.o-d.dev](https://pay.o-d.dev/?project=side-buddy-manager) in a new tab, in the language of the extension. The section makes no network requests on its own.
