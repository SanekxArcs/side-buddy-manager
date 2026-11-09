# Source register

Checked 2026-11-09. Dashboard field limits below also come from the publisher’s current form: detailed description 16,000 characters; single purpose and each permission justification 1,000. Short manifest descriptions are kept within 132 characters. UI layout in the Dashboard can change.

- Listing fields and locale directories: https://developer.chrome.com/docs/webstore/cws-dashboard-listing
- Icon, screenshot and promotional image guidance: https://developer.chrome.com/docs/webstore/images
- Purpose, permission explanations, remote-code and declarations: https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- Local processing is still data handling: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- Limited Use: https://developer.chrome.com/docs/webstore/program-policies/limited-use
- Data handling: https://developer.chrome.com/docs/webstore/program-policies/data-handling
- Reviewer instructions: https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions
- Trader declaration: https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure
- Manifest description: https://developer.chrome.com/docs/extensions/reference/manifest/description

Code evidence is attached to every permission in permissions.json. Privacy-specific implementation: core/activity-service.ts, core/ai.ts, core/workbuddy-sync.ts, core/full-backup-service.ts, lib/bookmarks/automation.ts, lib/bookmarks/settings.ts, lib/bookmarks/gemini.ts, lib/bookmarks/site-check.ts, lib/bookmarks/snapshot-capture.ts, lib/media.ts, lib/media-script.ts.
