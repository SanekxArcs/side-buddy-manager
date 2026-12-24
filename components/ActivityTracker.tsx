import { t, errorText, readLanguage } from '../lib/i18n';
import { cloneElement, useEffect, useId, useState, type ReactElement, type ReactNode } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock3,
  KeyRound,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from './ui/button';
import { ConfirmDelete } from './ConfirmDelete';
import { fadeMask, useEdgeFade } from './edge-fade';
import { Pill } from './motion';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';
import { useActivity, type TrackerView } from '../lib/use-activity';
import { WorkdayView } from './workday/WorkdayView';
import {
  ALL_LINKS,
  activityTotals,
  formatActivity,
  localDay,
  shiftDay,
  validDay,
  type ActivitySummaryPreview,
  type ActivityRule,
  UNGROUPED,
  UNMATCHED,
} from '../core/activity';
import { cn } from '../lib/utils';
import { useKeyMissing } from '../lib/use-key-missing';
import { Callout } from './bookmarks/ui/misc';
import { compactActivity } from '../core/activity-review';
import { ActivityMap } from './ActivityMap';
import { activityClipboard } from '../core/activity-clipboard';
import {
  AGENT_PERMISSION,
  AGENT_SHARE,
  AGENT_SHARE_NOW,
  AGENT_SHARE_STATUS,
  readAgentShare,
  readAgentShareStatus,
} from '../core/agent-share';
type Action = (command: Record<string, unknown>) => Promise<unknown>;

/** One disclosure look for every collapsible row: a chevron that turns, no native marker. */
const SUMMARY =
  'cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden hover:bg-muted/40 focus-visible:-outline-offset-2';
const Chevron = () => (
  <ChevronRight
    aria-hidden
    className="size-3 shrink-0 text-muted-foreground transition-transform group-open/row:rotate-90"
  />
);
const count = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, [n]));
const visits = (n: number) => count(n, '1 visit', '{0} visits');
const links = (n: number) => count(n, '1 link', '{0} links');
const TIME = { hour: 'numeric', minute: '2-digit' } as const;
const clock = (at: number) => new Date(at).toLocaleTimeString(readLanguage(), TIME);
/** "7:44–7:48 PM": the locale decides, and a shared AM/PM is written once. */
const span = (from: number, to: number) =>
  new Intl.DateTimeFormat(readLanguage(), TIME).formatRange(from, to);
const dayName = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString(readLanguage(), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
/** The one heading style for every section in the Tracker. */
const HEADING = 'text-sm font-semibold';
/** Field labels sit under a heading, so they read quieter than it. */
const FIELD = 'block text-[11px] text-muted-foreground';
const HINT = 'text-[10px] text-muted-foreground';
/** After an inline confirm closes, put focus back where the keyboard user was. */
const refocus = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

/** A titled block in Options, so settings read as a few short groups instead of one long pile. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className={HEADING}>{title}</h3>
      {note && <p className="text-[11px] text-muted-foreground">{note}</p>}
      {children}
    </section>
  );
}
/**
 * A setting: its label (and an optional one-line note) on the left, the control on the right.
 * The note describes the control rather than becoming part of its name.
 */
function Row({
  label,
  note,
  htmlFor,
  children,
}: {
  label: string;
  note?: string;
  htmlFor?: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
}) {
  const noteId = useId();
  return (
    <div className="flex items-center justify-between gap-3 px-2.5 py-2">
      <div className="min-w-0 space-y-0.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block">
            {label}
          </label>
        ) : (
          <span className="block">{label}</span>
        )}
        {note && (
          <p id={noteId} className={HINT}>
            {note}
          </p>
        )}
      </div>
      {note ? cloneElement(children, { 'aria-describedby': noteId }) : children}
    </div>
  );
}
/** The optional webNavigation permission tells typed, searched, bookmarked and back moves apart. */
function DetailedPaths() {
  const query = { permissions: ['webNavigation'] as chrome.runtime.ManifestPermission[] };
  const [granted, setGranted] = useState<boolean>();
  useEffect(() => {
    void chrome.permissions.contains(query).then(setGranted);
  }, []);
  if (granted === undefined) return null;
  return (
    <Row
      htmlFor="activity-detailed-paths"
      label={t('Detailed paths')}
      note={t('Tells typed addresses, searches, bookmarks and Back apart from links.')}
    >
      <Switch
        id="activity-detailed-paths"
        checked={granted}
        onCheckedChange={async (on) => {
          const ok = on
            ? await chrome.permissions.request(query)
            : !(await chrome.permissions.remove(query));
          setGranted(ok);
        }}
      />
    </Row>
  );
}
/** A named confirm for the two delete actions, in place of the buttons that asked for it. */
function useLocal<T>(key: string, read: (raw: unknown) => T) {
  const [value, setValue] = useState(() => read(undefined));
  useEffect(() => {
    let live = true;
    const load = () =>
      void chrome.storage.local
        .get(key)
        .then((v) => live && setValue(read(v[key])))
        .catch(() => {});
    load();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && key in changes) load();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, [key]);
  return value;
}
/**
 * Share with AI agents: mirrors activity to files on this computer through the agent bridge,
 * which coding agents (Claude Code, Codex, T3 Code) read with its MCP server.
 */
