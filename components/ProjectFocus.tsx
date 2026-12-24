import { useActivity } from '../lib/use-activity';
import { projectDuration } from '../core/activity-review';
import { formatActivity } from '../core/activity';
import { ancestors, type State } from '../core/model';
import { t, errorText } from '../lib/i18n';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export function ProjectFocus({ state }: { state: State }) {
  const { data, act, busy, error } = useActivity();
  const folders = state.nodes.filter((n) => n.type === 'folder');
  const selected = folders.some((n) => n.id === data?.settings.activeProjectId)
    ? data?.settings.activeProjectId
    : null;
  const totals = new Map(
    folders.map((folder) => [folder.id, projectDuration(state, data?.rows ?? [], folder.id)]),
  );
  // The list is flat, so each row shows its own time; subfolders have their own rows.
  const own = (id: string) =>
    Math.max(
      0,
      (totals.get(id) ?? 0) -
        folders
          .filter((n) => n.parentId === id)
          .reduce((sum, n) => sum + (totals.get(n.id) ?? 0), 0),
    );
  return (
    <section className="min-w-0 space-y-1" aria-label={t('Folder timing')}>
      <label className="flex min-w-0 items-center gap-2 text-[11px]">
        <span className="shrink-0 text-muted-foreground">{t('Working on')}</span>
        <Select
          value={selected ?? 'automatic'}
          disabled={!data || busy}
          onValueChange={(id) =>
            void act({
              type: 'trackerSettings',
              settings: { ...data!.settings, activeProjectId: id === 'automatic' ? null : id },
            })
          }
        >
          <SelectTrigger
            aria-label={t('Working on')}
            className="compact-select min-w-0 flex-1 text-[11px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-64 max-w-[calc(100vw-24px)]" position="popper">
            <SelectItem value="automatic">
              <span title={t('Automatic (each tab’s folder)')}>{t('Automatic')}</span>
            </SelectItem>
            {folders.map((folder) => {
              const name = ancestors(state, folder.id)
                .reverse()
                .map((n) => n.title)
                .join(' / ');
              return (
                // ItemText is a plain span; let it fill the row so times line up on the right.
                <SelectItem
                  key={folder.id}
                  value={folder.id}
                  className="*:[span]:last:min-w-0 *:[span]:last:flex-1"
                >
                  <span className="flex w-full min-w-0 items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">{name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                      {own(folder.id) >= 60000 && formatActivity(own(folder.id))}
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </label>
      {/* Automatic needs no explanation; a pinned folder changes where time goes, so say so. */}
      {data && selected && (
        <p className="text-[11px] text-muted-foreground">
          {t('Shared tabs count toward this folder until you switch back to Automatic.')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[11px] text-destructive-text">
          {errorText(error)}
        </p>
      )}
    </section>
  );
}

export function ProjectTime({ state, folderId }: { state: State; folderId: string }) {
  const { data } = useActivity();
  const total = projectDuration(state, data?.rows ?? [], folderId);
  if (!total) return null;
  return (
    <span title={t('Observed foreground browser time only.')}>
      {' · '}
      {t('Today {0}', [formatActivity(total)])}
    </span>
  );
}
