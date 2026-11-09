import type { ActivityInterval } from './activity';

/** Plain text for a daily work log. Never bridge idle gaps or include page metadata. */
export function activityClipboard(intervals: ActivityInterval[]): string {
  const visits: Pick<ActivityInterval, 'domain' | 'day' | 'timezone' | 'start' | 'end'>[] = [];
  for (const row of [...intervals].sort((a, b) => a.start - b.start)) {
    if (!row.domain || row.end <= row.start) continue;
    const previous = visits.at(-1);
    if (
      previous &&
      previous.domain === row.domain &&
      previous.day === row.day &&
      previous.timezone === row.timezone &&
      row.start <= previous.end
    ) {
      previous.end = Math.max(previous.end, row.end);
    } else {
      visits.push({
        domain: row.domain,
        day: row.day,
        timezone: row.timezone,
        start: row.start,
        end: row.end,
      });
    }
  }
  return visits
    .map((visit) => {
      const clock = new Intl.DateTimeFormat('en-GB', {
        timeZone: visit.timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      return `${visit.day} | ${visit.domain} | ${clock.format(visit.start)}–${clock.format(visit.end)} (${visit.timezone})`;
    })
    .join('\n');
}
