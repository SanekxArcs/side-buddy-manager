# Side Buddy agent bridge

Lets AI agents on this computer (Claude Code, Codex, T3 Code, anything that speaks MCP or reads files) see the activity history Side Buddy records, by date.

```
Side Buddy (Chrome) ──native messaging──► host.mjs ──► ~/.side-buddy/activity/YYYY-MM-DD.json
                                                                  ▲
                         Claude Code / Codex / T3 ──MCP (stdio)── mcp.mjs (read only)
```

- **host.mjs**: Chrome native messaging host `com.sidebuddy.agent_bridge`. Chrome starts it when the extension syncs (every minute while "Share with AI agents" is on). It writes one JSON file per day plus `index.json`, and removes days you delete in Side Buddy or that pass the retention period. When the optional work day is used, the day's file also has `workday`: start, end, sessions, lunch and breaks, time worked, overtime, a mark such as vacation and hours per project. Work days are kept as long as Side Buddy keeps them, so they can reach further back than the activity.
- **mcp.mjs**: MCP server `side-buddy-activity` with three read-only tools: `activity_day` (one day: the work day, totals, top sites, projects, saved AI recap, timeline; `view: "raw"` for every interval), `activity_days` (which days exist) and `activity_search` (when was a page open).
- Nothing goes online. Exclusions and address detail from the tracker's Privacy settings apply to the shared copy too.

## Install

From the repository folder (Node.js 18+):

```
node agent-bridge/install.mjs
```

It copies the bridge to `~/.side-buddy/agent-bridge`, registers the native host for the Side Buddy extension it finds in your Chrome profiles (or pass `--extension-id <id>`, shown in Activity → Options → Share with AI agents), and adds the MCP server to Claude Code (user scope) and Codex (`~/.codex/config.toml`). T3 Code uses the same Claude Code and Codex settings. `--no-agents` skips the agent registration.

Then in Side Buddy: Activity → Options → Data → **Share with AI agents**, allow the permission Chrome asks for. Restart agent sessions so they load the new MCP server.

Check without an agent: `node ~/.side-buddy/agent-bridge/mcp.mjs --print today` (or `yesterday`, `monday`, `-3`, `2026-12-01`).

Re-run the installer after updating Side Buddy (it refreshes the copied files) or after removing the Node.js version it was installed with.

## Uninstall

```
node agent-bridge/install.mjs --uninstall
```

The activity files stay in `~/.side-buddy/activity`; delete that folder to remove them.
