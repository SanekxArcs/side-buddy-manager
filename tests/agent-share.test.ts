import { describe, expect, it, vi } from 'vitest';
import {
  AGENT_SHARE,
  AGENT_SHARE_STATUS,
  AgentShare,
  agentDays,
  chunkDays,
  type ActivityData,
  type AgentDay,
} from '../core/agent-share';
import { DEFAULT_TRACKER, type ActivityInterval } from '../core/activity';
// @ts-expect-error plain ESM script without types
import { blocks, duration, resolveDay, workdayLines } from '../agent-bridge/mcp.mjs';
import { parseWorkdayStore } from '../core/workday';

const at = (h: number, m = 0) => new Date(2026, 11, 2, h, m).getTime();
const workdays = () =>
  parseWorkdayStore({
    version: 1,
    days: {
      '2026-12-02': {
        day: '2026-12-02',
        sessions: [{ start: at(8), end: at(17, 30) }],
        rests: [{ id: 'l', type: 'lunch', planned: 30, intervals: [{ start: at(12), end: at(12, 30) }], done: true }],
        plan: { work: 480, lunch: 30, breaks: 45 },
        projects: { Acme: 3_600_000 },
      },
    },
    marks: { '2026-11-20': 'vacation' },
  });

const NOW = new Date(2026, 11, 3, 12, 0).getTime();
const row = (id: string, day: string, start: number, ms: number, domain = 'example.com'): ActivityInterval => ({
  id,
  visitId: id,
  day,
  start,
  end: start + ms,
  timezone: 'Europe/Warsaw',
  tabId: 1,
  url: `https://${domain}/page?q=1`,
  title: 'Page ' + id,
  domain,
  workspace: 'Work',
  folder: 'Docs',
});

function setup(data: ActivityData, held: Record<string, string> = {}) {
  const stored: Record<string, unknown> = { [AGENT_SHARE]: { enabled: true } };
  const api = {
    storage: {
      local: {
        get: async (key: string) => (key in stored ? { [key]: stored[key] } : {}),
        set: async (next: Record<string, unknown>) => void Object.assign(stored, next),
      },
      onChanged: { addListener: () => {} },
    },
    alarms: { create: vi.fn(), clear: vi.fn(), get: vi.fn(), onAlarm: { addListener: () => {} } },
    permissions: { contains: async () => true },
  };
  const sent: { type: string; files?: AgentDay[]; days?: string[] }[] = [];
  const send = vi.fn(async (message: (typeof sent)[number]) => {
    sent.push(message);
    if (message.type === 'hello') return { ok: true, dir: 'C:/data', days: held };
    return { ok: true };
  });
  const read = vi.fn(async () => data);
  const share = new AgentShare(read, api as never, send as never, () => NOW);
  return { share, sent, stored, read };
}

describe('agentDays', () => {
  it('groups by day, applies exclusions and address detail, and keeps the recap', () => {
    const days = agentDays(
      [row('b', '2026-12-03', 2000, 60000), row('a', '2026-12-02', 1000, 30000), row('x', '2026-12-03', 3000, 5000, 'secret.com')],
      [{ day: '2026-12-02', generatedAt: 1, model: 'm', summary: 'Wrote docs', highlights: [], suggestions: [], inputDigest: 'd' }],
      { ...DEFAULT_TRACKER, excludedDomains: ['secret.com'] },
    );
    expect(days.map((d) => d.day)).toEqual(['2026-12-02', '2026-12-03']);
    expect(days[1]!.intervals).toHaveLength(1);
    expect(days[1]!.intervals[0]!.url).toBe('https://example.com/page');
    expect(days[1]!.totalMs).toBe(60000);
    expect(days[0]!.summary?.summary).toBe('Wrote docs');
    expect(days[0]!.summary).not.toHaveProperty('inputDigest');
  });
  it('adds the work day, also for days without browser activity', () => {
    const days = agentDays([row('b', '2026-12-03', 2000, 60000)], [], DEFAULT_TRACKER, { store: workdays(), now: NOW });
    expect(days.map((d) => d.day)).toEqual(['2026-11-20', '2026-12-02', '2026-12-03']);
    expect(days[2]!.workday).toBeUndefined();
    expect(days[0]!.workday).toMatchObject({ mark: 'vacation', open: false, workedMs: 0, sessions: [] });
    const w = days[1]!.workday!;
    expect(w).toMatchObject({ start: at(8), end: at(17, 30), open: false, lunchMs: 1_800_000, projects: { Acme: 3_600_000 } });
    expect(w.workedMs).toBe(9 * 3_600_000);
    expect(w.overtimeMs).toBe(5_400_000);
    expect(w.rests).toEqual([{ type: 'lunch', start: at(12), end: at(12, 30) }]);
    // A partial sync leaves older work days alone.
    const recent = agentDays([], [], DEFAULT_TRACKER, { store: workdays(), now: NOW, fromDay: '2026-12-02' });
    expect(recent.map((d) => d.day)).toEqual(['2026-12-02']);
  });
  it('splits large uploads into several messages', () => {
    const file = { day: '2026-12-01', pad: 'x'.repeat(100) } as unknown as AgentDay;
    expect(chunkDays([file, file, file], 250)).toHaveLength(3);
    expect(chunkDays([file, file, file], 10000)).toHaveLength(1);
  });
});

