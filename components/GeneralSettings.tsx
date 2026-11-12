import { t, useLanguage, errorText, readLanguage, type Language } from '../lib/i18n';
import { StatusSettings } from './StatusSettings';
import { DuplicateManager } from './DuplicateManager';
import { FullBackupControls } from './FullBackupControls';
import { TrackerPreferences } from './ActivityTracker';
import { WorkBuddyConnection } from './WorkBuddyConnection';
import { useEffect, useRef, useState } from 'react';
import { SideBuddyLogo } from './SideBuddyLogo';
import { Button } from './ui/button';
import { m, Pill } from './motion';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';
import {
  setMediaControls,
  setMediaPanel,
  setVolumeMode,
  setVolumeSnap,
  setVolumeTenths,
  useMediaControls,
  useMediaPanel,
  useVolumeMode,
  useVolumeSnap,
  useVolumeTenths,
} from '../lib/media';
import { VOLUME_MODES, type VolumeMode } from '../lib/volume-scale';
import {
  LANGUAGE_NAMES,
  setTaskListPlace,
  setTasksEnabled,
  setVoiceLanguage,
  useTaskListPlace,
  useTasksEnabled,
  useVoiceLanguage,
  type TaskListPlace,
  type VoiceLanguage,
} from '../lib/use-tasks';

const VOLUME_MODE_LABELS: Record<VolumeMode, string> = {
  linear: 'Linear',
  fine: 'Custom',
  perceptual: 'Perceptual',
};
import { AISettings } from './AISettings';
import { BookmarkSettings } from './bookmarks/BookmarkSettings';
import { type Theme } from '../lib/theme';
import { AppearanceSettings } from './AppearanceSettings';
import { AboutSettings } from './AboutSettings';
import { type State } from '../core/model';
import { ARCHIVE_AFTER_DAYS } from '../core/folder-archive';
import type { Command } from '../core/engine';
import { BUILD_VERSION } from '../shared/protocol';
import { cn } from '../lib/utils';
type Props = {
  backupRequest?: number;
  incomingFullFile?: File;
  onIncomingConsumed?: () => void;
  statusRequest?: number;
  duplicateRequest?: number;
  workBuddyRequest?: number;
  /** Opens settings at a section from elsewhere in the panel (Bookmarks, AI…). */
  sectionRequest?: { section: string; at: number };
  state: State;
  run: (command: Command) => Promise<boolean>;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  activeWorkspace: string;
  onImport: () => void;
  onExport: (workspaceId?: string) => void;
  onRecovery: () => void;
  /** The panel's error banner, shown here because the full-screen dialog covers it. */
  error?: React.ReactNode;
  /** Shows a message in the panel's error banner (the `error` above). */
  onError?: (message: string) => void;
};
/** Sections grouped by what they are about; the narrow panel shows them as one row of chips. */
const groups = [
  { name: 'General', sections: ['Appearance', 'Behaviour'] },
  { name: 'Tabs & folders', sections: ['Statuses', 'Duplicates'] },
  { name: 'Bookmarks', sections: ['Bookmarks'] },
  { name: 'Time tracking', sections: ['Tracker', 'Work Buddy'] },
  { name: 'Advanced', sections: ['AI', 'Data', 'About'] },
] as const;
type Section = (typeof groups)[number]['sections'][number];

/**
 * One row of a settings card: label left, control right, a short explanation beneath and
 * longer policy text folded under "Learn more".
 */
export function Setting({
  id,
  label,
  control,
  summary,
  more,
  children,
}: {
  id: string;
  label: string;
  control: React.ReactNode;
  summary?: string;
  more?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="settings-row space-y-1">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="min-w-0 text-xs leading-tight font-medium">
          {label}
        </label>
        <div className="flex shrink-0 items-center">{control}</div>
      </div>
      {summary && <p className="text-[11px] leading-snug text-muted-foreground">{summary}</p>}
      {children}
      {more && (
        <details className="settings-more text-[11px] text-muted-foreground">
          <summary className="transition-colors hover:text-foreground">{t('Learn more')}</summary>
          <p className="pt-1 leading-relaxed">{more}</p>
        </details>
      )}
    </div>
  );
}

