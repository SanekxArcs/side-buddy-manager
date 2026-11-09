import { expect, it } from 'vitest';
import { activityClipboard } from '../core/activity-clipboard';
import type { ActivityInterval } from '../core/activity';

it('copies only sites and exact time ranges, merging contiguous visits but preserving gaps', () => {
  const start = Date.parse('2026-11-09T08:00:00Z');
  const visit = (from: number, to: number) =>
    ({
      domain: 'example.com',
      day: '2026-11-09',
      timezone: 'Europe/Warsaw',
      start: start + from * 60000,
      end: start + to * 60000,
      url: 'https://example.com/private?token=secret',
      title: 'Private title',
      workspace: 'Private workspace',
    }) as ActivityInterval;
  expect(activityClipboard([visit(10, 15), visit(5, 8), visit(0, 5)])).toBe(
    '2026-11-09 | example.com | 09:00:00–09:08:00 (Europe/Warsaw)\n' +
      '2026-11-09 | example.com | 09:10:00–09:15:00 (Europe/Warsaw)',
  );
  expect(activityClipboard([])).toBe('');
});
