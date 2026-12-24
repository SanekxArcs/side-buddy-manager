import { t, useLanguage, errorText, readLanguage, type Language } from '../lib/i18n';
import { WorkdaySettings } from './workday/WorkdaySettings';
import { StatusSettings } from './StatusSettings';
import { WorkspaceSettings } from './WorkspaceSettings';
import { DiagnosticsButton, FullBackupControls } from './FullBackupControls';
import { TrackerPreferences } from './ActivityTracker';
import { BehaviourSettings } from './settings/BehaviourSettings';
import { useEffect, useRef, useState } from 'react';
import { SideBuddyLogo } from './SideBuddyLogo';
import { Check, Expand, Settings as SettingsIcon } from 'lucide-react';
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
import { AISettings } from './AISettings';
import { BookmarkSettings } from './bookmarks/BookmarkSettings';
import { type Theme } from '../lib/theme';
import { AppearanceSettings, MenuPositionSetting } from './AppearanceSettings';
import { AboutSettings } from './AboutSettings';
import { type State } from '../core/model';
import type { Command } from '../core/engine';
import { BUILD_VERSION } from '../shared/protocol';
import { cn } from '../lib/utils';
import { useFullTab } from '../lib/full-tab';
type Props = {
  backupRequest?: number;
  incomingFullFile?: File;
  onIncomingConsumed?: () => void;
  statusRequest?: number;
  /** Opens settings at a section from elsewhere in the panel (Bookmarks, AI…). */
  sectionRequest?: { section: string; at: number };
  state: State;
  run: (command: Command) => Promise<boolean>;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  activeWorkspace: string;
  /** Shows a workspace in the panel. */
  onSwitchWorkspace: (id: string) => void;
  onImport: () => void;
  onExport: (workspaceId?: string) => void;
  onRecovery: () => void;
  /** The panel's error banner, shown here because the full-screen dialog covers it. */
  error?: React.ReactNode;
  /** The panel's message with Undo, for the same reason. */
  toast?: React.ReactNode;
  /** Shows a message in the panel's error banner (the `error` above). */
  onError?: (message: string) => void;
};
/** Sections grouped by what they are about; the narrow panel shows them as one row of chips. */
const groups = [
  { name: 'General', sections: ['Appearance', 'Behaviour'] },
  { name: 'Tabs & folders', sections: ['Workspaces', 'Statuses'] },
  { name: 'Bookmarks', sections: ['Bookmarks'] },
  { name: 'Time tracking', sections: ['Tracker', 'Work day'] },
  { name: 'Advanced', sections: ['AI', 'Data', 'About'] },
] as const;
type Section = (typeof groups)[number]['sections'][number];
const isSection = (value: string | null): value is Section =>
  groups.some((g) => (g.sections as readonly string[]).includes(value ?? ''));
