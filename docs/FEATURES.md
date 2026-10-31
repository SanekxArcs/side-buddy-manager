# Feature guide

[README](../README.md) · [Privacy policy](../PRIVACY.md) · [Changelog](../CHANGELOG.md)

## Workspaces, folders, and saved homes

A workspace is a persistent tree, not a separate Chrome profile. Folders contain live tabs, saved links, and subfolders. Notes, favorites, custom icons, and statuses give projects context.

**Save home** remembers an item's return address. Navigation does not replace that home, and a custom name survives browsing. **Save & close** saves the link before closing the live tab. Saved links remain until reopened or removed.

Domain/URL rules can route new matching tabs to a folder. Logical folders and native Chrome tab groups are related but different: Chrome groups cannot nest and are scoped to individual windows.

## Pins, selection, and windows

The pinned area has a customizable grid, including larger tiles and saved-but-closed pins. Reopen a saved pin from its tile.

Use Ctrl/Shift selection or **Select several** for bulk actions. Tab removal and folder deletion have separate actions. Recently removed can recover items while recovery data is retained.

Moving a live tab between Chrome windows preserves its existing tab identity and browser state, rather than reopening the URL. Folder actions can also open tabs in a separate window. Tree ordering does not reorder Chrome's native tab strip.

**Keep open** protects a tab from the extension's closing/cleanup actions until disabled. **Never sleep** excludes it from Sleep all and disables Chrome auto-discard for that tab. Sleeping releases memory where Chrome permits; it is not saving and closing.

## Search and bookmarks

Open search from the panel or use **Alt+Shift+K**. Use arrow keys to navigate, Enter to open, and Escape to dismiss. Restricted pages may block the overlay; use panel search there.

Local search ranks names, current/home URLs, paths, statuses, and notes. It supports multiple words, accent-insensitive matching, and limited typo tolerance. Filters separate tabs, saved links, bookmarks, and projects.

**Include bookmarks** requests optional access to native bookmark titles, URLs, and folder paths. Changes refresh the index. The extension does not create, move, rename, or delete native bookmarks.

## Recovery and backups

- **Undo/redo and snapshots:** recover logical library changes, not complete browser sessions.
- **Recently removed:** recover removed entries while retained.
- **Workspace JSON export:** a portable library-only merge format, without tracker history, preferences, or credentials.
- **Full backup:** portable library records, retained activity and recaps, settings, and preferences. Gemini credentials are excluded by default and can be explicitly included. Work Buddy keys are never included.

Full restore validates the file, shows a review, and requires confirmation before replacing extension data. Current Chrome tabs remain open; imported open-tab references become saved links. Cookies, passwords, page contents, and navigation sessions are not included. Repeat Chrome permission grants on a different installation.

Backups are unencrypted private files. Store them outside this repository and export important work regularly. They are not general cloud synchronization.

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

Choose domain-only, cleaned-address, or full-address detail; set exclusions/retention; attribute future activity to a project; and export or clear recorded days. Privacy changes affect future capture; recap and integration payloads also reapply current filtering. Older local records remain until deleted or expired.

Observed browser time is not proof of attention or a complete work-time measurement.

## Optional Work Buddy connection

Work Buddy is a separate application, not required for tab management. Both connections start disabled and require setup and optional host permission:

- **On this PC:** deliver activity intervals and project labels through `http://127.0.0.1:49837`, without an internet connection.
- **Cloud:** use your configured Convex deployment for internet delivery/backup, including another PC. This is not full tab-library sync.

Connection keys stay in the extension profile and are excluded from backups and diagnostics. See the privacy policy for shared fields, URL filtering, retained copies, and deletion/retry behavior.
