# Permission justifications

Copy the English paragraphs into the corresponding Dashboard fields. Each is below 1,000 characters. Evidence paths are for maintainers, not text to paste. Optional API and host entries are included even if the Dashboard combines host access into one field.

## `tabs` — required

Read tab titles, URLs and state to show the sidebar library, keep saved links associated with live tabs, and activate, open, close, move, pin or discard tabs at the user’s request. Tab events also support optional foreground activity recording. The extension does not use the browser history API.

Evidence: `core/engine.ts; entrypoints/background.ts; core/activity-service.ts`. Characters: 296.

## `tabGroups` — required

Read and manage native Chrome tab groups when the user enables native grouping for a workspace or folder. This keeps group membership, names and colors aligned with the user’s sidebar organization.

Evidence: `core/engine.ts`. Characters: 197.

## `sidePanel` — required

Display the persistent sidebar where users organize their tabs, saved links, bookmarks and browser projects. The toolbar button opens this panel.

Evidence: `entrypoints/background.ts; entrypoints/sidepanel/main.tsx`. Characters: 145.

## `storage` — required

Persist user preferences, optional API credentials, bookmark settings, local check results and session state in extension storage. The tab library, activity records and page snapshots use local IndexedDB. No Chrome storage sync is used for extension-owned records.

Evidence: `lib/bookmarks/settings.ts; core/features.ts; core/workbuddy-sync.ts; db/`. Characters: 264.

## `alarms` — required

Schedule tab reconciliation, idle-tab sleeping, stale-tab handling, local recovery snapshots and activity checkpoints. If the user separately connects Work Buddy, alarms also schedule its uploads and retries. These tasks support preserving and resuming the user’s browser workspace.

Evidence: `entrypoints/background.ts`. Characters: 282.

## `idle` — required

Check Chrome’s active, idle and locked states so optional activity tracking excludes idle or locked periods from project time. It does not record keystrokes, mouse coordinates or screen contents.

Evidence: `core/activity-service.ts`. Characters: 195.

## `favicon` — required

Display website icons beside tabs, saved links and bookmarks using Chrome’s favicon API so users can recognize their saved resources. No third-party favicon service is used.

Evidence: `components/; lib/`. Characters: 173.

## `activeTab` — required

Temporarily access the current eligible page after the user invokes the search command, allowing a bundled search overlay to open on that page without requiring permanent access to all sites for ordinary search. Restricted Chrome pages use the sidebar instead.

Evidence: `entrypoints/background.ts`. Characters: 260.

## `scripting` — required

Inject the bundled search overlay after a user command. If the user explicitly enables Media controls and grants optional HTTP(S) site access, register the bundled media-session hook and run bundled controls in page frames to play, pause, change volume or move between tracks. No remote script is downloaded.

Evidence: `entrypoints/background.ts; lib/media.ts; lib/media-script.ts; entrypoints/media-session.ts`. Characters: 308.

## `contextMenus` — required

Provide Save page and Save link actions in Chrome’s right-click menu so users can place browser resources into their sidebar folders without first opening the panel.

Evidence: `entrypoints/background.ts`. Characters: 165.

## `debugger` — required

Capture a page only when the user requests a PNG, PDF or MHTML snapshot. Attach the Chrome Debugger Protocol to a new temporary muted tab, navigate and scroll it to load content, capture or print the page, then detach and close the temporary tab. Captures stay in local IndexedDB unless downloaded. Existing browsing tabs are not attached. This permission supports full-page and PDF/MHTML capture that a visible-tab screenshot cannot provide.

Evidence: `lib/bookmarks/snapshot-capture.ts`. Characters: 442.

## `offscreen` — required

Record a spoken search phrase only after the user presses the microphone button in the search overlay. The overlay is a frame inside the current web page, where Chrome would ask for the microphone in the name of that site; an offscreen document of the extension records instead, under the extension’s own microphone permission. It is created on that press, records at most 15 seconds, returns the audio to the overlay and closes. Nothing is recorded in the background.

Evidence: `entrypoints/recorder/main.ts; lib/voice-remote.ts`. Characters: 468.

