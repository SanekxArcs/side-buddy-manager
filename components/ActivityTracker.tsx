import { t, errorText, readLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  ClipboardCopy,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from './ui/button';
import { Pill } from './motion';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';
import { useActivity, type TrackerView } from '../lib/use-activity';
import {
  ALL_LINKS,
  activityTotals,
  formatActivity,
  localDay,
  shiftDay,
  validDay,
  type ActivitySummaryPreview,
  type ActivityRule,
  type ActivityInterval,
  UNGROUPED,
  UNMATCHED,
} from '../core/activity';
import { cn } from '../lib/utils';
import { compactActivity } from '../core/activity-review';
import { ActivityMap } from './ActivityMap';
import { activityClipboard } from '../core/activity-clipboard';
type Action = (command: Record<string, unknown>) => Promise<unknown>;
/** The optional webNavigation permission tells typed, searched, bookmarked and back moves apart. */
function DetailedPaths() {
  const query = { permissions: ['webNavigation'] as chrome.runtime.ManifestPermission[] };
  const [granted, setGranted] = useState<boolean>();
  useEffect(() => {
    void chrome.permissions.contains(query).then(setGranted);
  }, []);
  if (granted === undefined) return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-md bg-muted/50 p-2 text-[11px]">
      <p className="text-muted-foreground">
        {granted
          ? t(
              'Detailed paths are on: typed addresses, searches, bookmarks and Back are told apart.',
            )
          : t(
              'Allow navigation details to tell typed addresses, searches, bookmarks and Back apart from links.',
            )}
      </p>
      <Switch
        aria-label={t('Detailed paths')}
        checked={granted}
        onCheckedChange={async (on) => {
          const ok = on
            ? await chrome.permissions.request(query)
            : !(await chrome.permissions.remove(query));
          setGranted(ok);
        }}
      />
    </div>
  );
}
function Preferences({
  data,
  act,
  busy,
  onWorkBuddy,
}: {
  data: TrackerView;
  act: Action;
  busy: boolean;
  /** Opens the Work Buddy settings, which send this recorded time to the app. */
  onWorkBuddy?: () => void;
}) {
  const [domains, setDomains] = useState(data.settings.excludedDomains.join('\n'));
  const [confirmClear, setConfirmClear] = useState(false);
  const save = (patch: Partial<TrackerView['settings']>) =>
    act({
      type: 'trackerSettings',
      settings: { ...data.settings, ...patch, privacyReviewed: true },
    });
  useEffect(
    () => setDomains(data.settings.excludedDomains.join('\n')),
    [data.settings.excludedDomains.join('\n')],
  );
  return (
    <section aria-label={t('Tracker preferences')} className="space-y-3 text-xs">
      <p className="text-[11px] text-muted-foreground">
        {t('Recorded time stays in this browser until you send it somewhere.')}
      </p>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="activity-enabled">{t('Automatic tracking')}</label>
        <Switch
          id="activity-enabled"
          checked={data.settings.enabled}
          disabled={busy}
          onCheckedChange={(enabled) => void save({ enabled })}
        />
      </div>
      <div className="flex items-start justify-between gap-3">
        <label htmlFor="activity-paths" className="space-y-0.5">
          <span className="block">{t('Record paths between pages')}</span>
          <span className="block text-[10px] text-muted-foreground">
            {t('Which page led to which, for the Map. Stays in this browser.')}
          </span>
        </label>
        <Switch
          id="activity-paths"
          checked={data.settings.recordPaths}
          disabled={busy}
          onCheckedChange={(recordPaths) => void save({ recordPaths })}
        />
      </div>
      <div className="flex items-start justify-between gap-3">
        <label htmlFor="activity-background" className="space-y-0.5">
          <span className="block">{t('Record background tabs')}</span>
          <span className="block text-[10px] text-muted-foreground">
            {t(
              'Tabs playing sound, or showing in another window, while you work elsewhere. Kept apart from focused time.',
            )}
          </span>
        </label>
        <Switch
          id="activity-background"
          checked={data.settings.recordBackground}
          disabled={busy}
          onCheckedChange={(recordBackground) => void save({ recordBackground })}
        />
      </div>
      {data.settings.recordPaths && <DetailedPaths />}
      <div className="space-y-1">
        <label htmlFor="activity-idle">{t('Pause when idle after')}</label>
        <Select
          value={String(data.settings.idleSeconds)}
          disabled={busy}
          onValueChange={(value) =>
            void act({
              type: 'trackerSettings',
              settings: { ...data.settings, idleSeconds: Number(value) },
            })
          }
        >
          <SelectTrigger
            id="activity-idle"
            aria-label={t('Tracker idle timeout')}
            className="compact-select w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[
              [30, '30 seconds'],
              [60, '1 minute'],
              [120, '2 minutes'],
              [300, '5 minutes'],
            ].map(([value, name]) => (
              <SelectItem key={value} value={String(value)}>
                {t(String(name))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {!data.settings.privacyReviewed && (
        <div role="status" className="space-y-2 rounded-md border p-2 text-[11px]">
          <p>
            {t(
              'Choose what to record. New installations start paused. Existing recording choices are preserved until you change them.',
            )}
          </p>
          <Button size="xs" variant="outline" disabled={busy} onClick={() => void save({})}>
            {t('Keep these privacy settings')}
          </Button>
        </div>
      )}
      <label className="block space-y-1">
        {t('Recorded address detail')}
        <Select
          value={data.settings.urlMode}
          disabled={busy}
          onValueChange={(urlMode) =>
            void save({ urlMode: urlMode as TrackerView['settings']['urlMode'] })
          }
        >
          <SelectTrigger
            aria-label={t('Recorded address detail')}
            className="compact-select w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="domain">{t('Domain only')}</SelectItem>
            <SelectItem value="clean">{t('Address without query or fragment')}</SelectItem>
            <SelectItem value="full">{t('Full address')}</SelectItem>
          </SelectContent>
        </Select>
      </label>
      <label className="block space-y-1">
        {t('Keep activity for')}
        <Select
          value={String(data.settings.retentionDays)}
          disabled={busy}
          onValueChange={(v) =>
            void save({ retentionDays: Number(v) as TrackerView['settings']['retentionDays'] })
          }
        >
          <SelectTrigger aria-label={t('Activity retention')} className="compact-select w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">{t('7 days')}</SelectItem>
            <SelectItem value="30">{t('30 days')}</SelectItem>
            <SelectItem value="90">{t('90 days')}</SelectItem>
            <SelectItem value="0">{t('Until I delete it')}</SelectItem>
          </SelectContent>
        </Select>
      </label>
      <details className="text-[11px] text-muted-foreground">
        <summary className="cursor-pointer select-none text-primary">{t('Learn more')}</summary>
        <p className="pt-1 leading-relaxed">
          {t(
            'Shortening retention deletes older activity and summaries immediately. Address detail and exclusions apply to future recording and all new AI recaps; existing history is unchanged.',
          )}
        </p>
      </details>
      <label className="block space-y-1">
        {t('Excluded domains')}
        <textarea
          aria-label={t('Excluded activity domains')}
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
          disabled={busy}
          rows={3}
          placeholder={'bank.example\nprivate.example'}
          className="w-full rounded-md border bg-transparent p-2 text-xs"
        />
      </label>
      <Button
        size="xs"
        variant="outline"
        disabled={busy}
        onClick={() => void save({ excludedDomains: domains.split(/[\s,]+/).filter(Boolean) })}
      >
        {t('Save domain exclusions')}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Subdomains are excluded too. Domain-only mode also replaces page titles with the domain. Workspace and folder labels are still recorded.',
        )}
      </p>
      <details className="rounded-md border px-2 py-1.5 text-[11px] text-muted-foreground">
        <summary className="cursor-pointer select-none font-medium text-foreground">
          {t('What is recorded')}
        </summary>
        <p className="pt-1.5 leading-relaxed">
          {t(
            'Only the active HTTP(S) tab in the focused Chrome window counts. Background tabs, incognito, other apps, idle and locked time are left out.',
          )}
        </p>
        <p className="pt-1.5 leading-relaxed">
          {t(
            'Time is checkpointed every minute; unobserved sleep/restart gaps are skipped. No history is imported from Chrome. Full addresses may contain sensitive information.',
          )}
        </p>
      </details>
      {confirmClear ? (
        <div className="space-y-2 rounded-md border p-2">
          <p>{t('Delete all activity and AI recaps? Recording can continue if enabled.')}</p>
          <div className="flex flex-wrap gap-1">
            <Button
              size="xs"
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                if (await act({ type: 'trackerDeleteAll' })) setConfirmClear(false);
              }}
            >
              {t('Delete all activity')}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setConfirmClear(false)}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="xs" variant="outline" disabled={busy} onClick={() => setConfirmClear(true)}>
          {t('Clear all activity…')}
        </Button>
      )}
      {onWorkBuddy && (
        <div className="flex items-center justify-between gap-2 rounded-md border p-2">
          <span className="text-[11px] text-muted-foreground">
            {t('Back this time up to Work Buddy through the cloud, once a day.')}
          </span>
          <Button size="xs" variant="outline" className="shrink-0" onClick={onWorkBuddy}>
            {t('Work Buddy')}
          </Button>
        </div>
      )}
    </section>
  );
}
export function TrackerPreferences({ onWorkBuddy }: { onWorkBuddy?: () => void }) {
  const { data, error, busy, act } = useActivity();
  return (
    <div className="space-y-3">
      {data ? (
        <Preferences data={data} act={act} busy={busy} onWorkBuddy={onWorkBuddy} />
      ) : (
        <p className="text-xs text-muted-foreground">{t('Loading tracker…')}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
function Rules({ rules, act, busy }: { rules: ActivityRule[]; act: Action; busy: boolean }) {
  const [name, setName] = useState(''),
    [kind, setKind] = useState<'domain' | 'url'>('domain'),
    [pattern, setPattern] = useState('');
  return (
    <section aria-label={t('Time grouping rules')} className="space-y-3 text-xs">
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Rules label your time reports, including past days. They do not move tabs. The first enabled match wins; domain matches include subdomains.',
        )}
      </p>
      {rules.map((r, index) => (
        <div key={r.id} className="flex min-w-0 items-center gap-2 rounded-md border p-2">
          <Switch
            aria-label={t('Enable time rule {0}', [r.name])}
            size="sm"
            disabled={busy}
            checked={r.enabled}
            onCheckedChange={(enabled) =>
              void act({
                type: 'trackerRules',
                rules: rules.map((item) => (item.id === r.id ? { ...item, enabled } : item)),
              })
            }
          />
          <span className="min-w-0 flex-1">
            <strong className="block truncate">{r.name}</strong>
            <span className="block truncate text-[10px] text-muted-foreground" title={r.pattern}>
              {t(r.kind === 'domain' ? 'Domain' : 'URL contains')}: {r.pattern}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={busy || index === 0}
            aria-label={t('Move time rule up {0}', [r.name])}
            onClick={() => {
              const next = [...rules];
              [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
              void act({ type: 'trackerRules', rules: next });
            }}
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={busy}
            aria-label={t('Delete time rule {0}', [r.name])}
            onClick={() =>
              void act({ type: 'trackerRules', rules: rules.filter((item) => item.id !== r.id) })
            }
          >
            <Trash2 className="size-3" />
          </Button>
        </div>
      ))}
      <form
        className="space-y-2 rounded-lg border p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || !pattern.trim()) return;
          const result = await act({
            type: 'trackerRules',
            rules: [
              ...rules,
              {
                id: crypto.randomUUID(),
                name: name.trim(),
                kind,
                pattern: pattern.trim().toLowerCase(),
                enabled: true,
              },
            ],
          });
          if (result) {
            setName('');
            setPattern('');
          }
        }}
      >
        <label className="block space-y-1">
          {t('Group name')}
          <Input
            aria-label={t('Time rule group name')}
            className="h-7 text-xs!"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Client work')}
            required
          />
        </label>
        <Select value={kind} onValueChange={(value) => setKind(value as 'domain' | 'url')}>
          <SelectTrigger aria-label={t('Time rule match type')} className="compact-select w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="domain">{t('Domain')}</SelectItem>
            <SelectItem value="url">{t('URL contains')}</SelectItem>
          </SelectContent>
        </Select>
        <label className="block space-y-1">
          {kind === 'domain' ? t('Domain (without https://)') : t('URL text')}
          <Input
            aria-label={t('Time rule pattern')}
            className="h-7 text-xs!"
            value={pattern}
            maxLength={2048}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={kind === 'domain' ? 'github.com' : '/client-project/'}
            required
          />
        </label>
        <Button
          type="submit"
          size="xs"
          disabled={busy || !name.trim() || !pattern.trim() || rules.length >= 200}
        >
          <Plus className="size-3" />
          {t('Add time rule')}
        </Button>
      </form>
    </section>
  );
}
function TrackedURL({ url }: { url: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="min-w-0">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        title={url}
        className={cn(
          'block break-all text-[10px] text-primary hover:underline',
          url.length > 130 && !expanded && 'line-clamp-2',
        )}
      >
        {url}
      </a>
      {url.length > 130 && (
        <button
          className="mt-0.5 text-[10px] text-muted-foreground hover:text-foreground"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('Collapse URL') : t('Show full URL')}
        </button>
      )}
    </div>
  );
}
export function ActivityTracker({ onWorkBuddy }: { onWorkBuddy?: () => void }) {
  const [day, setDay] = useState(() => {
    const saved = localStorage.getItem('nested-tracker-day');
    return saved && validDay(saved) ? saved : localDay();
  });
  const { data, error, busy, act } = useActivity(day);
  const [mode, setMode] = useState('domain'),
    [view, setView] = useState(() =>
      location.hash === '#tracker-map'
        ? 'map'
        : (localStorage.getItem('nested-tracker-view') ?? 'links'),
    ),
    [options, setOptions] = useState(false),
    [rulesOpen, setRulesOpen] = useState(false),
    [limit, setLimit] = useState(100),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [copying, setCopying] = useState(false);
  const [recapPreview, setRecapPreview] = useState<ActivitySummaryPreview>();
  useEffect(() => {
    try {
      localStorage.setItem('nested-tracker-view', view);
    } catch {
      /* only a convenience */
    }
  }, [view]);
  useEffect(() => {
    localStorage.setItem('nested-tracker-day', day);
    setLimit(100);
    setConfirmDelete(false);
    setRecapPreview(undefined);
  }, [day]);
  const rows = data?.rows ?? [],
    total = rows.reduce((sum, r) => sum + r.end - r.start, 0),
    groups = activityTotals(rows, mode, data?.rules ?? []),
    // Fallback names are interface text; real project and rule names are user data.
    groupLabel = (name: string) =>
      (mode === 'project' &&
        name === UNGROUPED &&
        !rows.some((r) => r.project === UNGROUPED || r.workspace === UNGROUPED)) ||
      (mode === 'rules' && name === UNMATCHED && !(data?.rules ?? []).some((r) => r.name === UNMATCHED)) ||
      (mode !== 'domain' && mode !== 'project' && mode !== 'rules' && name === ALL_LINKS)
        ? t(name)
        : name,
    unique = new Set(rows.map((r) => r.url)).size;
  const exportDay = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            format: 'nested-tabs-activity',
            version: 1,
            day,
            exportedAt: new Date().toISOString(),
            rows,
            rules: data?.rules,
            summary: data?.summary,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nested-tabs-activity-${day}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const time = (at: number) =>
    new Date(at).toLocaleTimeString(readLanguage(), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  return (
    <section aria-label={t('Activity tracker')} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 border-b p-2.5">
        <div className="flex min-w-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={busy}
            aria-label={t('Previous activity day')}
            onClick={() => setDay(shiftDay(day, -1))}
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <Input
            type="date"
            disabled={busy}
            aria-label={t('Activity day')}
            value={day}
            onChange={(e) => {
              if (validDay(e.target.value)) setDay(e.target.value);
            }}
            className="h-7 min-w-0 flex-1 px-2 text-xs! [&::-webkit-calendar-picker-indicator]:hidden"
          />
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('Next activity day')}
            disabled={busy || day >= localDay()}
            onClick={() => setDay(shiftDay(day, 1))}
          >
            <ChevronRight className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={busy}
            aria-label={t('Today')}
            title={t('Today')}
            onClick={() => setDay(localDay())}
          >
            <CalendarDays className="size-3.5" />
          </Button>
        </div>
        {data && (
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                data.status === 'Tracking' ? 'bg-primary' : 'bg-muted-foreground',
              )}
            />
            <span className="min-w-0 flex-1 truncate" title={data.current?.url}>
              {t(data.status)}
              {data.current ? ' · ' + data.current.domain : ''}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={busy}
              aria-label={
                data.settings.enabled ? t('Pause activity tracking') : t('Resume activity tracking')
              }
              onClick={() =>
                void act({
                  type: 'trackerSettings',
                  settings: {
                    ...data.settings,
                    enabled: !data.settings.enabled,
                    privacyReviewed: true,
                  },
                })
              }
            >
              {data.settings.enabled ? <Pause className="size-3" /> : <Play className="size-3" />}
            </Button>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <strong
            className="text-lg font-semibold tracking-tight tabular-nums"
            aria-label={t('Total active time')}
          >
            {formatActivity(total)}
          </strong>
          <span className="text-[10px] text-muted-foreground">
            {t('{0} links · {1} visits', [unique, new Set(rows.map((r) => r.visitId)).size])}
          </span>
        </div>
        <div className="flex flex-wrap gap-0.5 rounded-full bg-muted p-0.5">
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={view === 'links'}
            onClick={() => setView('links')}
          >
            {view === 'links' && <Pill id="tracker-view" className="pill-tab-fill" />}
            {t('Links')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={view === 'map'}
            onClick={() => {
              setView('map');
              setOptions(false);
              setRulesOpen(false);
            }}
          >
            {view === 'map' && <Pill id="tracker-view" className="pill-tab-fill" />}
            {t('Map')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={view === 'timeline'}
            onClick={() => setView('timeline')}
          >
            {view === 'timeline' && <Pill id="tracker-view" className="pill-tab-fill" />}
            {t('Timeline')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={view === 'compact'}
            onClick={() => setView('compact')}
          >
            {view === 'compact' && <Pill id="tracker-view" className="pill-tab-fill" />}
            {t('Compact')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={rulesOpen}
            aria-expanded={rulesOpen}
            onClick={() => {
              setRulesOpen(!rulesOpen);
              setOptions(false);
            }}
          >
            {t('Rules')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="pill-tab"
            aria-pressed={options}
            aria-expanded={options}
            aria-label={t('Options')}
            title={t('Options')}
            onClick={() => {
              setOptions(!options);
              setRulesOpen(false);
            }}
          >
            <SlidersHorizontal className="size-3.5" />
          </Button>
        </div>
        {!options && !rulesOpen && view === 'links' && (
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value);
              setLimit(100);
            }}
          >
            <SelectTrigger aria-label={t('Group activity by')} className="compact-select w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="domain">{t('Group by domain')}</SelectItem>
              <SelectItem value="rules">{t('Group by my rules')}</SelectItem>
              <SelectItem value="project">{t('Group by folder')}</SelectItem>
              <SelectItem value="none">{t('All full links')}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto p-2.5">
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 p-2 text-xs text-destructive [overflow-wrap:anywhere]"
          >
            {errorText(error)}
          </p>
        )}
        {!data && !error && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t('Loading day history…')}
          </p>
        )}
        {data &&
          (options ? (
            <>
              <Preferences data={data} act={act} busy={busy} onWorkBuddy={onWorkBuddy} />
              <div className="space-y-2 border-t pt-3">
                <Button variant="outline" size="xs" onClick={exportDay}>
                  <Download className="size-3" />
                  {t('Export this day')}
                </Button>
                <p className="text-[11px] text-muted-foreground">
                  {t('Activity has a separate backup from your tab workspaces.')}
                </p>
                {confirmDelete ? (
                  <div className="rounded-md border border-destructive/30 p-2 text-xs">
                    <p>
                      {t(
                        'Delete all activity and the AI summary for {0}? Tracking continues if enabled.',
                        [day],
                      )}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="xs"
                        variant="destructive"
                        disabled={busy}
                        onClick={async () => {
                          if (await act({ type: 'trackerDeleteDay', day })) setConfirmDelete(false);
                        }}
                      >
                        {t('Delete day')}
                      </Button>
                      <Button variant="ghost" size="xs" onClick={() => setConfirmDelete(false)}>
                        {t('Cancel')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="text-destructive"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="size-3" />
                    {t('Clear this day')}
                  </Button>
                )}
              </div>
            </>
          ) : rulesOpen ? (
            <Rules rules={data.rules} act={act} busy={busy} />
          ) : (
            <>
              {data.days.length > 0 && (
                <Select
                  value={data.days.includes(day) ? day : ''}
                  onValueChange={(value) => {
                    if (validDay(value)) setDay(value);
                  }}
                >
                  <SelectTrigger
                    aria-label={t('Saved activity days')}
                    className="compact-select w-full"
                  >
                    <SelectValue placeholder={t('Browse saved days')} />
                  </SelectTrigger>
                  <SelectContent>
                    {data.days.map((date) => (
                      <SelectItem key={date} value={date}>
                        {date}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {!rows.length ? (
                <div className="space-y-2 py-10 text-center text-muted-foreground">
                  <Clock3 className="mx-auto size-6 stroke-1" />
                  <p className="text-xs">{t('No recorded activity for this day.')}</p>
                  <p className="text-[11px]">
                    {t('Tracking starts with this update. Browse a web page in Chrome to begin.')}
                  </p>
                </div>
              ) : view === 'map' ? (
                <ActivityMap
                  day={day}
                  rows={rows}
                  hops={data.hops}
                  ambient={data.ambient}
                  recordPaths={data.settings.recordPaths}
                  onOptions={() => setOptions(true)}
                />
              ) : view === 'compact' ? (
                <div className="space-y-1" aria-label={t('Compact timeline')}>
                  {compactActivity(rows)
                    .slice(0, limit)
                    .map((group) => (
                      <details key={group[0]!.id} className="rounded border p-2 text-[10px]">
                        <summary className="cursor-pointer break-words">
                          {time(group[0]!.start)} · {group[0]!.domain} ·{' '}
                          {t('{0} visits', [group.length])} ·{' '}
                          {formatActivity(group.reduce((sum, r) => sum + r.end - r.start, 0))}
                        </summary>
                        {group.map((r) => (
                          <article key={r.id} className="mt-2 min-w-0 border-t pt-1">
                            <p className="break-words">
                              {time(r.start)} — {time(r.end)} · {r.title}
                            </p>
                            <TrackedURL url={r.url} />
                          </article>
                        ))}
                      </details>
                    ))}
                </div>
              ) : view === 'timeline' ? (
                <div className="space-y-2">
                  {[...rows]
                    .reverse()
                    .slice(0, limit)
                    .map((r) => (
                      <article key={r.id} className="min-w-0 rounded-lg border p-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span>
                            {time(r.start)} – {time(r.end)}
                          </span>
                          <strong className="shrink-0 text-foreground">
                            {formatActivity(r.end - r.start)}
                          </strong>
                        </div>
                        <h3 className="mt-1 truncate text-xs" title={r.title}>
                          {r.title}
                        </h3>
                        <TrackedURL url={r.url} />
                        <p
                          className="mt-1 truncate text-[10px] text-muted-foreground"
                          title={r.workspace + ' / ' + r.folder}
                        >
                          {r.workspace}
                          {r.folder ? ' / ' + r.folder : ''}
                        </p>
                      </article>
                    ))}
                </div>
              ) : (
                groups.slice(0, limit).map((g) => (
                  <details
                    key={`${day}:${mode}:${g.name}`}
                    className="group/time min-w-0 overflow-hidden rounded-lg border"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-2 bg-muted/40 p-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <ChevronRight className="size-3 shrink-0 text-muted-foreground transition-transform group-open/time:rotate-90" />
                        <span className="truncate font-medium" title={groupLabel(g.name)}>
                          {groupLabel(g.name)}
                        </span>
                      </span>
                      <strong className="shrink-0 text-[11px] tabular-nums">
                        {formatActivity(g.ms)}
                      </strong>
                    </summary>
                    <div className="h-0.5 bg-muted">
                      <div
                        className="h-full bg-primary/60"
                        style={{ width: Math.max(1, (g.ms / total) * 100) + '%' }}
                      />
                    </div>
                    <div className="divide-y">
                      {g.links.slice(0, limit).map((l) => (
                        <article key={l.url} className="min-w-0 space-y-1 p-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="min-w-0 flex-1 truncate text-[11px]" title={l.title}>
                              {l.title}
                            </h3>
                            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                              {formatActivity(l.ms)}
                            </span>
                          </div>
                          <TrackedURL url={l.url} />
                          <p
                            className="truncate text-[10px] text-muted-foreground"
                            title={l.workspace + ' / ' + l.folder}
                          >
                            {t('{0} visits · {1}', [
                              l.visits,
                              l.workspace + (l.folder ? ' / ' + l.folder : ''),
                            ])}
                          </p>
                        </article>
                      ))}
                    </div>
                  </details>
                ))
              )}
              {(rows.length > limit ||
                groups.some((g) => g.links.length > limit) ||
                groups.length > limit) && (
                <Button variant="outline" size="xs" onClick={() => setLimit(limit + 100)}>
                  {t('Show more activity')}
                </Button>
              )}
              <section aria-label={t('AI activity summary')} className="tracker-card space-y-2">
                <h3 className="text-xs font-medium">{t('Day recap')}</h3>
                <Button
                  variant="outline"
                  size="xs"
                  className="h-7 w-full"
                  disabled={busy || copying}
                  onClick={async () => {
                    setCopying(true);
                    setCopyStatus('');
                    try {
                      const history = (await act({ type: 'trackerExportTodayClaude' })) as
                        | { intervals: ActivityInterval[] }
                        | undefined;
                      if (!history) return;
                      const text = activityClipboard(history.intervals);
                      if (!text) {
                        setCopyStatus(t('No activity recorded today.'));
                        return;
                      }
                      await navigator.clipboard.writeText(text);
                      setCopyStatus(t('Today’s activity copied.'));
                    } catch {
                      setCopyStatus(t('Could not copy. Please try again.'));
                    } finally {
                      setCopying(false);
                    }
                  }}
                >
                  <ClipboardCopy data-icon="inline-start" />
                  {t('Copy to clipboard')}
                </Button>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {t(
                    'Copies today’s sites and visit time ranges as plain text for Claude. Includes the current visit. No page titles, full URLs, settings or AI recaps.',
                  )}
                </p>
                {copyStatus && (
                  <p role="status" className="text-[11px] text-muted-foreground">
                    {copyStatus}
                  </p>
                )}
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {t(
                    'Only on request: send this day’s addresses at your chosen privacy level, titles, durations, project/folder labels and time rules to your configured Gemini model. Excluded domains are omitted. No page content is read.',
                  )}
                </p>
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={busy || !rows.length}
                  onClick={async () => {
                    const preview = await act({ type: 'trackerSummaryPreview', day });
                    if (preview) setRecapPreview(preview as ActivitySummaryPreview);
                  }}
                >
                  <Sparkles className="size-3" />
                  {busy
                    ? t('Working…')
                    : data.summary
                      ? t('Regenerate day summary')
                      : t('Summarize day with AI')}
                </Button>
                {recapPreview && recapPreview.day === day && (
                  <div
                    className="space-y-2 rounded-md border p-2"
                    aria-label={t('AI recap data preview')}
                  >
                    <p className="text-[11px]">
                      {t(
                        'Review exactly what will be sent to Google Gemini. This preview expires after 5 minutes. Excluded domains and address privacy are already applied.',
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {t('{0} links · {1} omitted · {2}', [
                        recapPreview.payload.links.length,
                        recapPreview.payload.omitted,
                        formatActivity(recapPreview.payload.totalMs),
                      ])}
                    </p>
                    <details>
                      <summary className="cursor-pointer text-xs">
                        {t('View all data to send')}
                      </summary>
                      <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all text-[10px]">
                        {JSON.stringify(recapPreview.payload, null, 2)}
                      </pre>
                    </details>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="xs"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await act({ type: 'trackerSummary', day, previewId: recapPreview.id })
                          )
                            setRecapPreview(undefined);
                        }}
                      >
                        {t('Send recap to Gemini')}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setRecapPreview(undefined)}
                      >
                        {t('Cancel')}
                      </Button>
                    </div>
                  </div>
                )}
                {data.summary && (
                  <p className="text-[11px] text-muted-foreground">
                    {data.summary.inputThrough
                      ? t('Recap covers activity through {0}', [
                          new Date(data.summary.inputThrough).toLocaleString(readLanguage()),
                        ])
                      : t('Coverage unknown for this older recap.')}
                    {data.summaryStale && (
                      <strong className="block text-warning">
                        {t('New activity or settings changes · regenerate recap')}
                      </strong>
                    )}
                  </p>
                )}
                {data.summary && (
                  <div className="space-y-2 text-[11px] leading-relaxed [overflow-wrap:anywhere]">
                    <p className="whitespace-pre-wrap">{data.summary.summary}</p>
                    {data.summary.highlights.length > 0 && (
                      <ul className="list-disc space-y-1 pl-4">
                        {data.summary.highlights.map((text, index) => (
                          <li key={index}>{text}</li>
                        ))}
                      </ul>
                    )}
                    {data.summary.suggestions.length > 0 && (
                      <div>
                        <h4 className="font-medium">{t('Suggestions')}</h4>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {data.summary.suggestions.map((text, index) => (
                            <li key={index}>{text}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(data.summary.generatedAt).toLocaleString(readLanguage())} ·{' '}
                      {data.summary.model}
                    </p>
                  </div>
                )}
              </section>
            </>
          ))}
      </div>
    </section>
  );
}