describe('AgentShare', () => {
  const data: ActivityData = {
    settings: DEFAULT_TRACKER,
    rules: [],
    intervals: [row('a', '2026-12-02', 1000, 30000), row('b', '2026-12-03', 2000, 60000)],
    summaries: [],
  };
  it('sends every day on the first sync, then nothing until a day changes', async () => {
    const x = setup(data);
    await x.share.sync();
    expect(x.sent.map((m) => m.type)).toEqual(['hello', 'put', 'keep']);
    expect(x.sent[1]!.files!.map((f) => f.day)).toEqual(['2026-12-02', '2026-12-03']);
    expect(x.sent[2]!.days).toEqual(['2026-12-02', '2026-12-03']);
    expect(x.stored[AGENT_SHARE_STATUS]).toMatchObject({ at: NOW, days: 2, dir: 'C:/data' });
    x.sent.length = 0;
    await x.share.sync();
    expect(x.sent).toEqual([]);
    // Later syncs read only yesterday and today.
    expect(x.read).toHaveBeenLastCalledWith('2026-12-02');
  });
  it('skips days the bridge already has', async () => {
    const first = setup(data);
    await first.share.sync();
    const held = Object.fromEntries(first.sent[1]!.files!.map((f) => [f.day, f.hash]));
    const x = setup(data, held);
    await x.share.sync();
    expect(x.sent.map((m) => m.type)).toEqual(['hello', 'keep']);
  });
  it('reports a missing bridge and asks again next time', async () => {
    const x = setup(data);
    (x.share as unknown as { send: () => Promise<never> }).send = async () => {
      throw Error('Specified native messaging host not found.');
    };
    const status = await x.share.sync();
    expect(status.error).toMatch(/not installed/);
  });
});

describe('MCP helpers', () => {
  it('resolves relative dates', () => {
    expect(resolveDay('today', '2026-12-03')).toBe('2026-12-03');
    expect(resolveDay('yesterday', '2026-12-03')).toBe('2026-12-02');
    expect(resolveDay('-7', '2026-12-03')).toBe('2026-11-26');
    expect(resolveDay('monday', '2026-12-03')).toBe('2026-11-30');
    expect(() => resolveDay('soon', '2026-12-03')).toThrow();
  });
  it('merges consecutive visits to one site and formats durations', () => {
    const rows = [
      { domain: 'a.com', start: 0, end: 60000, ms: 60000, title: 'A1' },
      { domain: 'a.com', start: 90000, end: 150000, ms: 60000, title: 'A2' },
      { domain: 'b.com', start: 150000, end: 160000, ms: 10000, title: 'B' },
    ];
    expect(blocks(rows).map((b: { domain: string; ms: number }) => [b.domain, b.ms])).toEqual([
      ['a.com', 120000],
      ['b.com', 10000],
    ]);
    expect(duration(3_900_000)).toBe('1h 05m');
    expect(duration(45_000)).toBe('45s');
  });
  it('describes the work day', () => {
    const [day] = agentDays([], [], DEFAULT_TRACKER, { store: workdays(), now: NOW, fromDay: '2026-12-02' });
    const text = workdayLines({ ...day, timezone: 'Europe/Warsaw' }).join('\n');
    expect(text).toContain('Worked: 9h 00m (lunch 30m, breaks 0s)');
    expect(text).toContain('Overtime: 1h 30m');
    expect(text).toContain('Hours per project: Acme 1h 00m');
    expect(workdayLines({ day: '2026-12-01', intervals: [] })).toEqual([]);
  });
});