/** The section the settings tab shows; the panel hands over the one it was on. */
const TAB_SECTION = 'nested-settings-section';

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
          <p className="pt-1 leading-snug">{more}</p>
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
  // In a tab of its own the page is only settings, so the panel stays free to show the effect.
  const fullTab = useFullTab('settings');
  const { inside } = fullTab;
  const [opened, setOpen] = useState(false);
  const open = inside || opened;
  const [section, setSection] = useState<Section>(() => {
    const saved = inside ? localStorage.getItem(TAB_SECTION) : null;
    return isSection(saved) ? saved : 'Appearance';
  });
  useEffect(() => {
    if (!inside) return;
    localStorage.setItem(TAB_SECTION, section);
    document.title = `${t('Settings')} · Side Buddy Manager`;
  }, [inside, section, language]);
  useEffect(() => {
    if (props.backupRequest) {
      setSection('Data');
      setOpen(true);
    }
  }, [props.backupRequest]);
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
  const [saving, setSaving] = useState(false);
  /** The tab list was just read again; the button says so in place of its name. */
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    if (!synced) return;
    const timer = setTimeout(() => setSynced(false), 4000);
    return () => clearTimeout(timer);
  }, [synced]);
  const leave = (action: () => void) => {
    setOpen(false);
    action();
  };
  const setError = (message: string) => props.onError?.(message);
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
          className="buddy-trigger relative shrink-0 text-muted-foreground"
        >
          <SideBuddyLogo className="size-6" />
          {/* The logo alone does not read as a button; the gear says it opens settings. */}
          <span
            aria-hidden
            className="absolute -right-1 -bottom-1 grid size-3.5 place-items-center rounded-full border border-border bg-background text-foreground shadow-sm"
          >
            <SettingsIcon className="size-2.5" />
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={!inside}
        // A tab that just opened should not greet with a focus ring.
        onOpenAutoFocus={inside ? (event) => event.preventDefault() : undefined}
        className="top-0 left-0 flex h-dvh w-full max-w-none *:data-[slot=dialog-close]:top-2 *:data-[slot=dialog-close]:right-2 *:data-[slot=dialog-close]:size-7 translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none data-[state=closed]:zoom-out-100 data-[state=closed]:slide-out-to-right-4 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-right-4 sm:max-w-none"
        aria-describedby="general-settings-description"
      >
        <DialogHeader
          className={cn(
            'h-11 shrink-0 justify-center px-3 text-left',
            inside && 'mx-auto w-full max-w-[52rem]',
          )}
        >
          <DialogTitle className="text-[13px] leading-tight font-semibold">
            {t('Settings')}
          </DialogTitle>
          <DialogDescription id="general-settings-description" className="sr-only">
            {t('Make Side Buddy Manager feel like yours.')}
          </DialogDescription>
        </DialogHeader>
        {!inside && (
          <Button
            variant="ghost"
            size="icon-xs"
            data-settings-tab
            className="absolute top-2 right-11 size-7 text-muted-foreground hover:text-foreground"
            aria-label={fullTab.isOpen ? t('Go to the settings tab') : t('Open settings in a tab')}
            title={
              fullTab.isOpen
                ? t('Go to the settings tab')
                : t('Open settings in a tab and see changes here at once')
            }
            onClick={() => {
              // An open settings tab keeps the section it is on.
              if (!fullTab.isOpen) localStorage.setItem(TAB_SECTION, section);
              setOpen(false);
              void fullTab.show();
            }}
          >
            <Expand className="size-4" />
          </Button>
        )}
        {props.error && <div className="shrink-0 px-3 pb-1">{props.error}</div>}
        {/* In a tab there is room for the groups as a column beside the settings. */}
        <div
          className={
            inside
              ? 'mx-auto flex min-h-0 w-full max-w-[52rem] flex-1 flex-col sm:flex-row sm:gap-4'
              : 'contents'
          }
        >
          <nav
            aria-label={t('Settings sections')}
            className={cn(
              'settings-tabs mx-3 mt-1 mb-2 flex shrink-0 flex-wrap gap-0.5 rounded-lg bg-card p-0.5',
              inside &&
                'sm:mt-2 sm:mr-0 sm:w-48 sm:flex-col sm:flex-nowrap sm:gap-1.5 sm:self-start sm:p-1.5',
            )}
          >
            {groups.map((group) => (
              <div
                key={group.name}
                className={cn(
                  'contents',
                  inside &&
                    'sm:flex sm:flex-col sm:gap-0.5 sm:border-border sm:not-first:border-t sm:not-first:pt-1.5',
                )}
              >
                <span className="sr-only">{t(group.name)}</span>
                {group.sections.map((name) => (
                  <Button
                    key={name}
                    variant="ghost"
                    size="xs"
                    aria-pressed={name === section}
                    className={cn(
                      inside && 'sm:h-7 sm:justify-start sm:px-2.5 sm:text-xs',
                      'relative isolate h-6 shrink-0 rounded-md px-2 text-2xs font-medium transition-colors duration-150',
                      name === section
                        ? 'text-foreground hover:bg-transparent'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => setSection(name)}
                  >
                    {name === section && <Pill id="settings-section" />}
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
              {section === 'Workspaces' && (
                <WorkspaceSettings
                  state={props.state}
                  run={props.run}
                  activeWorkspace={props.activeWorkspace}
                  onOpen={inside ? undefined : (id) => leave(() => props.onSwitchWorkspace(id))}
                />
              )}
              {section === 'Statuses' && <StatusSettings state={props.state} run={props.run} />}
              {section === 'Tracker' && (
                <div className="settings-tracker">
                  <TrackerPreferences />
                </div>
              )}
              {section === 'Work day' && <WorkdaySettings />}
              {section === 'Appearance' && (
                <section aria-label={t('Appearance settings')} className="space-y-3">
                  {/* An open row: its edges line up with the headings below. */}
                  <div className="-mx-3">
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
                  <MenuPositionSetting />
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
                <BehaviourSettings
                  state={props.state}
                  saving={saving}
                  preference={preference}
                  setError={setError}
                />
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
                      <div className="space-y-1">
                        <h3 className="text-xs font-medium">{t('Workspaces as a JSON file')}</h3>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {t(
                            'A file with your workspaces, folders and saved links only, to move them to another browser or share one workspace. Settings, activity and tasks are not in it; Full backup above keeps everything.',
                          )}
                        </p>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {t(
                            'Importing adds the saved links to what you have, without deleting anything. Routing rules from the file arrive turned off.',
                          )}
                        </p>
                      </div>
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
                  </div>
                  <section
                    className="settings-card space-y-2 px-3 py-2 [&>*]:border-t-0!"
                    aria-label={t('Maintenance')}
                  >
                    <h3 className="text-xs font-medium">{t('Maintenance')}</h3>
                    <div className="grid gap-2">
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
                            setSynced(await props.run({ type: 'reconcile' }));
                          } finally {
                            setSaving(false);
                          }
                        }}
                      >
                        {synced ? <Check className="size-3.5" /> : null}
                        {synced
                          ? t('The tab list matches Chrome')
                          : t('Re-read the tab list from Chrome')}
                      </Button>
                      <DiagnosticsButton />
                    </div>
                  </section>
                  <StorageUsage />
                  <p className="text-[11px] text-muted-foreground">
                    Side Buddy Manager v{BUILD_VERSION} {t('· Stored locally')}
                  </p>
                </section>
              )}
            </m.div>
          </div>
        </div>
        {props.toast}
      </DialogContent>
    </Dialog>
  );
}
