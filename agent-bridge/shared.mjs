// Shared by the native host and the MCP server. Node built-ins only: both run from
// ~/.side-buddy/agent-bridge without node_modules.
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Override with SIDE_BUDDY_DATA_DIR (tests, or a different disk). */
export const DATA_DIR = process.env.SIDE_BUDDY_DATA_DIR || join(homedir(), '.side-buddy', 'activity');
export const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.json$/;
export const HOST_NAME = 'com.sidebuddy.agent_bridge';
export const BRIDGE_VERSION = 1;
