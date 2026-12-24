import { cn } from '../lib/utils';
/**
 * Indent per tree level: the chevron column (20px) plus its gap, so a child's icon starts
 * under the parent's label. Tab rows reserve the same column, so siblings line up.
 */
export const INDENT = 22;
/** Left padding of a tree row's content (inside its 1px border). */
export const rowIndent = (depth: number) => 4 + Math.min(depth, 6) * INDENT;
/** Guide x for a level: the centre of that level's chevron. */
const guideX = (level: number) => 12 + level * INDENT;
export type GuideRow = { id: string; depth: number };
export type Guide = { depth: number; continued: boolean[]; children: boolean };
export function treeGuides(rows: GuideRow[]) {
  const result = new Map<string, Guide>(),
    nextDepth: (number | undefined)[] = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!,
      depth = Math.min(row.depth, 6);
    result.set(row.id, {
      depth,
      continued: Array.from({ length: depth }, (_, j) => nextDepth[j + 1] === j + 1),
      children: !!rows[i + 1] && rows[i + 1]!.depth > row.depth,
    });
    for (let level = depth; level <= 6; level++) nextDepth[level] = depth;
  }
  return result;
}
export function TreeLines({ guide, long = false }: { guide?: Guide; long?: boolean }) {
  if (!guide) return null;
  return (
    <span
      aria-hidden="true"
      data-tree-guides
      className="pointer-events-none absolute inset-x-0 -inset-y-px overflow-hidden text-foreground/15"
    >
      {guide.continued.map((continued, i) => {
        const branch = i === guide.depth - 1;
        return (
          <span key={i}>
            {(continued || branch) && (
              <span
                data-guide-vertical
                className="absolute top-0 border-l border-current"
                style={{ left: guideX(i), height: continued ? '100%' : '50%' }}
              />
            )}
            {branch && (
              <span
                data-guide-elbow
                className={cn(
                  'absolute top-1/2 border-t border-current',
                  long ? 'w-[30px]' : 'w-3',
                )}
                style={{ left: guideX(i) }}
              />
            )}
          </span>
        );
      })}
      {guide.children && guide.depth < 6 && (
        <span
          data-guide-stem
          className="absolute top-1/2 bottom-0 border-l border-current"
          style={{ left: guideX(guide.depth) }}
        />
      )}
    </span>
  );
}
