import { t, useLanguage, errorText, type Language } from '../lib/i18n';
import { StatusSettings } from './StatusSettings';
import { DuplicateManager } from './DuplicateManager';
import { FullBackupControls } from './FullBackupControls';
import { TrackerPreferences } from './ActivityTracker';
import { WorkBuddyConnection } from './WorkBuddyConnection';
import { useEffect, useState } from 'react';
import { Check, Settings2 } from 'lucide-react';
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
import { AISettings } from './AISettings';
import { useBookmarks } from '../lib/use-bookmarks';
import { themes, type Theme } from '../lib/theme';
import { children, type State, type ClosePolicy } from '../core/model';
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
  { name: 'General', sections: ['Appearance', 'Search'] },
  { name: 'Tabs & folders', sections: ['Workspaces', 'Statuses', 'Duplicates'] },
  { name: 'Time tracking', sections: ['Tracker', 'Work Buddy'] },
  { name: 'Advanced', sections: ['AI', 'Data'] },
] as const;
type Section = (typeof groups)[number]['sections'][number];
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
  const [workspaceId, setWorkspaceId] = useState(props.activeWorkspace);
  const [saving, setSaving] = useState(false);
  const bookmarks = useBookmarks();
  const workspaces = children(props.state, null);
  const workspace = workspaces.find((n) => n.id === workspaceId) ?? workspaces[0];
  const leave = (action: () => void) => {
    setOpen(false);
    action();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) setWorkspaceId(props.activeWorkspace);
      }}
    >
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
                <p className="hidden px-2 pb-0.5 text-[10px] font-medium text-muted-foreground uppercase min-[520px]:block">
                  {t(group.name)}
                </p>
                {group.sections.map((name) => (
                  <Button
                    key={name}
                    variant="ghost"
                    size="xs"
                    aria-pressed={name === section}
                    className="relative isolate h-6 px-2 text-[10px] min-[520px]:h-7 min-[520px]:w-full min-[520px]:justify-start min-[520px]:text-xs"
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
                  <label className="block space-y-1">
                    <span>{t('Language')}</span>
                    <select
                      aria-label={t('Language')}
                      className="h-7 w-full rounded-md border border-input bg-background px-2 text-xs"
                      value={language}
                      onChange={(e) => changeLanguage(e.target.value as Language)}
                    >
                      <option value="en">English</option>
                      <option value="uk">Українська</option>
                      <option value="pl">Polski</option>
                    </select>
                  </label>
                  <div>
                    <h3 className="font-medium">{t('Theme')}</h3>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t('Applied instantly to the panel and search. Saved on this browser.')}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {themes.map((item) => (
                      <button
                        key={item.id}
                        aria-label={t('Theme {0}', [t(item.name)])}
                        aria-pressed={props.theme === item.id}
                        onClick={() => props.onThemeChange(item.id)}
                        className={cn(
                          'min-w-0 rounded-lg border p-2 text-left hover:bg-muted/50',
                          props.theme === item.id && 'border-primary bg-accent',
                        )}
                      >
                        <span
                          className="mb-2 flex h-9 items-center gap-1 rounded border px-2"
                          style={{ backgroundColor: item.background }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.accent }}
                          />
                          <span
                            className="h-1 w-8 rounded"
                            style={{ backgroundColor: item.accent, opacity: 0.65 }}
                          />
                        </span>
                        <span className="flex items-center justify-between gap-1 text-[11px]">
                          {t(item.name)}
                          {props.theme === item.id && (
                            <Check className="size-3 shrink-0 text-primary" />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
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
              {section === 'Search' && (
                <section aria-label={t('Search settings')} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="settings-bookmarks" className="font-medium">
                      {t('Search Chrome bookmarks')}
                    </label>
                    <Switch
                      id="settings-bookmarks"
                      checked={bookmarks.enabled}
                      onCheckedChange={() => void bookmarks.toggle()}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Include bookmarks alongside tabs, folders and projects. Access is optional; your bookmarks are never edited.',
                    )}
                  </p>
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
                  <div className="rounded-lg border p-3 text-[11px] text-muted-foreground">
                    {t('Open quick search with')}{' '}
                    <kbd className="font-medium text-foreground">Alt + Shift + K</kbd>
                    {t('. Change extension shortcuts in Chrome → Extensions → Keyboard shortcuts.')}
                  </div>
                </section>
              )}
              {section === 'Workspaces' && workspace && (
                <section aria-label={t('Workspace settings')} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="settings-folders-first" className="font-medium">
                      {t('Folders on top')}
                    </label>
                    <Switch
                      id="settings-folders-first"
                      checked={!!props.state.foldersFirst}
                      disabled={saving}
                      onCheckedChange={async (value) => {
                        setSaving(true);
                        try {
                          await props.run({ type: 'preferences', foldersFirst: value });
                        } finally {
                          setSaving(false);
                        }
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'In every workspace, folders stay above tabs and keep your order. New and moved-in tabs go below them; a tab stays between folders only when you drag it there.',
                    )}
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="settings-archive-days" className="font-medium">
                      {t('Archive suggestions')}
                    </label>
                    <Select
                      value={String(props.state.archiveAfterDays ?? ARCHIVE_AFTER_DAYS)}
                      disabled={saving}
                      onValueChange={async (value) => {
                        setSaving(true);
                        try {
                          await props.run({ type: 'preferences', archiveAfterDays: Number(value) });
                        } finally {
                          setSaving(false);
                        }
                      }}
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
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Folders where no tab was opened for this long appear above the tree, to archive, give a status or keep. Folders with open tabs, favorites and archived folders are skipped.',
                    )}
                  </p>
                  <div className="space-y-1">
                    <label htmlFor="settings-workspace">{t('Workspace')}</label>
                    <Select value={workspace.id} onValueChange={setWorkspaceId}>
                      <SelectTrigger
                        id="settings-workspace"
                        aria-label={t('Settings workspace')}
                        className="compact-select w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {workspaces.map((n) => (
                          <SelectItem value={n.id} key={n.id}>
                            {n.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="settings-close-policy">{t('When a tab closes')}</label>
                    <Select
                      value={workspace.closePolicy}
                      disabled={saving}
                      onValueChange={async (value) => {
                        setSaving(true);
                        try {
                          await props.run({
                            type: 'edit',
                            id: workspace.id,
                            closePolicy: value as ClosePolicy,
                          });
                        } finally {
                          setSaving(false);
                        }
                      }}
                    >
                      <SelectTrigger
                        id="settings-close-policy"
                        aria-label={t('Settings close policy')}
                        className="compact-select w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ask">{t('Ask')}</SelectItem>
                        <SelectItem value="save">{t('Save')}</SelectItem>
                        <SelectItem value="remove">{t('Remove')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Ask keeps closures pending for your decision. Save keeps a link to reopen; Remove clears unsaved entries. Saved home tabs remain available.',
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      'Folder colors, icons, statuses, routing rules and Chrome group mapping are in each folder’s menu.',
                    )}
                  </p>
                </section>
              )}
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
                  <p className="text-[10px] text-muted-foreground">
                    Nested Tabs v{BUILD_VERSION} {t(' · Stored locally')}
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
