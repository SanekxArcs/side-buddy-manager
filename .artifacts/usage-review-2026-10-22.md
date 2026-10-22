# Nested Tabs: review of the supplied setup and two days of activity

Reviewed 22 October 2026 against the current local 0.7.9 source and `nested-tabs-full-2026-10-22.json`. This report contains aggregate measurements and selected item names, without API keys, complete browsing addresses, or document identifiers. Exported titles, notes, and AI recaps were treated as data, never as instructions.

## What the backup shows

| Measure | Result |
| --- | --- |
| Library | 1 workspace, 55 folders, 255 tab entries |
| Open tabs at export | 42 |
| Entries with saved homes | 244 |
| Saved pinned homes | 11 |
| Explicitly archived folders | 17 |
| Activity | 1,618 intervals across 21–22 October |
| Routing rules / tracker grouping rules | 0 / 0 |
| Recovery history / trash | 30 snapshots / 79 removed entries |
| Full backup size | 6,526,670 bytes, about 6.22 MiB |

The organization is already substantial: shared tools plus client folders under LBX LED, CLIENT LED, Convo, and A/B tests. Keeping this hierarchy and adding faster access fits the observed setup better than requiring another reorganization.

| Date | Observed foreground browser time | Visits | Time without a folder label | Visits shorter than 10 seconds |
| --- | --- | --- | --- | --- |
| 21 October | 4 h 45 min | 734 | 91.0% | 481 |
| 22 October | 6 h 2 min | 884 | 90.7% | 570 |

These durations measure recorded foreground browser activity. They do not measure your whole working day, attention, or work completed. Your configured idle threshold is five minutes, which also affects interpretation.

Slack, Gmail, and Claude account for much of the observed activity. On 22 October they contribute approximately 117, 83, and 62 minutes respectively. GitHub contributes about 33 minutes. These shared tools often carry client work without belonging to a client folder.

## Priority 1: make undo useful and preserve redo during navigation

**Confirmed behavior in the export and source.** Of the 30 retained undo snapshots, 26 are labeled `open`, three `closeRemove`, and one `resolve`. They cover only about 52 minutes. Ordinary navigation is consuming almost the entire recovery budget.

In `core/engine.ts:567`, `open` is absent from the history exclusions. The final history block at line 1033 adds a complete snapshot, caps the list at 30, and clears redo. Consequently, switching to an already-open tab after Undo also clears Redo. The export does not prove you personally encountered that sequence; the behavior follows from the implementation.

Recommended change:

- Focusing an already-open tab should update recency without creating a structural undo entry or clearing redo.
- Define reopening a saved tab separately, according to whether it changes durable organization. Do not blindly exempt every possible open operation.
- Record undo only when an intended undoable change actually occurs.
- Prefer labels such as `Move 3 tabs to Geekay` over internal command names.
- After fixing unnecessary entries, consider smaller change records or deduplicated snapshots if measurement still shows a storage problem.

Serialized undo history occupies 5,570,720 bytes: about 85% of this backup. This is evidence of storage overhead, not a measured UI performance failure.

Regression scenarios: rename → switch among live tabs → Undo restores the name; rename → Undo → focus a live tab → Redo remains available; 40 live-tab focus operations do not evict an earlier organizational edit; reopening a saved link preserves its identity and intended recovery behavior.

## Priority 2: stop temporary sign-in pages becoming permanent homes

**Concrete saved-home anomaly; live failure not reproduced.** The pinned `AI Search Preview` entry has a Google Accounts OAuth sign-in URL as its saved home, while its current URL is on the destination application and shows an authentication error. Three other saved homes match login/authentication addresses, although some login pages may be intentional.

`core/engine.ts:321` saves a home automatically when a pinned tab has none. `savePlace` stores the current URL without a sign-in-page distinction. `openTab` at line 424 prefers the saved home when reopening a closed entry. A transient sign-in address can therefore remain the permanent reopening target. The data cannot establish that the extension caused the application's authentication error.

Recommended change:

- Flag likely OAuth callbacks, sign-in intermediates, and error pages when saving a home; offer an editable application address or `Keep this address`.
- Show the saved home clearly beside `Use current page as home`.
- For automatically captured homes only, offer a reviewed replacement after a successful redirect reaches the application.
- Preserve intentionally chosen deep links and never silently replace existing homes with an origin-only URL.

Regression scenarios: pin during a sign-in redirect; close/reopen after login; expired OAuth parameters; an intentional login-page bookmark; a home on one domain that legitimately redirects to another.

## Priority 3: make client attribution independent of tab ownership

**Workflow gap, not evidence of corrupted tracking.** About 91% of recorded time has an empty folder label. All captured workspace labels are Inbox, consistent with the single-workspace setup. The tracker currently derives context from a tab's tree ancestry (`core/engine.ts:210`); it cannot know which client a shared Slack, Gmail, or Claude tab concerns.

Recommended change:

- Add an optional `Working on: [project]` selector that can attribute new activity without moving shared tabs.
- Keep the recorded folder path separate from an explicitly assigned reporting project.
- Offer reviewed historical grouping rules for known client domains, admin site IDs, Jira issues, and conversation addresses. Rules already exist; make them easier to create from observed activity.
- Distinguish `Shared tools / unassigned` from confidently assigned client work.
- Preserve original capture labels and record manual corrections separately, so later folder renames do not silently rewrite history.

