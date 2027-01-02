<p align="center">
  <img src="public/icons/icon-128.png" width="80" height="80" alt="Side Buddy Manager icon">
</p>

<h1 align="center">Side Buddy Manager</h1>

<p align="center">
  A local home for your tabs, projects, and saved links.<br>
  Organize once. Close the clutter. Pick up where you left off.
</p>

<p align="center">
  <strong>Chrome 116+</strong> · Manifest V3 · English / Українська / Polski
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#features">Features</a> ·
  <a href="PRIVACY.md">Privacy</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

Side Buddy Manager turns Chrome's side panel into a persistent, nested workspace. Keep live tabs and saved links together, arrange projects into folders, and reopen what you need without keeping every tab running.

**Core tab management works locally, without an account or API key.** AI features are optional and require separate setup.

<p align="center">
  <img src="docs/images/side-panel.png" width="280" alt="Dark side panel with pinned tabs, live tabs, saved links, and nested project folders">
  <img src="docs/images/activity-tracker.png" width="280" alt="Optional activity tracker showing domain totals and an AI day recap">
</p>

_Screenshots use demonstration data from automated browser scenarios, not a live user's browsing activity._

## Features

- **Nested workspaces and projects.** Organize folders and subfolders with notes, statuses, favorites, and domain/URL routing rules.
- **Live tabs and saved links, together.** Save and close tabs without losing their place. Saved addresses and custom names stay with an item as you browse.
- **Customizable pinned grid.** Keep frequently used tabs close, including saved pins that are not currently open. Pin a whole folder too: it moves from the list into the grid, and its tile opens into the folder's tabs right there.
- **Fast local search.** Search tabs, links, folders, and workspaces with keyboard navigation, accent-insensitive matching, and typo tolerance. Native bookmark search is opt-in.
- **Chrome integration.** Use optional native tab groups, move live tabs between windows, and follow the active tab in the tree.
- **Less clutter, fewer accidents.** Review duplicates, archive folders, sleep tabs by hand or after idle minutes, save & close stale tabs after days, keep tab groups opened by AI agents in their own section and close them when idle, and protect important tabs with **Keep open** and **Never sleep**.
- **Recovery and backups.** Use undo/redo, snapshots, automatic 15-minute snapshots, Recently removed, workspace exports, Markdown/HTML/links export, and full JSON backup/restore with a review step.
- **Keyboard and right-click.** Bind commands for the panel, save & close, sleep, jump to the current tab and workspace switching; file pages and links from the context menu.
- **Make it yours.** Dark and light themes, a separate accent color, reduced-motion support, and English, Ukrainian, and Polish interfaces.
- **Tasks and habits.** Keep tasks with due dates, priorities, reminders and repeats, link them to projects, and track habits with schedules and streaks.
- **Optional Habit Wall sync.** Keep tasks and habits the same in Side Buddy and in Habit Wall, a Windows desktop app on the same computer. Off by default.
- **Optional work day timer.** Start and end the day by hand, take lunch and breaks, get reminders, and see overtime and hours per project. Off by default.
- **Optional activity tracking.** Record foreground activity with privacy controls, retention, project attribution, and day exports. Export all retained history as JSON for Claude from the Day recap section, including recorded intervals, tracker settings, rules, and saved AI recaps. The file stays local until you choose to upload it; deleted or expired history cannot be recovered. Share with AI agents mirrors the history to local files that Claude Code, Codex and other agents read by date through a local MCP server (see [agent-bridge](agent-bridge/README.md)). New installations start paused.
- **Optional Gemini AI.** Review grouping suggestions, find related links, or prepare a day recap using your own API key. Tab grouping suggestions require review. Separately enabled automatic bookmark filing can call Gemini and move new bookmarks automatically; it starts off for fresh settings.

See the [feature guide](docs/FEATURES.md) for workflows and optional integrations.

## Install

### Build from source

Requirements: **Node.js 22.12+** (see `.nvmrc`), npm, and **Chrome 116+**. Local setup and CI use the checked-in lockfile.

```sh
git clone https://github.com/SanekxArcs/side-buddy-manager.git
cd side-buddy-manager
npm ci
npm run build:check
```

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select **`.output/chrome-mv3`** inside this repository.
4. Pin Side Buddy Manager in Chrome's extensions menu, then click its icon to open the side panel.

After updating the source, rebuild and click **Reload** on the extension's card. Keep loading the same directory to preserve its unpacked identity and local data. Export a backup before moving the installation or removing the extension.

> **Store submission:** see [the Chrome Web Store preparation pack](docs/chrome-web-store/) for listing text, permissions, privacy declarations and images. `npm run store:zip` builds, checks the store material against the build and creates the upload ZIP in `.output/`.

### First steps

New here? The panel offers an illustrated guide on first run, and the **?** button at the top of every view (Tabs, Bookmarks, Tracker, Tasks) opens the guide for that view at any time.

1. Create a workspace and a folder for a project, then drag tabs into it.
2. Use **Save & close** to keep a link without leaving its browser tab open.
3. Use the search button or **Alt+Shift+K** to find tabs and projects.
4. Visit **Settings → Data** to export a full backup before major changes.

Change shortcut assignments at `chrome://extensions/shortcuts`. Browser-internal and restricted pages may block the on-page search overlay; use panel search instead.

