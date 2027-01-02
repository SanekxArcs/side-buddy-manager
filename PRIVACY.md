# Privacy · Side Buddy Manager

Last updated: 2 January 2027. Applies to release 1.8.8.

Side Buddy Manager is maintained by Oleksandr Dzisiak (SanekxArcs). It organizes, preserves and helps you resume browser work in a sidebar. It requires no account for core features. There is no advertising analytics, telemetry, sale of user data, or use of data to determine creditworthiness. Local processing still involves user data. Optional external features are described below.

Privacy questions: [project support](https://github.com/SanekxArcs/side-buddy-manager/issues). This is a public issue tracker: describe the question without posting private URLs, page captures, keys or backups. The publisher contact in the Chrome Web Store listing is an additional contact route once published.

## Data handled and choices

The extension handles page titles, URLs, bookmarks, folder names, notes and project metadata; optionally activity intervals, navigation types and timezone; user-provided API credentials; and user-requested page snapshots. The selected page can contain names, contact details, health or financial information, personal communications or other sensitive content. The snapshot feature does not identify or categorize these contents: it preserves what the chosen page renders, and MHTML can also include loaded resources. Do not capture sensitive pages unless you intend to keep that local copy.

Activity tracking, media controls and automatic bookmark filing start off for fresh settings. Existing explicitly stored choices are preserved. Native bookmark, navigation-detail and notification access are optional Chrome grants. Gemini requires a user-supplied API key and site access. Broad HTTP(S) grants overlap narrower API hosts, so a grant is not itself consent to enable another feature.

## Local library and backups

Tab/project data, saved home addresses, folder metadata and rules are stored locally in this extension's IndexedDB. API settings are stored separately in this extension's local Chrome storage. Keys are not included in project exports or shared with Bookmark Helper.

**Full backup** is a separate explicit action in Settings → Data. It downloads all portable extension records, retained tracker history and AI recaps, settings and preferences in one unencrypted local JSON file. The Gemini API key is excluded by default; explicitly check its option to include it in a private backup. Treat this file as private. The JSON backup action does not upload this file to a server. Full restore validates the file and requires review and explicit confirmation before replacing data. Chrome cookies, passwords, native bookmarks, page contents and navigation sessions are outside the file; Chrome permission grants must be repeated on another browser. Existing Chrome tabs remain open and source open tabs are preserved as saved links.

Chunked transfers are temporarily held in a separate local IndexedDB and may include the key. Completed/cancelled transfers are deleted; abandoned transfers expire after one hour and are removed at the next startup or backup operation. A temporary local rollback journal contains previous extension data/settings until restore commits or rollback completes; an interrupted journal is recovered before normal startup processing. Internal caches, transient proposals and browser IDs are not restored from external files. Full backups are subject to a 256 MiB size limit and validation limits; oversize/invalid data is rejected without silent truncation.

Optional bookmark access reads Chrome's native bookmark titles, URLs and folder paths for search and organization, observes changes, and supports creating, editing, moving and deleting bookmarks. AI sorting sends the selected bookmark titles/URLs, folder paths, and optional organization goal to the configured Gemini provider; folders include their descendant bookmarks. Suggestions are reviewed before moves are applied. Automatic filing is configured separately in bookmark settings.

## Page snapshots

**Create snapshot** opens a temporary, muted tab in the current browser profile and captures the loaded HTTP(S) page as full-page PNG, PDF, or MHTML. The required `debugger` permission allows Chrome's capture/print APIs; Chrome displays a debugging banner while attached. This permission cannot be optional in Chrome. The extension attaches only during an explicitly requested capture and detaches/closes its temporary tab afterwards. It does not attach to your existing browsing tabs.

The page loads normally, including its network requests and signed-in session where available. Captures can therefore contain private page content. The archive stores the original and final URL, title, timestamp, format, file bytes and a preview locally in the extension's separate `nested-page-snapshots` IndexedDB. It sends no capture to Gemini or an archive server. Copies remain after bookmark deletion until explicitly deleted. Removing the extension or clearing its data removes local archives; download copies to preserve them. Snapshot files are **not included in the regular JSON backup**.

MHTML bundles the page's loaded resources and can be downloaded and opened in Chrome/Edge offline. The built-in viewer displays its captured preview without executing archived HTML. PNG and PDF can be viewed directly. Unloaded/infinite-scroll content, login/consent walls, streaming media and some embedded resources may not be preserved. Capture scrolls for at most 12 seconds to trigger lazy content. Oversized full-page images or captures above 80 MB including their preview are rejected rather than silently truncated.

## AI and local features

Local search makes no network request. AI grouping, search, sorting, folder suggestions and recaps use the Gemini model/key you configure when you request those features. Separately, if you enable automatic bookmark filing, eligible new bookmarks can trigger Gemini requests and moves without another confirmation. Automatic filing is off unless its setting has been explicitly enabled; turning it off stops future automatic filing. With a configured key it uses Gemini; without a key it uses local domain matching. The Gemini filing payload contains the new bookmark title/URL and the available folder names/paths and IDs (up to 800 folders). Bulk bookmark sorting sends selected bookmark metadata and the folder catalog, and requires review before moves are applied. Filing history retains up to 30 local events and offers Undo. Optional notifications can display bookmark and folder names outside the extension window. Grouping defaults to the current workspace and lets you choose a workspace, window or all workspaces/windows, inspect titles/URLs and exclude individual tabs before transmission. It sends only the titles and URLs of selected open HTTP(S) tabs and, unless **Include saved links** is turned off, saved links in the declared workspace scope, plus folder/workspace metadata within that scope, to Google. Items are labeled with short per-request aliases rather than extension IDs. Window scope contains only open tabs and includes folder destinations from workspaces represented by the selected tabs. Excluded tabs, tabs in archived folders, closures awaiting a decision, archived folders and unrelated workspace metadata are omitted. AI search sends the query plus titles, URLs and paths for up to 2,000 items from the selected source filter, including bookmarks only when their permission is enabled. Models are listed from Google only when requested in settings. Google processes these requests under its [Gemini API terms](https://ai.google.dev/gemini-api/terms) and applicable privacy terms, which can differ for paid and unpaid services. The extension does not promise that provider inputs are excluded from training under every plan. Review your provider terms before sending sensitive data. There is no developer-operated AI proxy.

No website page content, cookies, passwords, browsing-history API data or incognito tabs are read for AI. URLs may themselves contain private information; the AI grouping dialog describes what is sent before analysis. Ordinary local features work with AI unconfigured. API credentials are sent only in the x-goog-api-key header to generativelanguage.googleapis.com.

There is no analytics or telemetry. Favicons use Chrome's local favicon API. Chrome bookmark sync, if enabled in your browser, is handled by Chrome independently.

The duplicate manager compares exact HTTP(S) addresses locally within the workspace scope you choose. It sends no titles, addresses or metadata to AI or another service and adds no permissions. Native reads refresh the preview; cleanup requires explicit selection, review and confirmation. Closing selected duplicates saves their links/extension metadata first. Removing selected saved copies retains them in the local Recently removed list (30 days, up to 100 entries). Cleanup counts are stored with the local extension snapshot. Forms, page sessions and Chrome navigation history are not captured or restored by this feature.

Language preferences (English/Ukrainian/Polish) are stored locally and synchronized only between this extension's documents. Translation uses bundled dictionaries and makes no network request. Routing previews are also local; they do not transmit URLs or rules to a provider.

## Automatic activity history

New installations start with Tracker paused; recording begins only when enabled. Existing enabled/paused settings are preserved, together with legacy full-address and keep-until-deleted choices, until you change them. When enabled, Tracker records active HTTP(S) foreground activity, observed times, domain, timezone and workspace/folder labels. Choose domain only (also replaces page titles), address without query/fragment, or full address including query/fragment. URL username/password components are always removed. Domain exclusions include subdomains. Detail/exclusion changes affect future recording; previously stored records remain until deleted or expired.

Tracker does not use Chrome's browsing-history API or retroactively read earlier browser history. Inactive/background tabs, incognito, browser-internal/extension pages, time outside Chrome and Chrome-reported idle/locked periods are excluded. The idle detection threshold can include a short period without input before Chrome reports idle. The idle permission observes only active/idle/locked state, not keystrokes or screen content. Address privacy controls affect Tracker and its day recaps; they do not change the separate tab library, AI grouping or AI search.

Records and optional recaps stay in a separate local IndexedDB for 7/30/90 local calendar days (including today), or until deleted. New settings default to 30 days. Shortening retention deletes older days immediately; daily cleanup continues while paused. Export or clear an individual day, or clear all activity with confirmation. Exports contain the recorded history, not a retroactively redacted copy. Activity is excluded from workspace backups and has a separate day JSON export. No data is sent to Bookmark Helper.

Day recap first prepares a local preview of exactly what will be sent. Only **Send recap to Gemini** transmits that frozen payload: privacy-filtered URLs, titles, durations, related project labels and relevant enabled rules. Current exclusions/address detail also apply to historical data in this payload. URL rules are omitted unless full-address mode is selected. Up to 2,000 URL/project combinations and 500 related labels are included. Preview records are local, single-use and valid for five minutes; expired previews are cleaned up on a subsequent checkpoint. Deletion or settings/rule changes invalidate previews and prevent pending results from being saved. Already transmitted data cannot be recalled from Google.

Full addresses and page/project titles may contain private information; review the preview before sending. No page content, cookies or screenshots are collected. Gemini credentials remain separate from exports. Local time tracking and preview creation require no AI key and make no network request.

## Work day

The optional work day keeps, in local extension storage only, when each day started and ended, its lunch and breaks, day marks such as vacation, overtime taken back, hours per project name and the schedule you set. Nothing of it leaves the device except inside a full backup file you export yourself. While Share with AI agents is on, the work days are copied with the activity days to the same folder on this computer. Reminder sounds are generated in the extension; no audio file is downloaded. Turning the feature off stops reminders and keeps the recorded days; deleting a day removes it.

## Sync with Habit Wall

Sync with Habit Wall, a separate desktop app for Windows, is off until you turn it on, allow access to `http://127.0.0.1/*` and enter the pairing code from Habit Wall. While it is on, the extension sends your whole list of tasks and habits, including notes, dates, reminders and the habit log, to Habit Wall on the same computer, about once a minute and shortly after a change. Habit Wall merges the two lists and the extension stores the result. The connection goes only to this computer, not to the internet, and uses unencrypted HTTP.

The pairing code, the time or error of the last sync and its ID are kept in local extension storage and are not part of a full backup. Turning sync off stops the exchange; the tasks already copied stay in both apps. Habit Wall handles its own copy under its own settings.

## Diagnostic sharing and project attribution · 0.8.0

Share diagnostics exports an allowlist of aggregate counts and recording mode values. It excludes credentials, raw URLs, tab/folder titles, identifiers, notes, history/trash contents, and recap text. Full backups and day exports remain private data exports.

An optional Working on choice attributes future observed activity to a project without moving shared tabs. It persists until changed back to Automatic. Original capture labels remain alongside explicit attribution and stable folder/project IDs. Folder time includes descendants; old records without IDs use their captured paths. These are browser activity measurements, not proof of attention or complete work time.

Recap language is independent of interface language and defaults to Ukrainian. A local SHA-256 fingerprint and cutoff identify the reviewed input; additional activity or relevant input/language changes mark the recap for regeneration. Compact timeline groups are display-only and retain all original intervals.

## Right-click menu

The `contextMenus` permission adds "Save page to Side Buddy Manager" and "Save link to Side Buddy Manager" to Chrome's right-click menu. Choosing an entry moves the current tab, or adds the link, to a folder in the local library. The menu lists folder names only; nothing is sent anywhere.

## Bookmark link availability checks

Running a link check sends direct GET requests to the selected HTTP(S) bookmark URLs and their domain roots, follows redirects and omits cookies (`credentials: omit`). Target websites and network intermediaries can see the requested URL and ordinary connection metadata, including your IP address; URLs may contain sensitive query parameters. HTTP targets use unencrypted HTTP, while HTTPS targets use TLS. Use this feature only for addresses you intend to contact. The extension stops the response after receiving headers; it does not intentionally read or store response bodies. Basic no-cors checks can run without broad host permission but cannot reliably distinguish HTTP errors. Optional HTTP(S) host access enables full-status checks. Results, redirects, timestamps and user overrides are stored locally until cleared or extension data is removed. No third-party link-checking service is used.

## Optional media controls

Media controls start off. Enabling them requests access to HTTP and HTTPS websites. While enabled with access granted, a bundled script runs at page start in page frames and records the page's Media Session action handlers. On user interaction it reads player availability, pause state and volume, and operates playback, volume and next/previous buttons. It does not upload the page body, audio or video. Tabs that played sound are remembered in session storage by tab ID and hostname, including to keep paused controls available. Turning the setting off unregisters future media hooks; reload an already-open page to remove the hook that is already installed there. Revoking site access stops future permitted injection. No downloaded JavaScript or WebAssembly is executed as extension code.

## Detailed navigation and timezone

If you grant `webNavigation` through Detailed paths, top-frame navigation types and qualifiers help distinguish links, typed addresses, searches, bookmarks and Back/Forward. Activity recording still has its own controls. Recorded timezone can suggest a coarse region; there is no GPS, geolocation permission or dedicated location lookup. The extension does not maintain a log of typed keys, pointer positions or every page click.

## Retention, deletion and security

The local tab/project library remains until you remove items or extension data. Recovery snapshots and Recently removed can retain earlier versions; removing an item is not a secure erase of every backup. Tracker retention and deletion are described above. Page snapshots remain until explicitly deleted and do not disappear when the corresponding bookmark is deleted. Native Chrome bookmarks belong to Chrome and survive uninstalling this extension; Chrome may synchronize them under your own browser settings.

Remove an AI key in Settings > AI. Revoking Chrome permissions is separate from deleting retained local records. Uninstalling the extension removes its extension-local stores but does not remove downloaded exports, native bookmarks or already-transmitted remote copies. Delete downloaded files yourself. Manage remote copies with the recipient. Earlier versions offered an optional Work Buddy cloud upload; it has been removed, and updating the extension deletes its stored connection and server access.

API credentials are stored locally in the browser profile rather than a dedicated hardware-backed vault. Gemini credentials are sent only to the Google API. JSON exports are unencrypted and can include a Gemini key only by explicit selection. No private credential is included in the distributed extension. Anyone with access to an exported file can read its contents.

## Limited Use and third parties

Side Buddy Manager uses data received from Chrome/Google APIs only to provide the user-facing organization, preservation and browser-work functions described here. Its use and transfer of such information complies with the Chrome Web Store User Data Policy, including the Limited Use requirements. Data is not sold, used for personalized advertising, transferred for unrelated purposes, or used for lending or creditworthiness decisions. Optional transfers are limited to the configured features and recipients described in this policy. The developer does not receive routine copies of your library or activity. If you deliberately submit support material, the hosting service receives what you submit.

Google Gemini, contacted websites, Chrome bookmark sync and GitHub support have their own terms and retention practices. The extension cannot recall data already sent to them. Optional third-party services may apply quotas or charges. Changes to data handling will be reflected in this policy and relevant user-facing settings before release.
