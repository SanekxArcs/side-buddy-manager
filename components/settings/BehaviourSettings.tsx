import type { ReactNode } from 'react';
import { Archive, Bot, Copy, FolderTree, Keyboard, ListChecks, Volume2 } from 'lucide-react';
import { t } from '../../lib/i18n';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Switch } from '../ui/switch';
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
} from '../../lib/media';
import { VOLUME_MODES, type VolumeMode } from '../../lib/volume-scale';
import {
  LANGUAGE_NAMES,
  setTaskListPlace,
  setTaskListRows,
  setTaskSnooze,
  setTasksEnabled,
  setVoiceLanguage,
  useTaskListPlace,
  useTaskListRows,
  useTaskSnooze,
  useTasksEnabled,
  useVoiceLanguage,
  type TaskListPlace,
  type VoiceLanguage,
} from '../../lib/use-tasks';
import { ARCHIVE_AFTER_DAYS } from '../../core/folder-archive';
import { SNOOZE_CHOICES, TASK_ROW_CHOICES } from '../../core/task-service';
import type { ClosedInChrome, State } from '../../core/model';
import { CompactSelect } from '../CompactControls';
import type { Command } from '../../core/engine';
import { SettingOption, SettingsSection } from './SettingOption';
import { HabitWallSyncOption } from './HabitWallSyncOption';

/** The snooze lengths as the setting names them. */
const SNOOZE_LABELS: Record<(typeof SNOOZE_CHOICES)[number], string> = {
  15: '15 minutes',
  30: '30 minutes',
  60: '1 hour',
  180: '3 hours',
  1440: 'Until tomorrow',
};
import { previews } from './previews';
import { VolumeCurves } from './VolumeCurves';
import { useBookmarkAccess } from '../../lib/use-bookmarks';

const VOLUME_MODE_LABELS: Record<VolumeMode, string> = {
  linear: 'Linear',
  fine: 'Custom',
  perceptual: 'Perceptual',
};

type Preferences = Extract<Command, { type: 'preferences' }>;

/** "After 15 min", "After 2 h", "After 3 days" or "Off". */
function after(minutes: number) {
  if (!minutes) return t('Off');
  if (minutes === 1440) return t('After 1 day');
  if (minutes >= 1440) return t('After {0} days', [minutes / 1440]);
  if (minutes >= 60) return t('After {0} h', [minutes / 60]);
  return t('After {0} min', [minutes]);
}