## `bookmarks` — optional

After the user grants access, read and search native Chrome bookmarks and allow explicit creation, editing, moving, sorting and deletion. Optional automatic filing, disabled by default for new settings, moves eligible newly created bookmarks and provides Undo. These changes affect real Chrome bookmarks and may sync through Chrome’s own bookmark sync.

Evidence: `lib/bookmarks/bookmarks.ts; lib/bookmarks/mutations.ts; lib/bookmarks/automation.ts`. Characters: 352.

## `notifications` — optional

Show optional local desktop notifications when a bookmark is filed or filing fails. Notifications explain the destination and can offer Undo. They contain bookmark titles or folder information and are not advertising or remote push messages.

Evidence: `components/bookmarks/BookmarkSettings.tsx; lib/bookmarks/automation.ts`. Characters: 241.

## `webNavigation` — optional

When Detailed paths is enabled, use top-frame navigation transition types and qualifiers to distinguish typed addresses, searches, bookmark navigation, links and Back/Forward in the activity view. It does not import earlier browsing history or read page bodies. Activity recording has its own enable switch and privacy controls.

Evidence: `components/ActivityTracker.tsx; entrypoints/background.ts; core/activity-service.ts`. Characters: 328.

## `https://generativelanguage.googleapis.com/*` — optional_host

Connect directly to Google Gemini with the user’s own API key for requested grouping, bookmark organization, related-item search, model listing and reviewed activity recaps. Payloads include relevant titles, URLs, folder metadata and the user’s request. If the user enables automatic bookmark filing, eligible new bookmarks can trigger Gemini requests without a separate prompt. Requests are HTTPS JSON; responses are validated data, not executable code.

Evidence: `core/ai.ts; lib/bookmarks/gemini.ts; lib/bookmarks/automation.ts`. Characters: 454.

## `https://*.convex.site/*` — optional_host

Only after the user imports a Work Buddy connection and grants access to its specific HTTPS deployment, upload privacy-filtered activity intervals and a project folder catalog to that configured server. This supports the same browser project/time workflow. Sharing is off by default. It does not upload the saved-tab library, page snapshots or Gemini key.

Evidence: `components/WorkBuddyConnection.tsx; core/workbuddy-sync.ts`. Characters: 355.

## `http://*/*` — optional_host

Optional HTTP site access supports user-enabled media playback controls on arbitrary HTTP pages and full-status checking of user-selected HTTP bookmarks. Media code is bundled and inspects player state/buttons; it does not transmit page content. Link checks contact the bookmarked site and its root directly, omit cookies, follow redirects and store status results locally. Basic checks can make no-cors requests without this permission. HTTP traffic to an HTTP site is not encrypted.

Evidence: `lib/media.ts; lib/media-script.ts; lib/bookmarks/site-check.ts`. Characters: 484.

## `https://*/*` — optional_host

Optional HTTPS site access supports user-enabled media playback controls across arbitrary HTTPS pages and full-status checking of HTTPS bookmarks. A fixed site list cannot cover the user’s own library and players. Link checks contact the target and its root directly with credentials omitted; results stay local. Media scripts are bundled. Permission alone does not enable media, tracking, AI or cloud sharing; each feature has its own settings.

Evidence: `lib/media.ts; lib/media-script.ts; lib/bookmarks/site-check.ts`. Characters: 445.

## Combined host justification, if the Dashboard provides one field

Optional host access enables specific user-selected features: Google Gemini at generativelanguage.googleapis.com for AI requests with a user-supplied key; the user-configured HTTPS Convex deployment for optional Work Buddy activity/project uploads; and arbitrary HTTP(S) sites for optional media playback controls and bookmark availability checks. No static content script runs on every site at installation. Media scripts are bundled and registered only after the media setting and site access are enabled. Bookmark checks contact the chosen sites directly, omit cookies and store results locally. Basic no-cors checks can run without broad host access. Broad HTTP(S) grants also cover the narrower hosts, but feature settings and API credentials are still required. No downloaded code is executed.
