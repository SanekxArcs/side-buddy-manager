import { useEffect, useRef } from 'react';
import type { State } from '../core/model';
import type { Command } from '../core/engine';

function windowScreen() {
  const screen = window.screen as Screen & { availLeft?: number; availTop?: number };
  return {
    left: screen.availLeft ?? 0,
    top: screen.availTop ?? 0,
    width: screen.availWidth,
    height: screen.availHeight,
  };
}

const MIME = 'application/x-nested-tabs-tab';
type Payload = { id: string; windowId: number; panel: string };

/** Native DnD is needed to receive a release outside the panel/browser window. */
export function NativeTabDrag(props: {
  state: State;
  busy: boolean;
  run: (command: Command) => Promise<boolean>;
  onMove: (id: string, target: string, targetId: string) => void;
  onActive: (id?: string) => void;
  onTarget: (target?: string) => void;
  /** A drop arrived while an earlier change is still saving, so it was not applied. */
  onBusy?: () => void;
}) {
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const panel = crypto.randomUUID();
    let source: Payload | undefined;
    let origin: Promise<chrome.windows.Window> | undefined;
    let cancelled = false;
    let indicator: HTMLElement | undefined;
    const clear = () => {
      indicator?.removeAttribute('data-native-drop');
      indicator = undefined;
      latest.current.onTarget();
    };
    const targetAt = (e: DragEvent) => {
      const element = e.target instanceof Element ? e.target : null;
      const pin =
        element?.closest<HTMLElement>('[data-pin-cell]') ??
        (document
          .elementsFromPoint(e.clientX, e.clientY)
          .find((el) => el.matches('[data-pin-cell]')) as HTMLElement | undefined);
      if (pin) return { element: pin, target: `pin-cell:${pin.dataset.pinCell}`, id: '' };
      const row = element?.closest<HTMLElement>('[data-node-id]');
      if (row) {
        const id = row.dataset.nodeId!;
        const node = latest.current.state.nodes.find((n) => n.id === id);
        const rect =
          row.querySelector('.tree-row')?.getBoundingClientRect() ?? row.getBoundingClientRect();
        const y = (e.clientY - rect.top) / rect.height;
        const mode =
          y < 0.25
            ? 'before'
            : y > 0.75
              ? 'after'
              : node?.type === 'folder'
                ? 'inside'
                : y < 0.5
                  ? 'before'
                  : 'after';
        return { element: row, target: `${mode}:${id}`, id };
      }
      const root = element?.closest<HTMLElement>('[data-root-drop]');
      if (root)
        return {
          element: root,
          target: `inside:${root.dataset.rootDrop}`,
          id: root.dataset.rootDrop!,
        };
    };
    const start = (e: DragEvent) => {
      const element = (e.target as Element).closest<HTMLElement>('[data-native-tab]');
      if (!element) return;
      const binding = latest.current.state.bindings.find(
        (b) => b.nodeId === element.dataset.nativeTab,
      );
      if (
        !binding ||
        latest.current.busy ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        (e.target as Element).closest('input,select,textarea,[role=switch]')
      ) {
        e.preventDefault();
        return;
      }
      source = { id: binding.nodeId, windowId: binding.windowId, panel };
      cancelled = false;
      origin = chrome.windows.getCurrent();
      // No text/URL fallback: a drop on a web page must not open a duplicate URL.
      e.dataTransfer!.setData(MIME, JSON.stringify(source));
      e.dataTransfer!.effectAllowed = 'move';
      latest.current.onActive(source.id);
    };
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes(MIME)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clear();
      const target = targetAt(e);
      if (target) {
        indicator = target.element;
        latest.current.onTarget(target.target);
        if (!target.target.startsWith('pin-cell:'))
          indicator.setAttribute('data-native-drop', target.target.split(':')[0]!);
      }
      const scroll = (e.target as Element).closest<HTMLElement>('[data-testid="tab-list-scroll"]');
      if (scroll) {
        const bounds = scroll.getBoundingClientRect();
        if (e.clientY < bounds.top + 30) scroll.scrollTop -= 16;
        if (e.clientY > bounds.bottom - 30) scroll.scrollTop += 16;
      }
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes(MIME)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clear();
      let payload: Payload;
      try {
        payload = JSON.parse(e.dataTransfer.getData(MIME));
      } catch {
        return;
      }
      const target = targetAt(e);
      if (latest.current.busy) {
        // A drop back onto the dragged row itself changes nothing, so it needs no warning.
        if (payload.panel !== panel || (target && target.id !== payload.id))
          latest.current.onBusy?.();
        return;
      }
      void (async () => {
        if (payload.panel !== panel) {
          const window = await chrome.windows.getCurrent();
          if (
            window.id == null ||
            !(await latest.current.run({
              type: 'transferTab',
              id: payload.id,
              expectedWindowId: payload.windowId,
              windowId: window.id,
            }))
          )
            return;
        }
        if (target) latest.current.onMove(payload.id, target.target, target.id);
      })().catch(() => {
        /* run displays command failures in the panel. */
      });
    };
    const end = (e: DragEvent) => {
      const payload = source;
      source = undefined;
      clear();
      latest.current.onActive();
      if (
        !payload ||
        cancelled ||
        e.dataTransfer?.dropEffect !== 'none' ||
        (!e.screenX && !e.screenY)
      )
        return;
      const x = e.screenX,
        y = e.screenY;
      void origin
        ?.then((window) => {
          if (
            window.left == null ||
            window.top == null ||
            window.width == null ||
            window.height == null
          )
            return;
          // Leaving the narrow side panel is insufficient: leave the whole Chrome window.
          if (
            x >= window.left &&
            x < window.left + window.width &&
            y >= window.top &&
            y < window.top + window.height
          )
            return;
          const display = windowScreen();
          const width = Math.max(100, Math.min(window.width, display.width));
          const height = Math.max(100, Math.min(window.height, display.height));
          let left = Math.round(x - 120),
            top = Math.round(y - 16);
          // Clamp on the known display, while allowing negative/other-monitor
          // coordinates when the drop is on a different display.
          if (x >= display.left && x < display.left + display.width)
            left = Math.max(display.left, Math.min(left, display.left + display.width - width));
          if (y >= display.top && y < display.top + display.height)
            top = Math.max(display.top, Math.min(top, display.top + display.height - height));
          void latest.current.run({
            type: 'transferTab',
            id: payload.id,
            expectedWindowId: payload.windowId,
            left,
            top,
            width,
            height,
          });
        })
        .catch(() => {
          /* Missing window geometry cancels the detach. */
        });
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelled = true;
    };
    document.addEventListener('dragstart', start);
    document.addEventListener('dragover', over);
    document.addEventListener('drop', drop);
    document.addEventListener('dragend', end);
    document.addEventListener('keydown', key, true);
    return () => {
      clear();
      document.removeEventListener('dragstart', start);
      document.removeEventListener('dragover', over);
      document.removeEventListener('drop', drop);
      document.removeEventListener('dragend', end);
      document.removeEventListener('keydown', key, true);
    };
  }, []);
  return null;
}
