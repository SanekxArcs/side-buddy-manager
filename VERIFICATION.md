# Verification · 0.3.0

Canonical source: C:/Users/Sanekx Arcs/Documents/Repos/personal/tabs-manager.

Run npm run typecheck, npm test, npm run build, npm run test:browser, npm run test:projects, npm run test:ai and npm run test:upgrade. The stalled upgrade case is node tests/upgrade-smoke.mjs --stalled.

AI/search unit coverage validates untrusted plans, foreign/duplicate IDs, stale fingerprints, expired proposals, atomic logical failure, preserved homes/pins, opt-in rules, safe rule scopes, Chrome projection/undo, Unicode/accent/typo ranking, bookmark indexing, literal highlights, JSON request shape and provider errors.

AI browser checks use the actual production bundle with a pregranted-permission fixture manifest and mocked Gemini HTTP responses. All tab/group/bookmark APIs run in real isolated Chromium. There is no real Gemini key or paid request. Native permission prompts, live provider/model quality, OS shortcut handling and the docked side panel in the real user profile are separate manual verification boundaries.

See README.md for full behavior, limits and other browser coverage. Screenshots are saved in screenshots/.
