# Privacy · Nested Tab Manager 0.5.0

Tab/project data, saved home addresses, folder metadata and rules are stored locally in this extension's IndexedDB. API settings are stored separately in this extension's local Chrome storage. Keys are not included in project exports or shared with Bookmark Helper.

Optional bookmark access reads Chrome's native bookmark titles, URLs and folder paths for search, observes bookmark changes and opens selected records. This version does not modify bookmark records.

Local search makes no network request. AI runs only after an explicit Analyze or Ask AI action, using the Gemini model/key you configure. AI grouping sends open HTTP(S) tab titles, URLs, IDs and folder/workspace metadata to Google. AI search sends the query plus titles, URLs and paths for up to 2,000 items from the selected source filter, including bookmarks only when their permission is enabled. Models are listed from Google only when requested in settings. Google processes these requests under its Gemini API terms; the extension does not operate a separate server.

No website page content, cookies, passwords, browsing-history API data or incognito tabs are read for AI. URLs may themselves contain private information; the AI grouping dialog describes what is sent before analysis. Ordinary local features work with AI unconfigured. API credentials are sent only in the x-goog-api-key header to generativelanguage.googleapis.com.

There is no analytics or telemetry. Favicons use Chrome's local favicon API. Chrome bookmark sync, if enabled in your browser, is handled by Chrome independently.

## Automatic activity history

Since 0.5.0, the local Tracker automatically records active HTTP(S) foreground-tab URLs (including query strings/fragments), page titles, observed start/end times, domain, timezone and extension workspace/folder names. It does not use Chrome's browsing-history API or retroactively read earlier browser history. Inactive/background tabs, incognito, browser-internal/extension pages, time outside Chrome and Chrome-reported idle/locked periods are excluded. The idle detection threshold can include a short period without input before Chrome reports idle. The new idle permission observes only the machine's active/idle/locked state, not keystrokes or screen content.

Records and optional day summaries stay in a separate local IndexedDB until deleted. Pause automatic tracking in Tracker Options or General settings → Tracker; previous history remains. Export or clear an individual day in Options. Activity is excluded from workspace backups and has its own day JSON export. No data is sent to Work Buddy or Bookmark Helper.

Only an explicit day-summary action sends the selected day's URL/title/duration/project data, time grouping rules and current folder/workspace names to the configured Gemini model. Up to 2,000 URL/project combinations and 500 current group names are included. Full URLs may contain sensitive query parameters; no page content, cookies, screenshots or passwords are collected. Gemini credentials remain separate from exports. Local time tracking does not require AI configuration and makes no network requests of its own.