## Privacy and permissions

The tab library lives in the extension's local IndexedDB; settings use local Chrome storage. There is **no analytics or telemetry**. Ordinary search and organization do not call an AI service.

| Permission               | Purpose                                                                     |
| ------------------------ | --------------------------------------------------------------------------- |
| `tabs`                   | Read titles and URLs; activate, open, close, and move tabs.                 |
| `tabGroups`              | Read and manage native Chrome tab groups.                                   |
| `sidePanel`              | Show the extension in Chrome's side panel.                                  |
| `storage`                | Store settings and extension state.                                         |
| `alarms`                 | Schedule maintenance and optional tracker work.                             |
| `idle`                   | Exclude Chrome-reported idle/locked periods from activity recording.        |
| `favicon`                | Display site icons through Chrome's favicon API.                            |
| `activeTab`, `scripting` | Open bundled search after a user action; run optional media controls after site access is granted.                        |
| `contextMenus`           | "Save page to…" and "Save link to…" in the right-click menu.                |
| `debugger`               | Capture a requested page as full-page PNG, PDF or MHTML in a temporary tab. Chrome shows a debugging banner while capturing. |
| `offscreen`              | Record a spoken search phrase for the on-page search after the microphone button is pressed. |
| `bookmarks` — optional   | Read, search, create, edit, move and delete real Chrome bookmarks after permission is granted. |
| `notifications` — optional | Local bookmark-filing notifications, optionally with Undo. |
| `webNavigation` — optional | Detailed navigation types for the activity view. |
| `nativeMessaging` (optional) | Share with AI agents: pass activity history to the agent bridge on this computer. |

Additional host access is optional:

- **HTTP(S) websites:** optional media controls and full-status bookmark link checks. Basic link checks still contact target websites without broad grants.
- **Habit Wall:** `http://127.0.0.1/*`, to sync tasks and habits with the desktop app on this computer.
- **Google Gemini:** `generativelanguage.googleapis.com`, for explicit AI actions using your key. Review selected titles, URLs, or recap evidence before sending.

**Backups are unencrypted.** Full backups include library data, retained activity, recaps, and preferences; a Gemini key can be explicitly included. Never commit backups or personal screenshots to GitHub.

Read the [privacy policy](PRIVACY.md) for payload details, retention, credentials, and deletion behavior.

## Development

```sh
npm ci
npm run dev
```

The dev command starts WXT's Chrome development workflow. Use `npm run build:check` for a production build. It runs the same command as `npm run build` and writes to `.output/chrome-mv3`, so an extension loaded from that folder gets the new build after **Reload**.

### Validation

```sh
npm run typecheck
npm test
npm run build:check
npx playwright install chromium
npm run test:all-browser
```

`npm run check` runs that same typecheck → unit tests → production build → browser-test sequence. GitHub Actions runs the same steps on every pull request and on `main`, with the browser tests split into four parallel parts. Browser tests use disposable Chromium profiles, not your personal profile; generated screenshots remain ignored. AI browser scenarios mock the provider rather than making paid requests.

Automated checks do not prove live AI quality, native permission prompts, OS shortcut delivery, docked-panel placement, or real-profile restart behavior. See [verification notes](VERIFICATION.md) for coverage and manual boundaries.

### Packaging

`npm run build` writes the extension to `.output/chrome-mv3`; load that directory in Chrome and click **Reload** after updates. `npm run zip` also creates a distributable ZIP under `.output/`.

### Project layout

| Path              | Responsibility                                                                   |
| ----------------- | -------------------------------------------------------------------------------- |
| `entrypoints/`    | Background worker, side panel, and search palette.                               |
| `components/`     | Tree, pinned grid, dialogs, settings, and locally owned UI components.           |
| `core/`           | Commands, Chrome reconciliation, search, rules, backups, tracking, integrations. |
| `db/`             | IndexedDB persistence, migrations, and transfers.                                |
| `lib/`, `shared/` | UI helpers, localization, and shared types/utilities.                            |
| `public/`         | Extension icons and bundled notices.                                             |
| `tests/`          | Unit/integration tests and production-extension browser scenarios.               |
| `scripts/`        | Aggregate browser checks.                                                        |

## Limitations

- Targets Chrome; Firefox is not supported. Other Chromium browsers are not guaranteed to support the same side-panel APIs.
- No tab-library cloud/device sync or collaboration.
- Backups do not contain cookies, passwords, page bodies, or navigation sessions. Reopening a saved link does not restore its live form/login state.
- Chrome's saved-but-closed native groups cannot be read until opened. Tree drag order does not reorder the native tab strip.
- Chrome API operations and IndexedDB writes cannot be one transaction. Keep external backups of important work.

## Contributing and support

Bug reports and focused improvements are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, validation, and bug-report guidance. Do not attach private backups or credentials to a public issue.

The extension is free. If it saves you time, you can [leave a tip](https://pay.o-d.dev/?project=side-buddy-manager). **Settings → Advanced → About** inside the extension links to this repository, the issue tracker and the tip page.

## License

[MIT](LICENSE). Download it, build it, study it and change it freely; keep the copyright notice. Third-party shadcn/ui notices are preserved in [SHADCN-LICENSE.md](SHADCN-LICENSE.md).