function TimeSelect({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
  format,
}: {
  id: string;
  label: string;
  value: number;
  options: number[];
  disabled?: boolean;
  onChange: (value: number) => void;
  format: (value: number) => string;
}) {
  return (
    <Select value={String(value)} disabled={disabled} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger id={id} aria-label={label} className="compact-select w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={String(option)}>
            {format(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Settings → Behaviour: the panel's switches sorted into sections by what they affect. Each
 * section opens like an accordion, and each setting shows what Off and On do, with a drawing.
 */
export function BehaviourSettings({
  state,
  saving,
  preference,
  setError,
}: {
  state: State;
  saving: boolean;
  preference: (patch: Preferences) => Promise<void>;
  setError: (message: string) => void;
}) {
  // Drawings of the menu bar match it: no Bookmarks view without bookmark access.
  const art = previews({ bookmarks: useBookmarkAccess() !== false });
  const mediaControls = useMediaControls();
  const mediaPanel = useMediaPanel();
  const volumeSnap = useVolumeSnap();
  const volumeTenths = useVolumeTenths();
  const volumeMode = useVolumeMode();
  const tasksEnabled = useTasksEnabled();
  const taskPlace = useTaskListPlace();
  const taskRows = useTaskListRows();
  const taskSnooze = useTaskSnooze();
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
  const toggle = (id: string, checked: boolean, change: (value: boolean) => void) => (
    <Switch id={id} checked={checked} disabled={saving} onCheckedChange={change} />
  );
  const count = (...values: boolean[]) => values.filter(Boolean).length;

  const foldersFirst = !!state.foldersFirst,
    nestByOpener = !!state.nestByOpener,
    groupFromPins = state.groupFromPins !== false,
    workspacePicker = state.showWorkspacePicker !== false,
    closeButton = state.showCloseButton === true,
    switchToExisting = state.switchToExisting !== false,
    preventDuplicates = state.preventDuplicates !== false,
    closeBlankTabs = state.closeBlankTabs !== false,
    closedInChrome = state.closedInChrome ?? 'workspace',
    archiveDays = state.archiveAfterDays ?? ARCHIVE_AFTER_DAYS,
    sleepMinutes = state.sleepAfterMinutes ?? 0,
    staleDays = state.staleTabDays ?? 0,
    agentGroups = state.agentGroups !== false,
    agentClose = state.agentCloseAfterMinutes ?? 0;

  return (
    <section aria-label={t('Behaviour settings')} className="space-y-2">
      <p className="px-1 text-[11px] leading-snug text-muted-foreground">
        {t(
          'Open a section to see its settings. Each one shows what happens when it is off and when it is on; the outlined card is the current choice.',
        )}
      </p>
      <SettingsSection
        id="tree"
        icon={<FolderTree />}
        title={t('Tree and folders')}
        description={t('How folders and tabs are ordered and grouped.')}
        enabled={count(foldersFirst, nestByOpener, groupFromPins, workspacePicker)}
        total={4}
      >
        <SettingOption
          id="settings-folders-first"
          label={t('Folders on top')}
          summary={t('Folders stay above tabs in every workspace.')}
          active={foldersFirst}
          off={t(
            'Folders and tabs keep the order they were added in, so a tab can sit between folders.',
          )}
          on={t(
            'New and moved-in tabs go below the folders. A tab stays between folders only when you drag it there.',
          )}
          preview={art.foldersFirst}
          control={toggle(
            'settings-folders-first',
            foldersFirst,
            (value) => void preference({ type: 'preferences', foldersFirst: value }),
          )}
        />
        <SettingOption
          id="settings-nest-opener"
          label={t('Nest by opener')}
          summary={t('Indent a tab under the tab it was opened from.')}
          active={nestByOpener}
          off={t('A tab opened from another one is placed right after it, at the same level.')}
          on={t(
            'It is also indented under that tab with a small arrow. Both stay in the same folder.',
          )}
          preview={art.nestByOpener}
          control={toggle(
            'settings-nest-opener',
            nestByOpener,
            (value) => void preference({ type: 'preferences', nestByOpener: value }),
          )}
        />
        <SettingOption
          id="settings-group-pins"
          label={t('Group tabs opened from pins')}
          summary={t('A tab opened from a pinned tab goes into a folder named after the pin.')}
          active={groupFromPins}
          off={t('A tab opened from a pin lands in the open folder, like any other new tab.')}
          on={t(
            'A folder named after the pin appears first in its workspace and collects the tabs the pin opens. It disappears once it is empty.',
          )}
          preview={art.groupFromPins}
          control={toggle(
            'settings-group-pins',
            groupFromPins,
            (value) => void preference({ type: 'preferences', groupFromPins: value }),
          )}
        />
        <SettingOption
          id="settings-show-workspace-picker"
          label={t('Show workspace picker')}
          active={workspacePicker}
          off={t('The row is hidden and the panel shows a single workspace.')}
          on={t(
            'A row at the top of the panel shows the current workspace. Click it to switch to another one.',
          )}
          preview={art.workspacePicker}
          control={toggle(
            'settings-show-workspace-picker',
            workspacePicker,
            (value) => void preference({ type: 'preferences', showWorkspacePicker: value }),
          )}
        />
      </SettingsSection>

      <SettingsSection
        id="duplicates"
        icon={<Copy />}
        title={t('Opening pages and duplicates')}
        description={t('What happens when a page you open is already open or saved.')}
        enabled={count(switchToExisting, preventDuplicates, closeBlankTabs)}
        total={3}
      >
        <SettingOption
          id="settings-switch-existing"
          label={t('Switch to an open copy')}
          summary={t('For saved links you open from the tree.')}
          active={switchToExisting}
          off={t(
            'Every click on a saved link opens a new tab, even when the page is already open.',
          )}
          on={t('Chrome jumps to the tab that already has this address, in any window.')}
          preview={art.switchToExisting}
          control={toggle(
            'settings-switch-existing',
            switchToExisting,
            (value) => void preference({ type: 'preferences', switchToExisting: value }),
          )}
        />
        <SettingOption
          id="settings-prevent-duplicates"
          label={t('Prevent duplicates')}
          summary={t(
            'For links, bookmarks, pages from other apps and addresses typed in a new tab.',
          )}
          active={preventDuplicates}
          off={t('Every page opens as a new tab next to the one it came from.')}
          on={t(
            "An open copy is shown and the new tab closes; a saved link becomes the new tab, in its own folder. Pinned tabs, archived folders and tabs restored at startup are left alone. A copy you make on purpose stays: Chrome's Duplicate, a middle click on Reload, or Duplicate in the panel. Tabs in an AI agent's group are never checked or closed.",
          )}
          preview={art.preventDuplicates}
          control={toggle(
            'settings-prevent-duplicates',
            preventDuplicates,
            (value) => void preference({ type: 'preferences', preventDuplicates: value }),
          )}
        />
        <SettingOption
          id="settings-close-blank-tabs"
          label={t('Close empty tabs')}
          summary={t('For about:blank pages and extra New Tab pages.')}
          active={closeBlankTabs}
          off={t('Empty tabs stay open until you close them.')}
          on={t(
            "about:blank tabs in the background close after a few seconds, and each window keeps only one New Tab page. The tab you are viewing, pinned tabs and pages still loading are left alone. Tabs in an AI agent's group are never checked or closed.",
          )}
          preview={art.closeBlankTabs}
          control={toggle(
            'settings-close-blank-tabs',
            closeBlankTabs,
            (value) => void preference({ type: 'preferences', closeBlankTabs: value }),
          )}
        />
      </SettingsSection>

      <SettingsSection
        id="cleanup"
        icon={<Archive />}
        title={t('Closing and cleanup')}
        description={t('Closing tabs, and tidying what you no longer use.')}
        enabled={count(
          closedInChrome !== 'workspace',
          closeButton,
          !!archiveDays,
          !!sleepMinutes,
          !!staleDays,
        )}
        total={5}
      >
        <SettingOption
          id="settings-closed-in-chrome"
          label={t('Tabs closed in Chrome')}
          summary={t('What stays in the panel when you close a tab in Chrome itself.')}
          active={closedInChrome !== 'workspace'}
          onLabel={t('When removed')}
          off={t(
            'Each workspace decides in its menu under On close; by default the tab stays as a saved link.',
          )}
          on={t(
            'The tab leaves the panel too and goes to Recently removed. Pinned tabs, tabs you marked or kept open, and tabs closed with their whole window stay. Remove, keep saved also keeps links you saved yourself.',
          )}
          control={
            <CompactSelect
              label={t('Tabs closed in Chrome')}
              className="w-36"
              value={closedInChrome}
              disabled={saving}
              onChange={(value) =>
                void preference({ type: 'preferences', closedInChrome: value as ClosedInChrome })
              }
              items={[
                { id: 'workspace', label: t('As in the workspace') },
                { id: 'unsaved', label: t('Remove, keep saved') },
                { id: 'all', label: t('Remove always') },
              ]}
            />
          }
        />
        <SettingOption
          id="settings-show-close-button"
          label={t('Always show Close button')}
          active={closeButton}
          off={t(
            'Only Save & close is shown. Hold it for 1.5 seconds to close the tab without saving.',
          )}
          on={t('Close sits beside Save & close and closes the tab without keeping its link.')}
          preview={art.closeButton}
          control={toggle(
            'settings-show-close-button',
            closeButton,
            (value) => void preference({ type: 'preferences', showCloseButton: value }),
          )}
        />
        <SettingOption
          id="settings-archive-days"
          label={t('Archive suggestions')}
          summary={t('Suggest archiving folders that sat unused for this long.')}
          active={!!archiveDays}
          onLabel={t('With a time set')}
          off={t('No suggestions; folders stay as they are.')}
          on={t(
            'Folders where no tab was opened for this long appear above the tree, to archive, give a status or keep. Folders with open tabs, favorites and archived folders are skipped.',
          )}
          preview={art.archive}
          control={
            <TimeSelect
              id="settings-archive-days"
              label={t('Suggest archiving folders unused for')}
              value={archiveDays}
              options={[0, 7, 14, 30, 60, 90]}
              disabled={saving}
              format={(days) => (days ? t('After {0} days', [days]) : t('Off'))}
              onChange={(value) =>
                void preference({ type: 'preferences', archiveAfterDays: value })
              }
            />
          }
        />
        <SettingOption
          id="settings-sleep-after"
          label={t('Sleep unused tabs')}
          summary={t('Unload open tabs nobody looked at for this long; they reload when opened.')}
          active={!!sleepMinutes}
          onLabel={t('With a time set')}
          off={t('Open tabs stay loaded and keep using memory until you close them.')}
          on={t(
            'Chrome keeps the tab and its address; only the page is unloaded. The tab you are viewing, tabs playing sound and tabs set to Never sleep stay loaded.',
          )}
          preview={art.sleep}
          control={
            <TimeSelect
              id="settings-sleep-after"
              label={t('Sleep tabs unused for')}
              value={sleepMinutes}
              options={[0, 15, 30, 60, 120, 240, 480, 1440]}
              disabled={saving}
              format={after}
              onChange={(value) =>
                void preference({ type: 'preferences', sleepAfterMinutes: value })
              }
            />
          }
        />
        <SettingOption
          id="settings-stale-days"
          label={t('Save & close stale tabs')}
          summary={t('Turns open tabs you forgot about into saved links.')}
          active={!!staleDays}
          onLabel={t('With a time set')}
          off={t('Open tabs stay open, however long they go unused.')}
          on={t(
            'Once an hour, tabs untouched for this long are saved and closed; the link stays in the same place. The tab you are viewing, pinned tabs, tabs playing sound and tabs set to Keep open stay.',
          )}
          preview={art.stale}
          control={
            <TimeSelect
              id="settings-stale-days"
              label={t('Save and close tabs unused for')}
              value={staleDays}
              options={[0, 3, 7, 14, 30]}
              disabled={saving}
              format={(days) => (days ? t('After {0} days', [days]) : t('Off'))}
              onChange={(value) => void preference({ type: 'preferences', staleTabDays: value })}
            />
          }
        />
        <p className="settings-row text-[11px] leading-snug text-muted-foreground">
          {t(
            'Tabs an AI agent opened and closed itself never stay behind, whatever is chosen here.',
          )}
        </p>
      </SettingsSection>

      <SettingsSection
        id="agents"
        icon={<Bot />}
        title={t('AI agent tabs')}
        description={t('Tab groups that AI agents such as Claude open in Chrome.')}
        enabled={count(agentGroups, !!agentClose)}
        total={2}
      >
        <SettingOption
          id="settings-agent-groups"
          label={t('Agent tab groups')}
          summary={t(
            'List tab groups opened by AI agents in their own Agents section below the tree.',
          )}
          active={agentGroups}
          off={t('Agent groups are listed with your other folders.')}
          on={t(
            'A group whose name starts with an emoji, like Claude’s ✅ and ⌛ groups, goes to Agents. Right-click a folder to move it in or out yourself.',
          )}
          preview={art.agentGroups}
          control={
            <Switch
              id="settings-agent-groups"
              aria-label={t('Agent tab groups')}
              checked={agentGroups}
              disabled={saving}
              onCheckedChange={(checked) =>
                void preference({ type: 'preferences', agentGroups: checked })
              }
            />
          }
        />
        <SettingOption
          id="settings-agent-close"
          label={t('Close idle agent groups')}
          summary={t(
            'Close the tabs of an agent group once nothing changed in it for this long. Tabs the agent took from your folders go back there.',
          )}
          active={!!agentClose}
          onLabel={t('With a time set')}
          off={t('Agent groups stay open until you close them.')}
          on={t(
            'The clock restarts whenever the agent changes the group or you look at one of its tabs. Closed tabs go to Recently removed; saved links, tabs playing sound, Keep open tabs and the tab you are viewing stay.',
          )}
          preview={art.agentClose}
          control={
            <TimeSelect
              id="settings-agent-close"
              label={t('Close agent groups idle for')}
              value={agentClose}
              options={[0, 15, 30, 60, 180, 720, 1440, 4320]}
              disabled={saving}
              format={after}
              onChange={(value) =>
                void preference({ type: 'preferences', agentCloseAfterMinutes: value })
              }
            />
          }
        />
      </SettingsSection>

      <SettingsSection
        id="tasks"
        icon={<ListChecks />}
        title={t('Tasks and habits')}
        description={t('To-dos with deadlines and reminders, and daily habits.')}
        enabled={count(tasksEnabled, tasksEnabled && taskPlace !== 'off')}
        total={2}
      >
        <SettingOption
          id="settings-tasks"
          label={t('Tasks and habits')}
          summary={t(
            'A Tasks view next to Tabs, Bookmarks and Tracker: to-dos with deadlines and reminders, and habits you tick off day by day.',
          )}
          active={tasksEnabled}
          off={t('The Tasks view and reminders are hidden. Your tasks are kept.')}
          on={t(
            'Tasks can belong to a workspace, a folder or a tab. Folders show how many open tasks they hold. Reminders use Chrome notifications.',
          )}
          preview={art.tasks}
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
          <SettingOption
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
        {tasksEnabled && taskPlace !== 'off' && (
          <SettingOption
            id="settings-tasks-rows"
            label={t('Rows before scrolling')}
            summary={t(
              'How many tasks and habits the list in the tabs view shows at once. When there are more, the list scrolls inside.',
            )}
            control={
              <Select
                value={String(taskRows)}
                onValueChange={(value) =>
                  void setTaskListRows(Number(value)).catch(() =>
                    setError('Could not change Tasks. Please try again.'),
                  )
                }
              >
                <SelectTrigger
                  id="settings-tasks-rows"
                  aria-label={t('Rows before scrolling')}
                  className="compact-select w-36"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_ROW_CHOICES.map((rows) => (
                    <SelectItem key={rows} value={String(rows)}>
                      {rows}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        )}
        {tasksEnabled && (
          <SettingOption
            id="settings-tasks-snooze"
            label={t('Snooze reminders for')}
            summary={t(
              'What the second button on a reminder does. Until tomorrow puts a task off by a day; a habit or a daily reminder just waits for its next day.',
            )}
            control={
              <Select
                value={String(taskSnooze)}
                onValueChange={(value) =>
                  void setTaskSnooze(Number(value)).catch(() =>
                    setError('Could not change Tasks. Please try again.'),
                  )
                }
              >
                <SelectTrigger
                  id="settings-tasks-snooze"
                  aria-label={t('Snooze reminders for')}
                  className="compact-select w-36"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SNOOZE_CHOICES.map((minutes) => (
                    <SelectItem key={minutes} value={String(minutes)}>
                      {t(SNOOZE_LABELS[minutes])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        )}
        {tasksEnabled && (
          <SettingOption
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
                  {(Object.keys(LANGUAGE_NAMES) as (keyof typeof LANGUAGE_NAMES)[]).map((code) => (
                    <SelectItem key={code} value={code}>
                      {LANGUAGE_NAMES[code]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        )}
        {tasksEnabled && <HabitWallSyncOption setError={setError} />}
      </SettingsSection>

      <SettingsSection
        id="media"
        icon={<Volume2 />}
        title={t('Sound and media')}
        description={t('Controls for tabs that play sound, and the volume bar.')}
        enabled={count(mediaControls, mediaPanel, volumeSnap, volumeTenths)}
        total={4}
      >
        <SettingOption
          id="settings-media-controls"
          label={t('Media controls')}
          active={mediaControls}
          off={t('Tabs playing sound show only the speaker and mute.')}
          on={t(
            'Play/pause, previous and next appear on the tab, with a volume bar when you hover the speaker. Chrome asks once for access to sites, because the buttons work inside the page.',
          )}
          preview={art.mediaControls}
          control={
            <Switch
              id="settings-media-controls"
              checked={mediaControls}
              onCheckedChange={(value) => void changeMediaControls(value)}
            />
          }
        />
        <SettingOption
          id="settings-media-panel"
          label={t('Always show the sound panel')}
          active={mediaPanel}
          off={t('Click the speaker in the header to see what is playing.')}
          on={t(
            'The panel opens by itself when a tab makes sound and closes when nothing is playing, paused or muted.',
          )}
          preview={art.mediaPanel}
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
        <SettingOption
          id="settings-volume-snap"
          label={t('Snap volume to marks')}
          active={volumeSnap}
          off={t('The bar stops at any whole percent.')}
          on={t(
            'The volume bar stops at 0, 1 and every 5 %, or at every 1 % up to 10 and every 10 % above in Custom mode.',
          )}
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
        <SettingOption
          id="settings-volume-tenths"
          label={t('Change volume in 0.1 % steps')}
          active={volumeTenths}
          off={t('The volume moves in whole percents.')}
          on={t(
            'Dragging and the arrow keys move the volume by 0.1 %, and the number shows one decimal. Snapping to marks turns off. YouTube and some players round to whole percents.',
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
        <SettingOption
          id="settings-volume-mode"
          label={t('Volume bar')}
          summary={t(
            'Linear spreads 0–100 % evenly. Custom gives 0–10 % the left half. Perceptual moves evenly in loudness.',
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
        >
          <VolumeCurves mode={volumeMode} />
          <p className="text-[11px] leading-snug text-muted-foreground">
            {t(
              'Perceptual follows decibels, the way loudness is heard, and shows how far along the bar you are rather than the raw volume: half way is about −35 dB. Switching modes keeps the current volume.',
            )}
          </p>
        </SettingOption>
      </SettingsSection>

      <SettingsSection
        id="shortcuts"
        icon={<Keyboard />}
        title={t('Keyboard shortcuts')}
        description={t('Keys for search and other panel commands.')}
      >
        <Shortcuts />
      </SettingsSection>

      <p className="px-1 pt-1 text-[11px] leading-snug text-muted-foreground">
        {t(
          'Folder colors, icons, statuses, routing rules and Chrome group mapping are in each folder’s menu.',
        )}
      </p>
    </section>
  );
}

function Shortcuts(): ReactNode {
  return (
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
          onClick={() => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        >
          {t('Open keyboard shortcuts')}
        </Button>
      </div>
    </div>
  );
}