/** How much of this browser profile the extension occupies: IndexedDB plus chrome.storage. */
function StorageUsage() {
  const [usage, setUsage] = useState<{ indexed: number; settings: number; quota: number }>();
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const estimate = await navigator.storage.estimate();
      const settings = await chrome.storage.local.getBytesInUse(null);
      setUsage({ indexed: estimate.usage ?? 0, settings, quota: estimate.quota ?? 0 });
      setError('');
    } catch (e) {
      setError(errorText(e instanceof Error ? e.message : String(e)));
    }
  };
  useEffect(() => void load(), []);
  const mb = (bytes: number) => {
    const number = (value: number, digits: number) =>
      new Intl.NumberFormat(readLanguage(), {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
        useGrouping: false,
      }).format(value);
    return bytes >= 1073741824
      ? t('{0} GB', [number(bytes / 1073741824, 1)])
      : bytes >= 1048576
        ? t('{0} MB', [number(bytes / 1048576, 1)])
        : t('{0} KB', [number(Math.ceil(bytes / 1024), 0)]);
  };
  return (
    <div className="settings-card">
      <div className="settings-row space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium">{t('Storage used')}</span>
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => void load()}
          >
            {t('Refresh')}
          </Button>
        </div>
        {usage ? (
          <>
            <p className="text-[13px] font-semibold tabular-nums">
              {mb(usage.indexed + usage.settings)}
            </p>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {t(
                '{0} library, activity and snapshots · {1} settings · {2} available in this profile',
                [mb(usage.indexed), mb(usage.settings), mb(usage.quota)],
              )}
            </p>
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground">{error || t('Measuring…')}</p>
        )}
      </div>
    </div>
  );
}