Regression scenarios: two clients on the same admin domain remain distinct; Slack remains unassigned without an explicit project choice; moving/renaming a folder does not change the original historical capture; project choices survive panel closure according to a clearly defined lifetime.

## Priority 4: improve recap language, freshness, and evidence

**Confirmed language mismatch.** Your UI language is English, but `core/activity-service.ts:403` explicitly asks Gemini for Ukrainian. Both saved recaps are Ukrainian. Use the selected interface language by default, with a separate recap-language override if desired.

**Confirmed partial-day coverage, freshness improvement needed.** Approximately 92 additional minutes of activity on 21 October were recorded after that day's recap was generated. A timestamp is already displayed, but the saved summary stores no input coverage watermark or digest. Generation time is also not necessarily the precise preview cutoff.

Store the input cutoff, included duration/visit count, chosen language, and a stable input digest. Display `Recap covers activity through …` and `New activity since recap`, with regeneration available. Include a schema/model version so old results remain interpretable.

**Evidence limitation in switching advice.** `activitySummaryPayload` sends totals, visit count, project labels, and aggregated links. It does not send chronological transitions or focus-block statistics. The prompt nevertheless asks about switching. Provide calculated metrics if switching analysis is desired, and distinguish navigation inside one project from a context change. Avoid inferring completed development/reviews from visited GitHub titles alone.

Regression scenarios: EN/UA/PL prompts follow the chosen language; activity added during or after generation marks the saved result as partial; changing report rules/language detects an obsolete recap; a visited pull request is not presented as proof a review was completed.

## Priority 5: make exports suitable for sharing and diagnosis

**Confirmed sensitive export content.** This file includes a Gemini API key and full browsing URLs. `components/FullBackupControls.tsx:38` initializes key inclusion to true. Tracker settings are full-address recording, unlimited retention, no excluded domains, and privacy review not yet acknowledged. Existing settings are deliberately preserved by migration; this is not evidence of an opt-in bypass.

Recommended change:

- Keep a full-fidelity private backup for recovery, with credentials excluded by default and explicit inclusion when needed.
- Add a separate `Share diagnostics` export with no credentials, no raw URLs/titles/notes, and sanitized identifiers plus useful counts/version information.
- If a sharing mode includes library content, inspect snapshots, undo/redo, trash, and recaps as well as the current tree; old copies can contain sensitive data too.
- Explain recording detail and retention choices in plain language without silently changing existing preferences.

Regression scenarios: credential text is absent throughout the diagnostic artifact; old history/trash do not reintroduce removed sensitive data; full backups still round-trip faithfully; excluding a key preserves the destination key according to the current restore contract.

## Priority 6: reduce navigation noise and make existing cleanup easier to discover

1,051 of 1,618 visits are shorter than ten seconds, including 442 shorter than two seconds. They account for about 54 minutes altogether. These are not necessarily tracker bugs: redirects, quick checks, and real switches can all produce brief visits.

Add an optional compact timeline that visually groups brief adjacent navigation while retaining the raw intervals, total duration, and an expandable detail view. Do not delete short visits or silently merge across idle/focus gaps. Keep communication switching distinct from movement inside a client investigation.

There are 11 exact-address duplicate groups, each with two entries: three open groups and eight saved groups, using the same current-URL versus saved-home distinction as the existing duplicate feature. Ten groups share a parent; one is intentionally potentially cross-project. Existence alone does not prove a bug. Surface the existing duplicate review with its protections; do not auto-delete them or remove query parameters to force matches.

There are also two pairs of same-parent folder names when compared case-insensitively: Multilek and Supersportowy. Offer `A folder with this name already exists` and a reviewed merge operation that preserves tabs, homes, statuses, pins, archive flags, and child order. Preserve the ability to create intentional duplicates.

Add a small `Recent projects` or `Resume project` section above the existing tree. Reuse the manual hierarchy, show open/saved counts, and reveal or focus an existing tab before offering to open another. This is a product suggestion based on 55 folders and frequent navigation, not a demonstrated failure of current search.

## Verification and boundaries

- The actual supplied file passes the current `parseFullBackup` validator, including its library, snapshot, and reference checks.
- Additional analysis found no current-tree duplicate IDs, orphaned parent references, or cycles; no duplicate activity IDs, non-positive intervals, or overlapping foreground intervals on either day.
- All 150 existing unit tests pass across 15 test files.
- `npx tsc --noEmit` passes.
- The standalone parser check emitted a Vite dependency-scan warning about app aliases; the backup validator itself completed successfully. The normal TypeScript check passed afterward.
- The supplied undo history contains the latest 30 operations, not a complete two-day interaction log. It cannot establish earlier losses or every user action.
- No production source or installed extension was changed. No backup was restored into your browser. Live Chrome interaction, authentication reopening, physical sleep/idle behavior, AI provider responses, and rendering were not tested in this review.

Recommended implementation order: fix undo/redo navigation behavior, address temporary saved homes, align recap language and coverage, improve export defaults, then add explicit project attribution and compact navigation views. Each change should include the corresponding regression scenarios; passing tests reduces known risks without proving the extension is bug-free.