function AgentShareOption() {
  const enabled = useLocal(AGENT_SHARE, readAgentShare);
  const status = useLocal(AGENT_SHARE_STATUS, readAgentShareStatus);
  const [copied, setCopied] = useState(false);
  const command = `node agent-bridge/install.mjs --extension-id ${chrome.runtime.id}`;
  const toggle = async (on: boolean) => {
    // Chrome asks once; without it the worker can't start the bridge.
    if (on && !(await chrome.permissions.request(AGENT_PERMISSION).catch(() => false))) return;
    await chrome.storage.local.set({ [AGENT_SHARE]: { enabled: on } });
  };
  const time = status.at ? clock(status.at) : undefined;
  return (
    <div>
      <Row
        htmlFor="activity-agent-share"
        label={t('Share with AI agents')}
        note={t(
          'Copies your activity to files on this computer, so Claude Code, Codex and other agents can read it by date. Nothing goes online.',
        )}
      >
        <Switch
          id="activity-agent-share"
          checked={enabled}
          onCheckedChange={(on) => void toggle(on)}
        />
      </Row>
      {enabled && (
        <div className="space-y-1.5 px-2.5 pb-2 text-[11px]">
          <p
            role="status"
            className={cn(
              'leading-snug',
              status.error ? 'text-destructive-text' : 'text-muted-foreground',
            )}
          >
            {status.error
              ? t(status.error)
              : time
                ? t('Last shared at {0} ({1} days). Updates every minute.', [
                    time,
                    status.days ?? 0,
                  ])
                : t('Connecting to the agent bridge…')}
          </p>
          {status.error && status.detail && (
            <p className={cn(HINT, 'break-all font-mono')}>{status.detail}</p>
          )}
          {status.dir && !status.error && (
            <p className={cn(HINT, 'break-all font-mono')}>{status.dir}</p>
          )}
          <p className={HINT}>
            {t('Install the bridge once, from the Side Buddy repository folder:')}
          </p>
          <div className="flex items-center gap-1.5">
            <code
              className="min-w-0 flex-1 truncate rounded bg-muted px-1.5 py-1 font-mono text-[10px]"
              title={command}
            >
              {command}
            </code>
            <Button
              size="xs"
              variant="outline"
              className="h-7 shrink-0"
              onClick={() =>
                void navigator.clipboard.writeText(command).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                })
              }
            >
              {copied ? t('Copied') : t('Copy')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              className="h-7 shrink-0"
              onClick={() => void chrome.storage.local.set({ [AGENT_SHARE_NOW]: Date.now() })}
            >
              {t('Sync now')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
function Preferences({ data, act, busy }: { data: TrackerView; act: Action; busy: boolean }) {
  const [domains, setDomains] = useState(data.settings.excludedDomains.join('\n'));
  const [confirmAll, setConfirmAll] = useState(false);
  const domainsHint = useId();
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
    <section aria-label={t('Tracker preferences')} className="space-y-5 text-xs">
      {!data.settings.privacyReviewed && (
        <div role="status" className="settings-card space-y-2 p-2.5 text-[11px]">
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
      <Group title={t('Recording')}>
        <div className="settings-card">
          <Row htmlFor="activity-enabled" label={t('Record activity')}>
            <Switch
              id="activity-enabled"
              checked={data.settings.enabled}
              disabled={busy}
              onCheckedChange={(enabled) => void save({ enabled })}
            />
          </Row>
          <Row
            htmlFor="activity-paths"
            label={t('Record paths between pages')}
            note={t('Which page led to which, for the Map. Stays in this browser.')}
          >
            <Switch
              id="activity-paths"
              checked={data.settings.recordPaths}
              disabled={busy}
              onCheckedChange={(recordPaths) => void save({ recordPaths })}
            />
          </Row>
          {data.settings.recordPaths && <DetailedPaths />}
          <Row
            htmlFor="activity-background"
            label={t('Record background tabs')}
            note={t(
              'Tabs playing sound, or showing in another window, while you work elsewhere. Kept apart from focused time.',
            )}
          >
            <Switch
              id="activity-background"
              checked={data.settings.recordBackground}
              disabled={busy}
              onCheckedChange={(recordBackground) => void save({ recordBackground })}
            />
          </Row>
          {/* The explanation runs under the whole row: it is too long for the label column. */}
          <div>
            <Row htmlFor="activity-idle" label={t('Pause when idle after')}>
              <Select
                value={String(data.settings.idleSeconds)}
                disabled={busy}
                onValueChange={(value) => void save({ idleSeconds: Number(value) })}
              >
                <SelectTrigger
                  id="activity-idle"
                  aria-describedby="activity-idle-hint"
                  className="compact-select w-40 shrink-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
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
            </Row>
            <p id="activity-idle-hint" className={cn(HINT, '-mt-1 px-2.5 pb-2 leading-snug')}>
              {t(
                'No mouse or keyboard for this long stops the clock, so a page left open while you are away is not counted. It starts again with your next move. A locked screen always pauses. Tabs playing sound still count as background time if that is on.',
              )}
            </p>
          </div>
        </div>
      </Group>
      <Group
        title={t('Privacy')}
        note={t('Recorded time stays in this browser until you send it somewhere.')}
      >
        <div className="settings-card">
          <Row htmlFor="activity-address" label={t('Address detail')}>
            <Select
              value={data.settings.urlMode}
              disabled={busy}
              onValueChange={(urlMode) =>
                void save({ urlMode: urlMode as TrackerView['settings']['urlMode'] })
              }
            >
              <SelectTrigger id="activity-address" className="compact-select w-40 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="domain">{t('Domain only')}</SelectItem>
                <SelectItem value="clean">{t('Without query')}</SelectItem>
                <SelectItem value="full">{t('Full address')}</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row htmlFor="activity-retention" label={t('Keep activity for')}>
            <Select
              value={String(data.settings.retentionDays)}
              disabled={busy}
              onValueChange={(v) =>
                void save({ retentionDays: Number(v) as TrackerView['settings']['retentionDays'] })
              }
            >
              <SelectTrigger id="activity-retention" className="compact-select w-40 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="7">{t('7 days')}</SelectItem>
                <SelectItem value="30">{t('30 days')}</SelectItem>
                <SelectItem value="90">{t('90 days')}</SelectItem>
                <SelectItem value="0">{t('Until I delete it')}</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <div className="space-y-1.5 px-2.5 py-2">
            <label htmlFor="activity-excluded" className="block">
              {t('Excluded domains')}
            </label>
            {/* Saved when the field is left, like every other setting here. */}
            <textarea
              id="activity-excluded"
              aria-describedby={domainsHint}
              value={domains}
              onChange={(e) => setDomains(e.target.value)}
              onBlur={() => {
                const next = domains.split(/[\s,]+/).filter(Boolean);
                if (next.join('\n') !== data.settings.excludedDomains.join('\n'))
                  void save({ excludedDomains: next });
              }}
              disabled={busy}
              rows={3}
              placeholder={'bank.example\nprivate.example'}
              className="w-full resize-none rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 dark:bg-input/20"
            />
            <p id={domainsHint} className={HINT}>
              {t('One per line. Subdomains are excluded too. Saved when you leave the field.')}
            </p>
          </div>
        </div>
        <details className="group/row text-[11px] text-muted-foreground">
          <summary
            className={cn(
              SUMMARY,
              'flex items-center gap-1.5 rounded-md py-1 hover:bg-transparent hover:text-foreground',
            )}
          >
            <Chevron />
            {t('What is recorded')}
          </summary>
          <div className="space-y-1.5 pt-1 pl-[18px] leading-relaxed">
            <p>
              {t(
                'Only the active HTTP(S) tab in the focused Chrome window counts. Background tabs, incognito, other apps, idle and locked time are left out.',
              )}
            </p>
            <p>
              {t(
                'Time is checkpointed every minute; unobserved sleep/restart gaps are skipped. No history is imported from Chrome. Full addresses may contain sensitive information.',
              )}
            </p>
            <p>
              {t(
                'Domain-only mode also replaces page titles with the domain. Workspace and folder labels are still recorded.',
              )}
            </p>
            <p>
              {t(
                'Shortening retention deletes older activity and summaries immediately. Address detail and exclusions apply to future recording and all new AI recaps; existing history is unchanged.',
              )}
            </p>
          </div>
        </details>
      </Group>
      <Group title={t('Data')}>
        <div className="settings-card">
          <AgentShareOption />
          <Row label={t('Delete all activity')} note={t('Every day and every AI recap.')}>
            <Button
              id="tracker-delete-all"
              size="xs"
              variant="outline"
              className="h-7 shrink-0 text-destructive-text"
              disabled={busy || confirmAll}
              aria-label={t('Delete all activity…')}
              onClick={() => setConfirmAll(true)}
            >
              {t('Delete…')}
            </Button>
          </Row>
        </div>
        {confirmAll && (
          <ConfirmDelete
            title={t('Delete all activity and AI recaps?')}
            note={t('Tracking continues if it is on.')}
            action={t('Delete all activity')}
            busy={busy}
            onCancel={() => {
              setConfirmAll(false);
              refocus('tracker-delete-all');
            }}
            onConfirm={async () => {
              if (await act({ type: 'trackerDeleteAll' })) {
                setConfirmAll(false);
                refocus('tracker-delete-all');
              }
            }}
          />
        )}
      </Group>
    </section>
  );
}
export function TrackerPreferences() {
  const { data, error, busy, act } = useActivity();
  return (
    <div className="space-y-3">
      {data ? (
        <Preferences data={data} act={act} busy={busy} />
      ) : (
        <p className="text-xs text-muted-foreground">{t('Loading tracker…')}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive-text">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
function Rules({ rules, act, busy }: { rules: ActivityRule[]; act: Action; busy: boolean }) {
  const [name, setName] = useState(''),
    [kind, setKind] = useState<'domain' | 'url'>('domain'),
    [pattern, setPattern] = useState(''),
    [deleting, setDeleting] = useState<string>();
  const id = useId();
  return (
    <section aria-label={t('Time grouping rules')} className="space-y-3 text-xs">
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Rules label your time by site, past days included. The first match wins. See them in Links → Group by: My rules.',
        )}
      </p>
      {rules.length > 0 && (
        <ul className="settings-card overflow-hidden">
          {rules.map((r, index) =>
            deleting === r.id ? (
              <li key={r.id}>
                <ConfirmDelete
                  className="rounded-none border-0 bg-destructive/5"
                  title={t('Delete “{0}”?', [r.name])}
                  action={t('Delete rule')}
                  busy={busy}
                  onCancel={() => {
                    setDeleting(undefined);
                    refocus(`${id}-delete-${r.id}`);
                  }}
                  onConfirm={async () => {
                    const next = rules[index + 1] ?? rules[index - 1];
                    await act({
                      type: 'trackerRules',
                      rules: rules.filter((item) => item.id !== r.id),
                    });
                    setDeleting(undefined);
                    refocus(next ? `${id}-delete-${next.id}` : `${id}-name`);
                  }}
                />
              </li>
            ) : (
              <li key={r.id} className="flex min-w-0 items-center gap-2 px-2.5 py-1.5">
                <span className={cn('min-w-0 flex-1', !r.enabled && 'text-muted-foreground')}>
                  <span className="block truncate">{r.name}</span>
                  <span className={cn('block truncate', HINT)} title={r.pattern}>
                    {r.kind === 'domain' ? r.pattern : t('Address contains {0}', [r.pattern])}
                  </span>
                </span>
                <span className="flex shrink-0 items-center text-muted-foreground">
                  {/* The first rule has nothing above it; its arrow keeps the column but hides. */}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn(index === 0 && 'invisible')}
                    disabled={busy || index === 0}
                    aria-label={t('Move time rule up {0}', [r.name])}
                    onClick={() => {
                      const next = [...rules];
                      [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                      void act({ type: 'trackerRules', rules: next });
                      // At the top the arrow hides, so keep focus on the same rule.
                      if (index === 1) refocus(`${id}-delete-${r.id}`);
                    }}
                  >
                    <ArrowUp className="size-3" />
                  </Button>
                  <Button
                    id={`${id}-delete-${r.id}`}
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy}
                    aria-label={t('Delete time rule {0}', [r.name])}
                    onClick={() => setDeleting(r.id)}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </span>
                {/* On the right edge, like every switch in Options. */}
                <Switch
                  aria-label={t('Enable time rule {0}', [r.name])}
                  disabled={busy}
                  checked={r.enabled}
                  onCheckedChange={(enabled) =>
                    void act({
                      type: 'trackerRules',
                      rules: rules.map((item) => (item.id === r.id ? { ...item, enabled } : item)),
                    })
                  }
                />
              </li>
            ),
          )}
        </ul>
      )}
      <form
        className="space-y-2"
        aria-labelledby={`${id}-title`}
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
        <h3 id={`${id}-title`} className={HEADING}>
          {t('New rule')}
        </h3>
        <div className="space-y-1">
          <label htmlFor={`${id}-name`} className={FIELD}>
            {t('Name')}
          </label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Deep work')}
            required
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-kind`} className={FIELD}>
            {t('Match')}
          </label>
          <Select value={kind} onValueChange={(value) => setKind(value as 'domain' | 'url')}>
            <SelectTrigger id={`${id}-kind`} className="compact-select w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="domain">{t('Domain')}</SelectItem>
              <SelectItem value="url">{t('Address contains')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-pattern`} className={FIELD}>
            {kind === 'domain' ? t('Domain') : t('Text in the address')}
          </label>
          <Input
            id={`${id}-pattern`}
            aria-describedby={`${id}-hint`}
            value={pattern}
            maxLength={2048}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={kind === 'domain' ? 'github.com' : '/client-project/'}
            required
          />
          <p id={`${id}-hint`} className={HINT}>
            {kind === 'domain'
              ? t('Without https://. Subdomains count too.')
              : t('Matches when the address contains this text.')}
          </p>
        </div>
        <Button type="submit" size="xs" className="h-7" disabled={busy || rules.length >= 200}>
          {t('Add rule')}
        </Button>
      </form>
    </section>
  );
}
// The title is the link, as in Timeline; the address under it is plain text.
function TitleLink({ url, title }: { url: string; title: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={title || url}
      className="min-w-0 flex-1 truncate text-[11px] hover:underline"
    >
      {title || url}
    </a>
  );
}
function TrackedURL({ url }: { url: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="min-w-0">
      <p
        title={url}
        className={cn(
          'text-[10px] break-all text-muted-foreground',
          url.length > 130 && !expanded && 'line-clamp-2',
        )}
      >
        {url}
      </p>
      {url.length > 130 && (
        <button
          type="button"
          aria-expanded={expanded}
          className="mt-0.5 text-[10px] text-muted-foreground hover:text-foreground"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('Collapse URL') : t('Show full URL')}
        </button>
      )}
    </div>
  );
}
type DataView = 'links' | 'map' | 'timeline' | 'compact';
type Panel = 'work' | 'options';
const DATA_VIEWS: DataView[] = ['links', 'map', 'timeline', 'compact'];
export function ActivityTracker({ onAddKey }: { onAddKey: () => void }) {
  const keyMissing = useKeyMissing();
  // A day picked earlier is kept while the panel stays open; a new panel starts on today.
  const [day, setDay] = useState(() => {
    const saved = sessionStorage.getItem('nested-tracker-day');
    return saved && validDay(saved) ? saved : localDay();
  });
  const { data, error, busy, act } = useActivity(day);
  const [mode, setMode] = useState('domain'),
    [view, setView] = useState<DataView>(() => {
      if (location.hash === '#tracker-map') return 'map';
      const saved = localStorage.getItem('nested-tracker-view') as DataView | null;
      return saved && DATA_VIEWS.includes(saved) ? saved : 'links';
    }),
    // Rules and Options sit over the data views; closing them returns to the view underneath.
    [panel, setPanel] = useState<Panel | null>(() =>
      location.hash === '#tracker-work' ? 'work' : null,
    ),
    [limit, setLimit] = useState(100);
  // Only the recap request says "Working…"; other saves leave its label alone.
  const [summarizing, setSummarizing] = useState(false);
  const [recapPreview, setRecapPreview] = useState<ActivitySummaryPreview>();
  const [confirmDay, setConfirmDay] = useState(false),
    [copyStatus, setCopyStatus] = useState('');
  useEffect(() => {
    try {
      localStorage.setItem('nested-tracker-view', view);
    } catch {
      /* only a convenience */
    }
  }, [view]);
  useEffect(() => {
    if (day === localDay()) sessionStorage.removeItem('nested-tracker-day');
    else sessionStorage.setItem('nested-tracker-day', day);
    setLimit(100);
    setRecapPreview(undefined);
    setConfirmDay(false);
    setCopyStatus('');
  }, [day]);
  // Compact is a denser Timeline, so both light the same tab.
  const active = panel ?? (view === 'compact' ? 'timeline' : view);
  const [viewsRef, viewsFade] = useEdgeFade<HTMLDivElement>([]);
  useEffect(() => {
    viewsRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  const today = localDay(),
    isToday = day === today;
  const rows = data?.rows ?? [],
    total = rows.reduce((sum, r) => sum + r.end - r.start, 0),
    groups = activityTotals(rows, mode, data?.rules ?? []),
    // Fallback names are interface text; real project and rule names are user data.
    groupLabel = (name: string) =>
      (mode === 'project' &&
        name === UNGROUPED &&
        !rows.some((r) => r.project === UNGROUPED || r.workspace === UNGROUPED)) ||
      (mode === 'rules' &&
        name === UNMATCHED &&
        !(data?.rules ?? []).some((r) => r.name === UNMATCHED)) ||
      (mode !== 'domain' && mode !== 'project' && mode !== 'rules' && name === ALL_LINKS)
        ? t(name)
        : name,
    unique = new Set(rows.map((r) => r.url)).size,
    visitCount = new Set(rows.map((r) => r.visitId)).size;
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
  /** Sites and visit times only, for pasting into a chat: no titles or full addresses. */
  const copyDay = async () => {
    try {
      await navigator.clipboard.writeText(activityClipboard(rows));
      setCopyStatus(t('Copied {0} as text.', [dayName(day)]));
    } catch {
      setCopyStatus(t('Could not copy. Please try again.'));
    }
  };
  const place = (workspace: string, folder: string) => workspace + (folder ? ' / ' + folder : '');
  const pill = (id: DataView | Panel, label: ReactNode, extra?: object) => (
    <Button
      key={id}
      size="xs"
      variant="ghost"
      className="pill-tab shrink-0 focus-visible:-outline-offset-2"
      aria-pressed={active === id}
      onClick={() => {
        if (id === 'work' || id === 'options') setPanel(panel === id ? null : id);
        else {
          setView(id);
          setPanel(null);
        }
      }}
      {...extra}
    >
      {active === id && <Pill id="tracker-view" />}
      {label}
    </Button>
  );
  return (
    <section aria-label={t('Activity tracker')} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="mx-2 shrink-0 space-y-2 border-b py-2">
        {/* First, so the switcher stays put when Rules or Options hides the day header. */}
        <div className="flex items-center gap-1">
          <div
            ref={viewsRef}
            style={fadeMask(viewsFade)}
            className="scrollbar-none flex min-w-0 scroll-px-8 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5"
          >
            {pill('links', t('Links'))}
            {pill('map', t('Map'))}
            {pill('timeline', t('Timeline'))}
            <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border" />
            {pill('work', t('Work'), { id: 'tracker-pill-work' })}
          </div>
          {/* Outside the strip, so it is in sight at any width. */}
          <span className="ml-auto">
            {pill('options', <SlidersHorizontal className="size-3.5" />, {
              id: 'tracker-pill-options',
              'aria-label': t('Options'),
              title: t('Options'),
            })}
          </span>
        </div>
        {/* Rules and Options hold settings for every day, so the day header steps aside. */}
        {!panel && (
          <>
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
                id="tracker-day"
                type="date"
                disabled={busy}
                aria-label={t('Activity day')}
                value={day}
                max={today}
                onChange={(e) => {
                  if (validDay(e.target.value)) setDay(e.target.value);
                }}
                // The picker icon is hidden for a quiet field; a click still opens the calendar.
                onClick={(e) => e.currentTarget.showPicker?.()}
                className="h-7 w-28 min-w-0 flex-none px-2 text-xs! [&::-webkit-calendar-picker-indicator]:hidden"
              />
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t('Next activity day')}
                disabled={busy || day >= today}
                onClick={() => {
                  const next = shiftDay(day, 1);
                  setDay(next);
                  // On today this arrow disables, so focus moves to the date.
                  if (next >= today) refocus('tracker-day');
                }}
              >
                <ChevronRight className="size-3.5" />
              </Button>
              {/* Today shows the live recording status; other days offer the way back. */}
              {!isToday ? (
                <Button
                  variant="ghost"
                  size="xs"
                  className="ml-auto font-normal text-muted-foreground hover:text-foreground"
                  disabled={busy}
                  onClick={() => {
                    setDay(today);
                    refocus('tracker-day');
                  }}
                >
                  {t('Today')}
                </Button>
              ) : (
                data && (
                  <div className="ml-1 flex min-w-0 flex-1 items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
                    <span
                      aria-hidden
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        data.status === 'Tracking' ? 'bg-primary' : 'bg-muted-foreground',
                      )}
                    />
                    <span
                      className="min-w-0 truncate"
                      title={t(data.status) + (data.current ? ' · ' + data.current.url : '')}
                    >
                      {t(data.status)}
                      {data.current ? ' · ' + data.current.domain : ''}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0"
                      disabled={busy}
                      aria-label={
                        data.settings.enabled
                          ? t('Pause activity tracking')
                          : t('Resume activity tracking')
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
                      {data.settings.enabled ? (
                        <Pause className="size-3" />
                      ) : (
                        <Play className="size-3" />
                      )}
                    </Button>
                  </div>
                )
              )}
            </div>
            {/* An empty day says so in the body; a "0m" headline would only restate it. */}
            {rows.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <strong
                  className="text-lg font-semibold tracking-tight tabular-nums"
                  title={`${links(unique)} · ${visits(visitCount)}`}
                >
                  <span className="sr-only">{t('Total active time')}: </span>
                  {formatActivity(total)}
                </strong>
                {view === 'links' ? (
                  <Select
                    value={mode}
                    onValueChange={(value) => {
                      setMode(value);
                      setLimit(100);
                    }}
                  >
                    <SelectTrigger
                      aria-label={t('Group by')}
                      className="compact-select h-7 w-fit max-w-[60%] gap-1"
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <span className="text-muted-foreground">{t('Group by')}</span>
                        <SelectValue />
                      </span>
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="domain">{t('Domain')}</SelectItem>
                      <SelectItem value="rules">{t('My rules')}</SelectItem>
                      <SelectItem value="project">{t('Folder')}</SelectItem>
                      <SelectItem value="none">{t('Each link')}</SelectItem>
                    </SelectContent>
                  </Select>
                ) : view === 'map' ? (
                  <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {links(unique)} · {visits(visitCount)}
                  </span>
                ) : (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="pill-tab"
                    aria-pressed={view === 'compact'}
                    title={t('Joins repeated visits to one site')}
                    onClick={() => setView(view === 'compact' ? 'timeline' : 'compact')}
                  >
                    {view === 'compact' && <Pill id="tracker-compact" />}
                    {t('Compact')}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
      <div className="relative min-h-0 min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-2 py-2">
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 p-2 text-xs text-destructive-text [overflow-wrap:anywhere]"
          >
            {errorText(error)}
          </p>
        )}
        {!data && !error && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t('Loading day history…')}
          </p>
        )}
        {panel === 'work' && <WorkdayView />}
        {data &&
          panel !== 'work' &&
          (panel === 'options' ? (
            <div className="space-y-5">
              <Preferences data={data} act={act} busy={busy} />
              <div className="space-y-2 border-t pt-3">
                <h3 className="text-xs font-medium">{t('Time grouping rules')}</h3>
                <Rules rules={data.rules} act={act} busy={busy} />
              </div>
            </div>
          ) : !rows.length ? (
            <div className="space-y-1 py-10 text-center text-muted-foreground">
              <Clock3 aria-hidden className="mx-auto mb-2 size-6 stroke-1" />
              <p className="text-xs text-foreground">
                {isToday ? t('Nothing recorded yet today.') : t('Nothing recorded on this day.')}
              </p>
              {isToday && (
                <p className="text-[11px]">
                  {data.settings.enabled
                    ? t('Open a web page and its time shows up here.')
                    : t('Tracking is paused. Press play next to the date to resume.')}
                </p>
              )}
            </div>
          ) : (
            <>
              {view === 'map' ? (
                <ActivityMap
                  day={day}
                  rows={rows}
                  hops={data.hops}
                  ambient={data.ambient}
                  recordPaths={data.settings.recordPaths}
                  onOptions={() => {
                    setPanel('options');
                    refocus('tracker-pill-options');
                  }}
                />
              ) : view === 'compact' ? (
                <ul
                  className="divide-y overflow-hidden rounded-lg border"
                  aria-label={t('Compact timeline')}
                >
                  {compactActivity(rows)
                    .reverse()
                    .slice(0, limit)
                    .map((group) =>
                      group.length === 1 ? (
                        // One visit has nothing to expand: it reads like a Timeline row.
                        <li
                          key={group[0]!.id}
                          className="min-w-0 space-y-0.5 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="min-w-0 flex-1 truncate font-medium">
                              {group[0]!.domain}
                            </span>
                            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                              {formatActivity(group[0]!.end - group[0]!.start)}
                            </span>
                          </div>
                          {/* A domain is never a link; the page title always is. */}
                          <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                            {span(group[0]!.start, group[0]!.end)} ·{' '}
                            <a
                              href={group[0]!.url}
                              target="_blank"
                              rel="noreferrer"
                              title={group[0]!.title || group[0]!.url}
                              className="text-foreground/90 underline decoration-muted-foreground/40 underline-offset-2 hover:text-foreground hover:decoration-foreground"
                            >
                              {group[0]!.title || group[0]!.url}
                            </a>
                          </p>
                        </li>
                      ) : (
                        <li key={group[0]!.id}>
                          <details className="group/row min-w-0">
                            <summary className={cn(SUMMARY, 'block px-2.5 py-1.5 text-xs')}>
                              {/* The chevron follows the name, so domains start on the list inset
                                  and every duration ends on the same right edge. */}
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="flex min-w-0 flex-1 items-center gap-1">
                                  <span className="min-w-0 truncate">
                                    <span className="font-medium">{group[0]!.domain}</span>
                                    <span className="text-muted-foreground">
                                      {' '}
                                      · {visits(group.length)}
                                    </span>
                                  </span>
                                  <Chevron />
                                </span>
                                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                  {formatActivity(
                                    group.reduce((sum, r) => sum + r.end - r.start, 0),
                                  )}
                                </span>
                              </span>
                              <span className="mt-0.5 block text-[10px] text-muted-foreground tabular-nums">
                                {span(group[0]!.start, group.at(-1)!.end)}
                              </span>
                            </summary>
                            <div className="border-t">
                              <ul className="ml-5 divide-y">
                                {group.map((r) => (
                                  <li key={r.id} className="min-w-0 space-y-0.5 py-1.5 pr-2.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <TitleLink url={r.url} title={r.title} />
                                      <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                                        {formatActivity(r.end - r.start)}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground tabular-nums">
                                      {span(r.start, r.end)}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </details>
                        </li>
                      ),
                    )}
                </ul>
              ) : view === 'timeline' ? (
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {[...rows]
                    .reverse()
                    .slice(0, limit)
                    .map((r) => (
                      <li key={r.id} className="min-w-0 space-y-0.5 px-2.5 py-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <a
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            title={r.url}
                            className="min-w-0 flex-1 truncate text-xs hover:underline"
                          >
                            {r.title || r.url}
                          </a>
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                            {formatActivity(r.end - r.start)}
                          </span>
                        </div>
                        <p
                          className="truncate text-[10px] text-muted-foreground tabular-nums"
                          title={place(r.workspace, r.folder)}
                        >
                          {span(r.start, r.end)} · {place(r.workspace, r.folder)}
                        </p>
                      </li>
                    ))}
                </ul>
              ) : (
                // The share bar already parts the rows, so there are no hairlines between them.
                <ul className="overflow-hidden rounded-lg border">
                  {groups.slice(0, limit).map((g) => (
                    <li key={`${day}:${mode}:${g.name}`}>
                      <details className="group/row min-w-0">
                        {/* The bar sits in the summary, so collapsed rows still show their share. */}
                        <summary className={cn(SUMMARY, 'block px-2.5 pt-1.5 pb-2 text-xs')}>
                          <span className="flex min-w-0 items-center gap-1.5">
                            <Chevron />
                            <span
                              className="min-w-0 flex-1 truncate font-medium"
                              title={groupLabel(g.name)}
                            >
                              {groupLabel(g.name)}
                            </span>
                            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                              {formatActivity(g.ms)}
                            </span>
                          </span>
                          <span
                            aria-hidden
                            className="mt-1.5 ml-[18px] block h-0.5 rounded-full bg-muted"
                          >
                            <span
                              className="block h-full rounded-full bg-primary/60"
                              style={{ width: Math.max(1, (g.ms / total) * 100) + '%' }}
                            />
                          </span>
                        </summary>
                        <div className="border-t">
                          <ul className="ml-[28px] divide-y">
                            {g.links.slice(0, limit).map((l) => (
                              <li key={l.url} className="min-w-0 space-y-0.5 py-1.5 pr-2.5">
                                <div className="flex items-baseline justify-between gap-2">
                                  <TitleLink url={l.url} title={l.title} />
                                  {g.links.length > 1 && (
                                    <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                                      {formatActivity(l.ms)}
                                    </span>
                                  )}
                                </div>
                                <TrackedURL url={l.url} />
                                <p
                                  className="truncate text-[10px] text-muted-foreground"
                                  title={place(l.workspace, l.folder)}
                                >
                                  {visits(l.visits)} · {place(l.workspace, l.folder)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
              {view !== 'map' &&
                (rows.length > limit ||
                  groups.some((g) => g.links.length > limit) ||
                  groups.length > limit) && (
                  <Button variant="outline" size="xs" onClick={() => setLimit(limit + 100)}>
                    {t('Show more activity')}
                  </Button>
                )}
              {/* Actions for the day on screen sit with that day, not in Options. */}
              <div>
                {confirmDay ? (
                  <ConfirmDelete
                    title={t('Delete activity for {0}?', [dayName(day)])}
                    action={t('Delete day')}
                    note={t('Tracking continues if it is on.')}
                    busy={busy}
                    onCancel={() => {
                      setConfirmDay(false);
                      refocus('tracker-delete-day');
                    }}
                    onConfirm={async () => {
                      if (await act({ type: 'trackerDeleteDay', day })) {
                        setConfirmDay(false);
                        // The day's actions are gone with its rows; land on the date instead.
                        refocus('tracker-day');
                      }
                    }}
                  />
                ) : (
                  <div className="-mx-2 flex flex-wrap items-center">
                    <Button
                      variant="ghost"
                      size="xs"
                      className="font-normal text-muted-foreground hover:text-foreground"
                      aria-label={t('Export this day')}
                      title={t('A JSON file, kept apart from tab backups.')}
                      onClick={exportDay}
                    >
                      {t('Export')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="font-normal text-muted-foreground hover:text-foreground"
                      title={t(
                        'Sites and visit times, for pasting into a chat. No titles or full addresses.',
                      )}
                      onClick={() => void copyDay()}
                    >
                      {t('Copy as text')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      id="tracker-delete-day"
                      className="ml-auto font-normal text-muted-foreground hover:text-destructive-text focus-visible:text-destructive-text"
                      disabled={busy}
                      onClick={() => setConfirmDay(true)}
                    >
                      {t('Delete day…')}
                    </Button>
                  </div>
                )}
                {/* Always mounted, so screen readers hear the text when it changes. */}
                <p
                  role="status"
                  className={cn('text-[11px] text-muted-foreground', !copyStatus && 'sr-only')}
                >
                  {copyStatus}
                </p>
              </div>
              <section aria-labelledby="tracker-recap-title" className="space-y-2 border-t pt-3">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <h3 id="tracker-recap-title" className={HEADING}>
                    {t('Day recap')}
                  </h3>
                  <div className={cn('flex shrink-0 items-center gap-1', keyMissing && 'hidden')}>
                    <Button
                      id="tracker-recap"
                      variant="outline"
                      size="xs"
                      className="h-7"
                      disabled={busy || !!recapPreview}
                      onClick={async () => {
                        setSummarizing(true);
                        try {
                          const preview = await act({ type: 'trackerSummaryPreview', day });
                          if (preview) setRecapPreview(preview as ActivitySummaryPreview);
                        } finally {
                          setSummarizing(false);
                        }
                      }}
                    >
                      <Sparkles data-icon="inline-start" />
                      {summarizing
                        ? t('Working…')
                        : data.summary
                          ? t('Regenerate')
                          : t('Summarize')}
                    </Button>
                  </div>
                </div>
                {keyMissing && !data.summary && (
                  <Callout
                    icon={<KeyRound />}
                    actionBelow
                    action={
                      <Button size="xs" className="h-7" onClick={onAddKey}>
                        {t('Add Gemini key')}
                      </Button>
                    }
                  >
                    {t('The recap is written by Gemini and needs a key.')}
                  </Callout>
                )}
                {!keyMissing && !data.summary && !recapPreview && (
                  <p className="text-[11px] text-muted-foreground">
                    {t('Gemini writes a short recap of this day. You review what is sent first.')}
                  </p>
                )}
                {recapPreview && recapPreview.day === day && (
                  <div
                    role="group"
                    className="space-y-2 rounded-lg border p-2.5"
                    aria-label={t('AI recap data preview')}
                  >
                    <p className="text-xs font-medium">{t('Send this to Gemini?')}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {t(
                        'Addresses at your privacy level, page titles, times, folder labels and time rules. Excluded domains are left out and no page content is read. This preview expires in 5 minutes.',
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {links(recapPreview.payload.links.length)} ·{' '}
                      {formatActivity(recapPreview.payload.totalMs)}
                      {recapPreview.payload.omitted > 0 &&
                        ' · ' + t('{0} left out', [recapPreview.payload.omitted])}
                    </p>
                    <details className="group/row text-[11px] text-muted-foreground">
                      <summary
                        className={cn(
                          SUMMARY,
                          'flex items-center gap-1.5 py-0.5 hover:bg-transparent hover:text-foreground',
                        )}
                      >
                        <Chevron />
                        {t('View all data to send')}
                      </summary>
                      <pre className="mt-1 max-h-48 overflow-auto text-[10px] break-all whitespace-pre-wrap">
                        {JSON.stringify(recapPreview.payload, null, 2)}
                      </pre>
                    </details>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="xs"
                        className="h-7"
                        autoFocus
                        disabled={busy}
                        onClick={async () => {
                          setSummarizing(true);
                          try {
                            if (
                              await act({ type: 'trackerSummary', day, previewId: recapPreview.id })
                            ) {
                              setRecapPreview(undefined);
                              refocus('tracker-recap');
                            }
                          } finally {
                            setSummarizing(false);
                          }
                        }}
                      >
                        {t('Send recap to Gemini')}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={busy}
                        className="font-normal text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setRecapPreview(undefined);
                          refocus('tracker-recap');
                        }}
                      >
                        {t('Cancel')}
                      </Button>
                    </div>
                  </div>
                )}
                {data.summary && (
                  <div
                    className={cn(
                      'space-y-2 text-[11px] leading-relaxed [overflow-wrap:anywhere]',
                      // While a new recap waits to be sent, the old one steps back.
                      recapPreview && 'text-muted-foreground',
                    )}
                  >
                    <p className="text-xs whitespace-pre-wrap">{data.summary.summary}</p>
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
                    <p
                      className={cn(
                        'flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground',
                        recapPreview && 'hidden',
                      )}
                    >
                      {/* Only an out-of-date recap needs a time; a current one covers the day. */}
                      {!data.summary.inputThrough ? (
                        <>
                          <span>{t('Coverage unknown for this older recap.')}</span>
                          <span aria-hidden>·</span>
                        </>
                      ) : (
                        data.summaryStale &&
                        !recapPreview && (
                          <>
                            <span aria-hidden className="size-1.5 rounded-full bg-warning" />
                            <span>{t('Covers up to {0}', [clock(data.summary.inputThrough)])}</span>
                            <span aria-hidden>·</span>
                          </>
                        )
                      )}
                      <span title={data.summary.model}>
                        {data.summary.model.startsWith('gemini') ? 'Gemini' : data.summary.model}
                      </span>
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
