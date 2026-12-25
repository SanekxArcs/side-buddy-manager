import { useRef, useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { SOUND_KINDS, type SoundKind } from '../../core/workday';
import { t, errorText, readLanguage } from '../../lib/i18n';
import { capital } from '../tasks/format';
import { featureRequest } from '../../shared/features';
import { cn } from '../../lib/utils';
import { setWorkdaySettings, useWorkdaySettings } from '../../lib/use-workday';
import { playWorkdaySound } from '../../lib/workday-sound';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Switch } from '../ui/switch';
import { enableWorkday } from './WorkdayView';

function Row({
  id,
  label,
  summary,
  control,
  children,
}: {
  id: string;
  label: string;
  summary?: string;
  control?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="settings-row space-y-1" data-setting={id}>
      <div className="setting-line">
        <label htmlFor={id} className="text-xs leading-tight font-medium">
          {label}
        </label>
        <div className="setting-control gap-1">{control}</div>
      </div>
      {summary && <p className="text-2xs leading-snug text-muted-foreground">{summary}</p>}
      {children}
    </div>
  );
}

/** A whole number of minutes; saved when the field is left, kept inside its limits. */
function Minutes({
  id,
  value,
  max = 1440,
  unit = t('min'),
  onChange,
}: {
  id: string;
  value: number;
  max?: number;
  /** Said after the field, so the label does not have to. */
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    // One group, so a wrapped row never parts the number from its unit.
    <span className="flex items-center gap-1">
      <Input
        id={id}
        key={value}
        inputMode="numeric"
        defaultValue={value}
        aria-describedby={`${id}-unit`}
        className="w-14 px-1.5 text-right tabular-nums"
        onBlur={(e) => {
          const next = Math.round(Number(e.target.value));
          if (Number.isFinite(next) && next >= 1 && next <= max && next !== value) onChange(next);
          else e.target.value = String(value);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <span
        id={`${id}-unit`}
        className="min-w-[4.25rem] text-2xs whitespace-nowrap text-muted-foreground"
      >
        {unit}
      </span>
    </span>
  );
}
const Time = ({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) => (
  <Input
    id={id}
    type="time"
    value={value}
    className="time-field w-14 px-1.5 text-center"
    onClick={(e) => e.currentTarget.showPicker?.()}
    onChange={(e) => e.target.value && onChange(e.target.value)}
  />
);

const SOUND_LABEL: Record<SoundKind, string> = {
  off: 'No sound',
  soft: 'Soft chime',
  bell: 'Bell',
  pop: 'Pop',
};

/** Brings the history over from the Work Buddy desktop app's backup file. */
function WorkBuddyImport() {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const load = async (file: File | undefined) => {
    if (!file) return;
    setStatus('');
    try {
      const result = await featureRequest<{ added: number; skipped: number }>({
        type: 'workdayImport',
        file: JSON.parse(await file.text()),
      });
      setFailed(false);
      setStatus(t('Added {0} days; {1} were already here.', [result.added, result.skipped]));
    } catch (e) {
      setFailed(true);
      setStatus(
        e instanceof SyntaxError
          ? t('This is not a Work Buddy backup file.')
          : errorText(e instanceof Error ? e.message : String(e)),
      );
    }
    if (input.current) input.current.value = '';
  };
  return (
    <div className="settings-card">
      <Row
        id="workday-import"
        label={t('Import from Work Buddy')}
        summary={t(
          'Choose the backup file from Work Buddy (Settings → Backup). Days, lunch and breaks, overtime already taken back, hours per project and the schedule come over; days already here stay as they are.',
        )}
        control={
          <Button type="button" size="xs" variant="outline" onClick={() => input.current?.click()}>
            {t('Choose file')}
          </Button>
        }
      >
        <input
          ref={input}
          id="workday-import"
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => void load(e.target.files?.[0])}
        />
        {status && (
          <p
            role="status"
            className={cn('text-2xs', failed ? 'text-destructive-text' : 'text-muted-foreground')}
          >
            {status}
          </p>
        )}
      </Row>
    </div>
  );
}

/** Settings of the work day: the schedule, lunch, breaks, time away and the reminder sound. */
export function WorkdaySettings() {
  const s = useWorkdaySettings();
  const save = setWorkdaySettings;
  // Monday first, as the calendar shows the week; the numbers are Date#getDay's.
  const weekdays = [1, 2, 3, 4, 5, 6, 0];
  const dayName = (n: number) =>
    capital(
      new Intl.DateTimeFormat(readLanguage(), { weekday: 'short' }).format(
        new Date(2024, 0, 7 + n),
      ),
    );
  return (
    <section aria-label={t('Work day settings')} className="space-y-3">
      <div className="settings-card">
        <Row
          id="workday-enabled"
          label={t('Work day')}
          summary={t(
            'A manual timer beside the automatic tracker: start and end the day, take lunch and breaks, see hours and overtime. The tracker keeps recording pages as before.',
          )}
          control={
            <Switch
              id="workday-enabled"
              checked={s.enabled}
              onCheckedChange={(on) => void enableWorkday(on)}
            />
          }
        />
      </div>
      <fieldset
        disabled={!s.enabled}
        className={cn('min-w-0 space-y-3', !s.enabled && 'opacity-60')}
      >
        <div className="settings-card">
          <Row
            id="workday-start"
            label={t('Working hours')}
            summary={t('The length of a day: work after it counts as overtime.')}
            control={
              <>
                <Time
                  id="workday-start"
                  value={s.startTime}
                  onChange={(startTime) => void save({ startTime })}
                />
                <span aria-hidden>–</span>
                <Time
                  id="workday-end"
                  value={s.endTime}
                  onChange={(endTime) => void save({ endTime })}
                />
              </>
            }
          />
          <Row id="workday-days" label={t('Working days')}>
            <div className="flex flex-wrap gap-1" role="group" aria-label={t('Working days')}>
              {weekdays.map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-pressed={s.days.includes(n)}
                  className="h-6 border border-border px-2 font-normal text-muted-foreground aria-pressed:active-chip aria-pressed:text-foreground"
                  onClick={() =>
                    void save({
                      days: s.days.includes(n)
                        ? s.days.filter((d) => d !== n)
                        : [...s.days, n].sort(),
                    })
                  }
                >
                  {dayName(n)}
                </Button>
              ))}
            </div>
          </Row>
          <Row
            id="workday-start-reminder"
            label={t('Remind me to start the day')}
            summary={t(
              'On working days from the start time, unless the day is marked as vacation or another day off.',
            )}
            control={
              <Switch
                id="workday-start-reminder"
                checked={s.startReminder}
                onCheckedChange={(startReminder) => void save({ startReminder })}
              />
            }
          />
          <Row
            id="workday-end-reminder"
            label={t('Remind me to end the day')}
            summary={t(
              'When the planned hours are worked. A late start or a long lunch moves it later.',
            )}
            control={
              <Switch
                id="workday-end-reminder"
                checked={s.endReminder}
                onCheckedChange={(endReminder) => void save({ endReminder })}
              />
            }
          />
        </div>

        <div className="settings-card">
          <Row
            id="workday-lunch"
            label={t('Lunch reminder')}
            control={
              <Switch
                id="workday-lunch"
                checked={s.lunch.enabled}
                onCheckedChange={(enabled) => void save({ lunch: { enabled } })}
              />
            }
          />
          <Row
            id="workday-lunch-mode"
            label={t('When')}
            control={
              <>
                <Select
                  value={s.lunch.mode}
                  onValueChange={(mode) =>
                    void save({ lunch: { mode: mode as 'clock' | 'worked' } })
                  }
                >
                  <SelectTrigger id="workday-lunch-mode" className="compact-select w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="worked">{t('After')}</SelectItem>
                    <SelectItem value="clock">{t('At a time')}</SelectItem>
                  </SelectContent>
                </Select>
                {s.lunch.mode === 'clock' ? (
                  <Time
                    id="workday-lunch-time"
                    value={s.lunch.time}
                    onChange={(time) => void save({ lunch: { time } })}
                  />
                ) : (
                  <Minutes
                    id="workday-lunch-after"
                    value={s.lunch.afterMinutes}
                    unit={t('min of work')}
                    onChange={(afterMinutes) => void save({ lunch: { afterMinutes } })}
                  />
                )}
              </>
            }
          />
          <Row
            id="workday-lunch-minutes"
            label={t('Lunch length')}
            summary={t('Lunch is not work time. A longer lunch moves the end of the day later.')}
            control={
              <Minutes
                id="workday-lunch-minutes"
                max={240}
                value={s.lunch.minutes}
                onChange={(minutes) => void save({ lunch: { minutes } })}
              />
            }
          />
        </div>

        <div className="settings-card">
          <Row
            id="workday-breaks"
            label={t('Break reminders')}
            control={
              <Switch
                id="workday-breaks"
                checked={s.breaks.enabled}
                onCheckedChange={(enabled) => void save({ breaks: { enabled } })}
              />
            }
          />
          <Row
            id="workday-break-every"
            label={t('Suggest a break after')}
            control={
              <Minutes
                id="workday-break-every"
                unit={t('min of work')}
                value={s.breaks.everyMinutes}
                onChange={(everyMinutes) => void save({ breaks: { everyMinutes } })}
              />
            }
          />
          <Row
            id="workday-break-minutes"
            label={t('Break length')}
            control={
              <Minutes
                id="workday-break-minutes"
                max={120}
                value={s.breaks.minutes}
                onChange={(minutes) => void save({ breaks: { minutes } })}
              />
            }
          />
          <Row
            id="workday-break-daily"
            label={t('Breaks a day')}
            summary={t('Once this much is used, break reminders stop for the day.')}
            control={
              <Minutes
                id="workday-break-daily"
                max={480}
                value={s.breaks.dailyMinutes}
                onChange={(dailyMinutes) => void save({ breaks: { dailyMinutes } })}
              />
            }
          />
          <Row
            id="workday-break-auto"
            label={t('Start the break by itself')}
            summary={t('Off: a reminder asks first. On: the break starts when it comes due.')}
            control={
              <Switch
                id="workday-break-auto"
                checked={s.breaks.autoStart}
                onCheckedChange={(autoStart) => void save({ breaks: { autoStart } })}
              />
            }
          />
        </div>

        <div className="settings-card">
          <Row
            id="workday-idle"
            label={t('Ask about time away')}
            summary={t(
              'After the computer was idle or locked this long, choose whether that time was work, a break or time off.',
            )}
            control={
              <>
                <Minutes
                  id="workday-idle-minutes"
                  max={240}
                  value={s.idle.minutes}
                  onChange={(minutes) => void save({ idle: { minutes } })}
                />
                <Switch
                  id="workday-idle"
                  checked={s.idle.enabled}
                  onCheckedChange={(enabled) => void save({ idle: { enabled } })}
                />
              </>
            }
          />
          <Row
            id="workday-sound"
            label={t('Reminder sound')}
            summary={t(
              'Plays with every reminder, and every minute after a rest is over until you return or mute it.',
            )}
            control={
              <>
                <Select
                  value={s.sound.kind}
                  onValueChange={(kind) => void save({ sound: { kind: kind as SoundKind } })}
                >
                  <SelectTrigger id="workday-sound" className="compact-select w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOUND_KINDS.map((kind) => (
                      <SelectItem key={kind} value={kind}>
                        {t(SOUND_LABEL[kind])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t('Play the sound')}
                  title={t('Play the sound')}
                  disabled={s.sound.kind === 'off'}
                  onClick={() => void playWorkdaySound(s.sound.kind, s.sound.volume)}
                >
                  <Volume2 />
                </Button>
              </>
            }
          >
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              aria-label={t('Volume')}
              value={s.sound.volume}
              disabled={s.sound.kind === 'off'}
              className="w-full accent-primary"
              onChange={(e) => void save({ sound: { volume: Number(e.target.value) } })}
            />
          </Row>
        </div>
        <WorkBuddyImport />
      </fieldset>
    </section>
  );
}
