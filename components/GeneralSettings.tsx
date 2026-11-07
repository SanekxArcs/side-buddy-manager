import { t, useLanguage, errorText, type Language } from '../lib/i18n';
import { StatusSettings } from './StatusSettings';
import { DuplicateManager } from './DuplicateManager';
import { FullBackupControls } from './FullBackupControls';
import { TrackerPreferences } from './ActivityTracker';
import { WorkBuddyConnection } from './WorkBuddyConnection';
import { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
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
import { setMediaControls, useMediaControls } from '../lib/media';
import { AISettings } from './AISettings';
import { useBookmarks } from '../lib/use-bookmarks';
import { type Theme } from '../lib/theme';
import { AppearanceSettings } from './AppearanceSettings';
import { AboutSettings } from './AboutSettings';
import { type State } from '../core/model';
import { ARCHIVE_AFTER_DAYS } from '../core/folder-archive';
import type { Command } from '../core/engine';
import { BUILD_VERSION } from '../shared/protocol';
type Props = {
  backupRequest?: number;
  incomingFullFile?: File;
  onIncomingConsumed?: () => void;
  statusRequest?: number;
  duplicateRequest?: number;
  workBuddyRequest?: number;
  state: State;
  run: (command: Command) => Promise<boolean>;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  activeWorkspace: string;
  onImport: () => void;
  onExport: (workspaceId?: string) => void;
  onRecovery: () => void;
};
/** Sections grouped by what they are about; the narrow panel shows them as one row of chips. */
const groups = [
  { name: 'General', sections: ['Appearance', 'Behaviour'] },
  { name: 'Tabs & folders', sections: ['Statuses', 'Duplicates'] },
  { name: 'Time tracking', sections: ['Tracker', 'Work Buddy'] },
  { name: 'Advanced', sections: ['AI', 'Data', 'About'] },
] as const;
type Section = (typeof groups)[number]['sections'][number];

/** A one-line setting with a short explanation; longer policy text folds under "Learn more". */
function Setting({
  id,
  label,
  control,
  summary,
  more,
}: {
  id: string;
  label: string;
  control: React.ReactNode;
  summary: string;
  more?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {control}
      </div>
      <p className="text-[11px] text-muted-foreground">{summary}</p>
      {more && (
        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer select-none text-primary">{t('Learn more')}</summary>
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
  const mb = (bytes: number) =>
    bytes >= 1073741824
      ? `${(bytes / 1073741824).toFixed(1)} GB`
      : bytes >= 1048576
        ? `${(bytes / 1048576).toFixed(1)} MB`
        : `${Math.ceil(bytes / 1024)} KB`;
  return (
    <div className="space-y-1 rounded-lg border p-3 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{t('Storage used')}</span>
        <Button size="xs" variant="ghost" className="h-6" onClick={() => void load()}>
          {t('Refresh')}
        </Button>
      </div>
      {usage ? (
        <>
          <p className="text-lg font-semibold tabular-nums text-foreground">
            {mb(usage.indexed + usage.settings)}
          </p>
          <p className="text-muted-foreground">
            {t(
              '{0} library, activity and snapshots · {1} settings · {2} available in this profile',
              [mb(usage.indexed), mb(usage.settings), mb(usage.quota)],
            )}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground">{error || t('Measuring…')}</p>
      )}
    </div>
  );
}

export function GeneralSettings(props: Props) {
  const [language, changeLanguage] = useLanguage();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<Section>('Appearance');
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
    if (props.statusRequest) {
      setSection('Statuses');
      setOpen(true);
    }
  }, [props.statusRequest]);
  const [saving, setSaving] = useState(false);
  const bookmarks = useBookmarks();
  const leave = (action: () => void) => {
    setOpen(false);
    action();
  };
  const mediaControls = useMediaControls();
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
          className="shrink-0 text-muted-foreground"
        >
          <Settings2 className="size-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none data-[state=closed]:zoom-out-100 data-[state=closed]:slide-out-to-right-4 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-right-4 sm:max-w-none"
        aria-describedby="general-settings-description"
      >
        <DialogHeader className="shrink-0 gap-0.5 border-b px-3 py-2.5 text-left">
          <DialogTitle className="text-sm">{t('Settings')}</DialogTitle>
          <DialogDescription id="general-settings-description" className="text-[11px]">
            {t('Make Nested Tabs feel like yours.')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col min-[520px]:flex-row">
          <nav
            aria-label={t('Settings sections')}
            className="flex shrink-0 flex-wrap gap-1 border-b px-2 py-1.5 min-[520px]:w-44 min-[520px]:flex-col min-[520px]:flex-nowrap min-[520px]:gap-0.5 min-[520px]:overflow-y-auto min-[520px]:border-r min-[520px]:border-b-0 min-[520px]:py-2"
          >
            {groups.map((group) => (
              <div key={group.name} className="contents min-[520px]:block min-[520px]:pb-2">
                <p className="hidden px-2 pb-0.5 text-[11px] font-medium text-muted-foreground uppercase min-[520px]:block">
                  {t(group.name)}
                </p>
                {group.sections.map((name) => (
                  <Button
                    key={name}
                    variant="ghost"
                    size="xs"
                    aria-pressed={name === section}
                    className="relative isolate h-7 px-2 text-[11px] min-[520px]:w-full min-[520px]:justify-start min-[520px]:text-xs"
                    onClick={() => setSection(name)}
                  >
                    {name === section && <Pill id="settings-section" />}
                    {t(name)}
                  </Button>
                ))}
              </div>
            ))}
          </nav>
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 text-xs [overflow-wrap:anywhere]">
            <m.div
              key={section}
              className="mx-auto max-w-xl space-y-3"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h2 className="text-sm font-semibold">{t(section)}</h2>
              {section === 'Statuses' && <StatusSettings state={props.state} run={props.run} />}
              {section === 'Tracker' && (
                <TrackerPreferences onWorkBuddy={() => setSection('Work Buddy')} />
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
                  <div className="space-y-1">
                    <label htmlFor="settings-language">{t('Language')}</label>
                    <Select
                      value={language}
                      onValueChange={(value) => changeLanguage(value as Language)}
                    >
                      <SelectTrigger
                        id="settings-language"
                        aria-label={t('Language')}
                        className="compact-select w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="uk">Українська</SelectItem>
                        <SelectItem value="pl">Polski</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <AppearanceSettings theme={props.theme} onThemeChange={props.onThemeChange} />
                </section>
              )}
              {section === 'AI' && (
                <section aria-label={t('AI settings')} className="space-y-3">
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Choose your model and manage the local API key. AI grouping and AI search run only when you request them.',
                    )}
                  </p>
                  <AISettings />
                </section>
              )}
              {section === 'Behaviour' && (
                <section aria-label={t('Behaviour settings')} className="space-y-4">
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
                    id="settings-bookmarks"
                    label={t('Search Chrome bookmarks')}
                    summary={t(
                      'Include bookmarks alongside tabs, folders and workspaces. Access is optional; your bookmarks are never edited.',
                    )}
                    control={
                      <Switch
                        id="settings-bookmarks"
                        checked={bookmarks.enabled}
                        onCheckedChange={() => void bookmarks.toggle()}
                      />
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {bookmarks.enabled
                      ? t('{0} bookmarks available', [bookmarks.items.length])
                      : t('Bookmark access is off')}
                  </p>
                  {bookmarks.error && (
                    <p role="alert" className="text-destructive">
                      {errorText(bookmarks.error)}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'How closing a tab is handled is set per workspace, in the workspace menu next to its name.',
                    )}
                  </p>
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
                        onCheckedChange={(value) => void setMediaControls(value).catch(() => {})}
                      />
                    }
                  />
                  <div className="space-y-1 rounded-lg border p-3 text-[11px] text-muted-foreground">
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
                    <Button
                      size="xs"
                      variant="outline"
                      className="mt-1"
                      onClick={() =>
                        void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
                      }
                    >
                      {t('Open keyboard shortcuts')}
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Folder colors, icons, statuses, routing rules and Chrome group mapping are in each folder’s menu.',
                    )}
                  </p>
                </section>
              )}
              {section === 'About' && <AboutSettings />}
              {section === 'Data' && (
                <section aria-label={t('Data settings')} className="space-y-3">
                  <FullBackupControls
                    incomingFile={props.incomingFullFile}
                    onConsumed={props.onIncomingConsumed}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Workspace exports below contain only the library. Importing them merges saved links and disables imported routing rules.',
                    )}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" size="xs" onClick={() => leave(props.onImport)}>
                      {t('Import JSON')}
                    </Button>
                    <Button variant="outline" size="xs" onClick={() => props.onExport()}>
                      {t('Export JSON')}
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      className="col-span-2"
                      onClick={() => props.onExport(props.activeWorkspace)}
                    >
                      {t('Export current workspace')}
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      className="col-span-2"
                      onClick={() => leave(props.onRecovery)}
                    >
                      {t('Snapshots and recovery')}
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      className="col-span-2"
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
                  <StorageUsage />
                  <p className="text-[11px] text-muted-foreground">
                    Nested Tabs v{BUILD_VERSION} {t('· Stored locally')}
                  </p>
                </section>
              )}
            </m.div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