export function GeneralSettings(props: Props) {
  const [language, changeLanguage] = useLanguage();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section>('Appearance');
  const tabs = useRef<HTMLElement>(null);
  const tabDrag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  useEffect(() => {
    if (props.duplicateRequest) {
      setSection('Duplicates');
      setOpen(true);
    }
  }, [props.duplicateRequest]);
  useEffect(() => {
    if (props.backupRequest) {
      setSection('Data');
      setOpen(true);
    }
  }, [props.backupRequest]);
  useEffect(() => {
    if (props.workBuddyRequest) {
      setSection('Work Buddy');
      setOpen(true);
    }
  }, [props.workBuddyRequest]);
  useEffect(() => {
    const wanted = props.sectionRequest?.section;
    if (wanted && groups.some((g) => (g.sections as readonly string[]).includes(wanted))) {
      setSection(wanted as Section);
      setOpen(true);
    }
  }, [props.sectionRequest]);
  useEffect(() => {
    if (props.statusRequest) {
      setSection('Statuses');
      setOpen(true);
    }
  }, [props.statusRequest]);
  // Keep the active chip in view when a section is opened from elsewhere in the panel.
  useEffect(() => {
    if (!open) return;
    // The dialog lays out after it mounts, so measure on the next frame.
    const frame = requestAnimationFrame(() => {
      const nav = tabs.current;
      const active = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!nav || !active) return;
      const navRect = nav.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      const left = nav.scrollLeft + rect.left - navRect.left - (nav.clientWidth - rect.width) / 2;
      nav.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, section]);
  const [saving, setSaving] = useState(false);
  const leave = (action: () => void) => {
    setOpen(false);
    action();
  };
  const mediaControls = useMediaControls();
  const mediaPanel = useMediaPanel();
  const volumeSnap = useVolumeSnap();
  const volumeTenths = useVolumeTenths();
  const volumeMode = useVolumeMode();
  const setError = (message: string) => props.onError?.(message);
  const tasksEnabled = useTasksEnabled();
  const taskPlace = useTaskListPlace();
  const voiceLanguage = useVoiceLanguage();
  const changeMediaControls = async (value: boolean) => {
    try {
      // False only when Chrome's site-access prompt was declined; the switch stays off.
      if (value && !(await setMediaControls(value)))
        setError('Media controls stay off because Chrome did not grant access to sites.');
      else if (!value) await setMediaControls(value);
    } catch {
      setError('Could not change Media controls. Please try again.');
    }
  };
  const preference = async (patch: Extract<Command, { type: 'preferences' }>) => {
    setSaving(true);
    try {
      await props.run(patch);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('General settings')}
          title={t('General settings')}
          className="buddy-trigger shrink-0 text-muted-foreground"
        >
          <SideBuddyLogo className="size-6" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none data-[state=closed]:zoom-out-100 data-[state=closed]:slide-out-to-right-4 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-right-4 sm:max-w-none"
        aria-describedby="general-settings-description"
      >
        <DialogHeader className="shrink-0 gap-0.5 px-3 pt-3 pb-1 text-left">
          <DialogTitle className="text-[13px] leading-tight font-semibold">
            {t('Settings')}
          </DialogTitle>
          <DialogDescription id="general-settings-description" className="text-[11px]">
            {t('Make Side Buddy Manager feel like yours.')}
          </DialogDescription>
        </DialogHeader>
        {props.error && <div className="shrink-0 px-3 pb-1">{props.error}</div>}
        <nav
          ref={tabs}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            tabDrag.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft, moved: false };
          }}
          onPointerMove={(e) => {
            const drag = tabDrag.current;
            if (!drag || !e.buttons) return;
            if (Math.abs(e.clientX - drag.x) > 4) {
              drag.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.scrollLeft = drag.scroll - (e.clientX - drag.x);
            }
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            tabDrag.current = null;
          }}
          onClickCapture={(e) => {
            if (tabDrag.current?.moved) {
              e.preventDefault();
              e.stopPropagation();
            }
            tabDrag.current = null;
          }}
          aria-label={t('Settings sections')}
          className="settings-tabs flex min-w-0 shrink-0 items-center gap-1 overflow-x-auto py-1.5 pr-8 pl-4"
        >
          {groups.map((group) => (
            <div key={group.name} className="contents">
              <span className="sr-only">{t(group.name)}</span>
              {group.sections.map((name) => (
                <Button
                  key={name}
                  variant="ghost"
                  size="xs"
                  aria-pressed={name === section}
                  className={cn(
                    'relative isolate h-7 shrink-0 rounded-full px-2.5 text-xs font-medium transition-colors duration-150',
                    name === section
                      ? 'text-foreground hover:bg-transparent'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                  onClick={() => setSection(name)}
                >
                  {name === section && <Pill id="settings-section" className="settings-pill" />}
                  {t(name)}
                </Button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-4 text-xs [overflow-wrap:anywhere]">
          <m.div
            key={section}
            className="mx-auto max-w-xl space-y-3"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="sr-only">{t(section)}</h2>
            {section === 'Statuses' && <StatusSettings state={props.state} run={props.run} />}
            {section === 'Tracker' && (
              <div className="settings-tracker">
                <TrackerPreferences onWorkBuddy={() => setSection('Work Buddy')} />
              </div>
            )}
            {section === 'Work Buddy' && <WorkBuddyConnection />}
            {section === 'Duplicates' && (
              <DuplicateManager
                state={props.state}
                run={props.run}
                activeWorkspace={props.activeWorkspace}
              />
            )}
            {section === 'Appearance' && (
              <section aria-label={t('Appearance settings')} className="space-y-3">
                <div className="settings-card">
                  <Setting
                    id="settings-language"
                    label={t('Language')}
                    control={
                      <Select
                        value={language}
                        onValueChange={(value) => changeLanguage(value as Language)}
                      >
                        <SelectTrigger
                          id="settings-language"
                          aria-label={t('Language')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="uk">Українська</SelectItem>
                          <SelectItem value="pl">Polski</SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />
                </div>
                <AppearanceSettings theme={props.theme} onThemeChange={props.onThemeChange} />
              </section>
            )}
            {section === 'AI' && (
              <section aria-label={t('AI settings')} className="space-y-3">
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {t(
                    'Choose your model and manage the local API key. AI grouping and AI search run only when you request them.',
                  )}
                </p>
                <AISettings />
              </section>
            )}
            {section === 'Behaviour' && (
              <section aria-label={t('Behaviour settings')} className="space-y-3">
                <div className="settings-card">
                  <Setting
                    id="settings-folders-first"
                    label={t('Folders on top')}
                    summary={t('Folders stay above tabs in every workspace.')}
                    more={t(
                      'New and moved-in tabs go below the folders; a tab stays between folders only when you drag it there.',
                    )}
                    control={
                      <Switch
                        id="settings-folders-first"
                        checked={!!props.state.foldersFirst}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', foldersFirst: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-nest-opener"
                    label={t('Nest by opener')}
                    summary={t('Indent a tab under the tab it was opened from.')}
                    more={t(
                      'The tree already places a new tab next to the tab it came from. With this on, the row is also indented with a small arrow while both stay in the same folder.',
                    )}
                    control={
                      <Switch
                        id="settings-nest-opener"
                        checked={!!props.state.nestByOpener}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', nestByOpener: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-group-pins"
                    label={t('Group tabs opened from pins')}
                    summary={t(
                      'A tab opened from a pinned tab goes into a folder named after the pin.',
                    )}
                    more={t(
                      "The folder appears first in the pin's workspace and carries a pin mark that switches to the pin. Later tabs from the same pin join it. It disappears once it holds nothing; saved addresses keep it.",
                    )}
                    control={
                      <Switch
                        id="settings-group-pins"
                        checked={props.state.groupFromPins !== false}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', groupFromPins: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-show-workspace-picker"
                    label={t('Show workspace picker')}
                    summary={t(
                      'Display the workspace selector row at the top of the panel. Turn off to hide it and use a single workspace.',
                    )}
                    control={
                      <Switch
                        id="settings-show-workspace-picker"
                        checked={props.state.showWorkspacePicker !== false}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', showWorkspacePicker: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-show-close-button"
                    label={t('Always show Close button')}
                    summary={t(
                      'Show Close beside Save & Close. When off, hold Save & Close for 1.5 seconds to close without saving.',
                    )}
                    control={
                      <Switch
                        id="settings-show-close-button"
                        checked={props.state.showCloseButton === true}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', showCloseButton: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-switch-existing"
                    label={t('Switch to an open copy')}
                    summary={t(
                      'Opening a saved link whose address is already open switches to that tab instead of opening a second one.',
                    )}
                    control={
                      <Switch
                        id="settings-switch-existing"
                        checked={props.state.switchToExisting !== false}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', switchToExisting: value })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-prevent-duplicates"
                    label={t('Prevent duplicates')}
                    summary={t(
                      'A page you open that is already open or saved in the tree goes to that tab and its workspace instead of opening a second copy.',
                    )}
                    more={t(
                      'Works for links, bookmarks, pages opened from other apps and addresses typed in a new tab. An open copy is shown and the new tab closes; a saved link becomes the new tab, in its own folder. Duplicate tab, pinned tabs, archived folders and tabs Chrome restores at startup are left alone. Turn off to open every page as a new tab next to the one it came from.',
                    )}
                    control={
                      <Switch
                        id="settings-prevent-duplicates"
                        checked={props.state.preventDuplicates !== false}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          void preference({ type: 'preferences', preventDuplicates: value })
                        }
                      />
                    }
                  />
                </div>
                <div className="settings-card">
                  <Setting
                    id="settings-archive-days"
                    label={t('Archive suggestions')}
                    summary={t('Suggest archiving folders that sat unused for this long.')}
                    more={t(
                      'Folders where no tab was opened for this long appear above the tree, to archive, give a status or keep. Folders with open tabs, favorites and archived folders are skipped.',
                    )}
                    control={
                      <Select
                        value={String(props.state.archiveAfterDays ?? ARCHIVE_AFTER_DAYS)}
                        disabled={saving}
                        onValueChange={(value) =>
                          void preference({ type: 'preferences', archiveAfterDays: Number(value) })
                        }
                      >
                        <SelectTrigger
                          id="settings-archive-days"
                          aria-label={t('Suggest archiving folders unused for')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 7, 14, 30, 60, 90].map((days) => (
                            <SelectItem key={days} value={String(days)}>
                              {days ? t('After {0} days', [days]) : t('Off')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />
                  <Setting
                    id="settings-sleep-after"
                    label={t('Sleep unused tabs')}
                    summary={t(
                      'Unload open tabs nobody looked at for this long; they reload when opened.',
                    )}
                    more={t(
                      'The tab you are viewing, tabs playing sound and tabs set to Never sleep stay loaded. Chrome keeps the tab and its address; only the page is unloaded.',
                    )}
                    control={
                      <Select
                        value={String(props.state.sleepAfterMinutes ?? 0)}
                        disabled={saving}
                        onValueChange={(value) =>
                          void preference({ type: 'preferences', sleepAfterMinutes: Number(value) })
                        }
                      >
                        <SelectTrigger
                          id="settings-sleep-after"
                          aria-label={t('Sleep tabs unused for')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 15, 30, 60, 120, 240].map((minutes) => (
                            <SelectItem key={minutes} value={String(minutes)}>
                              {minutes
                                ? minutes >= 60
                                  ? t('After {0} h', [minutes / 60])
                                  : t('After {0} min', [minutes])
                                : t('Off')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />
                  <Setting
                    id="settings-agent-groups"
                    label={t('Agent tab groups')}
                    summary={t(
                      'List tab groups opened by AI agents in their own Agents section below the tree.',
                    )}
                    more={t(
                      'A Chrome tab group counts as an agent group when its name starts with an emoji, like the ✅ and ⌛ groups Claude opens. Right-click a folder to move it into or out of Agents yourself.',
                    )}
                    control={
                      <Switch
                        id="settings-agent-groups"
                        aria-label={t('Agent tab groups')}
                        checked={props.state.agentGroups !== false}
                        disabled={saving}
                        onCheckedChange={(checked) =>
                          void preference({ type: 'preferences', agentGroups: checked })
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-agent-close"
                    label={t('Close idle agent groups')}
                    summary={t(
                      'Close the tabs of an agent group once nothing changed in it for this long. Tabs the agent took from your folders go back there.',
                    )}
                    more={t(
                      'The clock restarts whenever the agent renames the group or opens, closes or navigates a tab in it, and when you look at one of its tabs. Closed tabs go to Recently removed; saved links, tabs playing sound, tabs set to Keep open and the tab you are viewing stay. Off by default.',
                    )}
                    control={
                      <Select
                        value={String(props.state.agentCloseAfterMinutes ?? 0)}
                        disabled={saving}
                        onValueChange={(value) =>
                          void preference({
                            type: 'preferences',
                            agentCloseAfterMinutes: Number(value),
                          })
                        }
                      >
                        <SelectTrigger
                          id="settings-agent-close"
                          aria-label={t('Close agent groups idle for')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 15, 30, 60, 180, 720, 1440, 4320].map((minutes) => (
                            <SelectItem key={minutes} value={String(minutes)}>
                              {minutes
                                ? minutes >= 1440
                                  ? t('After {0} days', [minutes / 1440])
                                  : minutes >= 60
                                    ? t('After {0} h', [minutes / 60])
                                    : t('After {0} min', [minutes])
                                : t('Off')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />
                  <Setting
                    id="settings-stale-days"
                    label={t('Save & close stale tabs')}
                    summary={t(
                      'Open tabs untouched for this long are saved and closed, once an hour.',
                    )}
                    more={t(
                      'The saved link stays where the tab was and reopens at its saved address. The tab you are viewing, pinned tabs, tabs playing sound and tabs set to Keep open are left open. Off by default.',
                    )}
                    control={
                      <Select
                        value={String(props.state.staleTabDays ?? 0)}
                        disabled={saving}
                        onValueChange={(value) =>
                          void preference({ type: 'preferences', staleTabDays: Number(value) })
                        }
                      >
                        <SelectTrigger
                          id="settings-stale-days"
                          aria-label={t('Save and close tabs unused for')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 3, 7, 14, 30].map((days) => (
                            <SelectItem key={days} value={String(days)}>
                              {days ? t('After {0} days', [days]) : t('Off')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />
                </div>
                <p className="px-1 text-[11px] leading-snug text-muted-foreground">
                  {t(
                    'How closing a tab is handled is set per workspace, in the workspace menu next to its name.',
                  )}
                </p>
                <div className="settings-card">
                  <Setting
                    id="settings-tasks"
                    label={t('Tasks and habits')}
                    summary={t(
                      'A Tasks view next to Tabs, Bookmarks and Tracker: to-dos with deadlines and reminders, and habits you tick off day by day.',
                    )}
                    more={t(
                      'Tasks can belong to a workspace, a folder or a tab, or to nothing at all. Folders show how many open tasks they hold. Reminders use Chrome notifications, which Chrome asks about the first time you set one. Turning this off hides the view and stops reminders; your tasks are kept.',
                    )}
                    control={
                      <Switch
                        id="settings-tasks"
                        checked={tasksEnabled}
                        onCheckedChange={(value) =>
                          void setTasksEnabled(value).catch(() =>
                            setError('Could not change Tasks. Please try again.'),
                          )
                        }
                      />
                    }
                  />
                  {tasksEnabled && (
                    <Setting
                      id="settings-tasks-place"
                      label={t('Today’s tasks in the tabs view')}
                      summary={t(
                        'Lists overdue and due-today tasks of the open workspace and habits not yet ticked, before or after the pinned tabs.',
                      )}
                      control={
                        <Select
                          value={taskPlace}
                          onValueChange={(value) =>
                            void setTaskListPlace(value as TaskListPlace).catch(() =>
                              setError('Could not change Tasks. Please try again.'),
                            )
                          }
                        >
                          <SelectTrigger
                            id="settings-tasks-place"
                            aria-label={t('Today’s tasks in the tabs view')}
                            className="compact-select w-36"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="off">{t('Off')}</SelectItem>
                            <SelectItem value="before">{t('Before pinned tabs')}</SelectItem>
                            <SelectItem value="after">{t('After pinned tabs')}</SelectItem>
                          </SelectContent>
                        </Select>
                      }
                    />
                  )}
                  {tasksEnabled && (
                    <Setting
                      id="settings-voice-language"
                      label={t('Dictation language')}
                      summary={t(
                        'The language you speak when dictating a task. It can differ from the language of the interface.',
                      )}
                      control={
                        <Select
                          value={voiceLanguage}
                          onValueChange={(value) =>
                            void setVoiceLanguage(value as VoiceLanguage).catch(() =>
                              setError('Could not change Tasks. Please try again.'),
                            )
                          }
                        >
                          <SelectTrigger
                            id="settings-voice-language"
                            aria-label={t('Dictation language')}
                            className="compact-select w-36"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="auto">{t('Same as the interface')}</SelectItem>
                            {(Object.keys(LANGUAGE_NAMES) as (keyof typeof LANGUAGE_NAMES)[]).map(
                              (code) => (
                                <SelectItem key={code} value={code}>
                                  {LANGUAGE_NAMES[code]}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                      }
                    />
                  )}
                </div>
                <div className="settings-card">
                  <Setting
                    id="settings-media-controls"
                    label={t('Media controls')}
                    summary={t(
                      'Play/pause, previous and next on tabs playing sound, and a volume bar when you hover the speaker.',
                    )}
                    more={t(
                      'Chrome asks once for access to sites, because the buttons press play, next and volume inside the page. Next and previous work on YouTube, YouTube Music, Spotify, SoundCloud and players with labelled buttons. A paused player keeps its buttons until the tab closes or leaves the site. Turning this off removes the buttons; the speaker and mute stay.',
                    )}
                    control={
                      <Switch
                        id="settings-media-controls"
                        checked={mediaControls}
                        onCheckedChange={(value) => void changeMediaControls(value)}
                      />
                    }
                  />
                  <Setting
                    id="settings-media-panel"
                    label={t('Always show the sound panel')}
                    summary={t(
                      'Tabs playing sound appear under the header with their controls and a mute switch, without clicking the speaker.',
                    )}
                    more={t(
                      'The panel opens by itself as soon as a tab makes sound and closes when nothing is playing, paused or muted. Mute is Chrome’s own tab mute: the tab stays silent even if it starts playing again or reloads, until you unmute it. Play/pause, next and the volume bar need Media controls.',
                    )}
                    control={
                      <Switch
                        id="settings-media-panel"
                        checked={mediaPanel}
                        onCheckedChange={(value) =>
                          void setMediaPanel(value).catch(() =>
                            setError('Could not change the sound panel. Please try again.'),
                          )
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-volume-snap"
                    label={t('Snap volume to marks')}
                    summary={t('The volume bar stops at 0, 1 and every 5 %, or at every 1 % up to 10 and every 10 % above in Custom mode.')}
                    more={t('Turn off to set any whole percent. Arrow keys move one mark at a time either way.')}
                    control={
                      <Switch
                        id="settings-volume-snap"
                        checked={volumeSnap}
                        onCheckedChange={(value) =>
                          void setVolumeSnap(value).catch(() =>
                            setError('Could not change the volume bar. Please try again.'),
                          )
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-volume-tenths"
                    label={t('Change volume in 0.1 % steps')}
                    summary={t('Dragging and the arrow keys move the volume by 0.1 %, and the number shows one decimal.')}
                    more={t(
                      'Turning this on turns off snapping to marks, and the other way round. YouTube and some other players only take whole percents, so they round to the nearest one.',
                    )}
                    control={
                      <Switch
                        id="settings-volume-tenths"
                        checked={volumeTenths}
                        onCheckedChange={(value) =>
                          void setVolumeTenths(value).catch(() =>
                            setError('Could not change the volume bar. Please try again.'),
                          )
                        }
                      />
                    }
                  />
                  <Setting
                    id="settings-volume-mode"
                    label={t('Volume bar')}
                    summary={t(
                      'Linear spreads 0–100 % evenly. Custom gives 0–10 % the left half. Perceptual moves evenly in loudness.',
                    )}
                    more={t(
                      'Perceptual follows decibels, the way loudness is heard, and shows how far along the bar you are rather than the raw volume: half way is about −35 dB. Switching modes keeps the current volume.',
                    )}
                    control={
                      <Select
                        value={volumeMode}
                        onValueChange={(value) =>
                          void setVolumeMode(value as VolumeMode).catch(() =>
                            setError('Could not change the volume bar. Please try again.'),
                          )
                        }
                      >
                        <SelectTrigger
                          id="settings-volume-mode"
                          aria-label={t('Volume bar mode')}
                          className="compact-select w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {VOLUME_MODES.map((mode) => (
                            <SelectItem key={mode} value={mode}>
                              {t(VOLUME_MODE_LABELS[mode])}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    }
                  />
                </div>
                <div className="settings-card">
                  <div className="settings-row space-y-1.5 text-[11px] leading-snug text-muted-foreground">
                    <p>
                      {t(
                        'Open quick search with {0}. Change extension shortcuts in Chrome → Extensions → Keyboard shortcuts.',
                        ['Alt + Shift + K'],
                      )}
                    </p>
                    <p>
                      {t(
                        'Unbound commands you can give a key there: open the side panel, save & close the current tab, sleep the other tabs in the window, show the current tab in the tree, next and previous workspace.',
                      )}
                    </p>
                    <div className="flex justify-end pt-0.5">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
                        }
                      >
                        {t('Open keyboard shortcuts')}
                      </Button>
                    </div>
                  </div>
                </div>
                <p className="px-1 text-[11px] leading-snug text-muted-foreground">
                  {t(
                    'Folder colors, icons, statuses, routing rules and Chrome group mapping are in each folder’s menu.',
                  )}
                </p>
              </section>
            )}
            {section === 'Bookmarks' && <BookmarkSettings />}
            {section === 'About' && <AboutSettings />}
            {section === 'Data' && (
              <section aria-label={t('Data settings')} className="space-y-3">
                <FullBackupControls
                  incomingFile={props.incomingFullFile}
                  onConsumed={props.onIncomingConsumed}
                />
                <div className="settings-card">
                  <div className="settings-row space-y-2">
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      {t(
                        'Workspace exports below contain only the library. Importing them merges saved links and disables imported routing rules.',
                      )}
                    </p>
                    <div className="grid grid-cols-1 gap-2 min-[300px]:grid-cols-2">
                      <Button
                        variant="outline"
                        size="xs"
                        className="h-7"
                        onClick={() => leave(props.onImport)}
                      >
                        {t('Import JSON')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        className="h-7"
                        onClick={() => props.onExport()}
                      >
                        {t('Export JSON')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        className="h-7 min-[300px]:col-span-2"
                        onClick={() => props.onExport(props.activeWorkspace)}
                      >
                        {t('Export current workspace')}
                      </Button>
                    </div>
                  </div>
                  <div className="settings-row grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
                    <Button
                      variant="outline"
                      size="xs"
                      className="h-7"
                      onClick={() => leave(props.onRecovery)}
                    >
                      {t('Snapshots and recovery')}
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      className="h-7"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true);
                        try {
                          await props.run({ type: 'reconcile' });
                        } finally {
                          setSaving(false);
                        }
                      }}
                    >
                      {t('Refresh open tabs')}
                    </Button>
                  </div>
                </div>
                <StorageUsage />
                <p className="px-1 text-[11px] text-muted-foreground">
                  Side Buddy Manager v{BUILD_VERSION} {t('· Stored locally')}
                </p>
              </section>
            )}
          </m.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
