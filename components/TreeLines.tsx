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
export function TreeLines({ guide }: { guide?: Guide }) {
  if (!guide) return null;
  return (
    <span
      aria-hidden="true"
      data-tree-guides
      className="pointer-events-none absolute inset-0 overflow-hidden text-muted-foreground/35"
    >
      {guide.continued.map((continued, i) => {
        const branch = i === guide.depth - 1;
        return (
          <span key={i}>
            {(continued || branch) && (
              <span
                data-guide-vertical
                className="absolute top-0 border-l border-current"
                style={{ left: 27 + i * 12, height: continued ? '100%' : '50%' }}
              />
            )}
            {branch && (
              <span
                data-guide-elbow
                className="absolute top-1/2 w-1.5 border-t border-current"
                style={{ left: 27 + i * 12 }}
              />
            )}
          </span>
        );
      })}
      {guide.children && guide.depth < 6 && (
        <span
          data-guide-stem
          className="absolute top-1/2 bottom-0 border-l border-current"
          style={{ left: 27 + guide.depth * 12 }}
        />
      )}
    </span>
  );
}
