import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core';
export const treeCollision: CollisionDetection = (args) => {
  const containers = args.droppableContainers.filter((c) => !String(c.id).startsWith('pin-cell:'));
  if (!args.pointerCoordinates)
    return closestCenter({
      ...args,
      droppableContainers: containers.filter(
        (c) => !c.data.current?.row || c.data.current?.mode === 'before',
      ),
    });
  const hits = pointerWithin({ ...args, droppableContainers: containers });
  const rowHit = hits.find((h) => containers.find((c) => c.id === h.id)?.data.current?.row);
  if (rowHit) {
    const container = containers.find((c) => c.id === rowHit.id)!,
      rect = args.droppableRects.get(container.id)!;
    const y = (args.pointerCoordinates.y - rect.top) / rect.height;
    const mode =
      y < 0.25
        ? 'before'
        : y > 0.75
          ? 'after'
          : container.data.current?.folder
            ? 'inside'
            : y < 0.5
              ? 'before'
              : 'after';
    const chosen = hits.find((h) => {
      const c = containers.find((c) => c.id === h.id);
      return c?.data.current?.row === container.data.current?.row && c?.data.current?.mode === mode;
    });
    return chosen ? [chosen] : [];
  }
  return hits;
};
