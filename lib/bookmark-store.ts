import { bookmarkItems, type SearchItem } from '../core/search';
type Snapshot = { enabled: boolean; items: SearchItem[]; error: string };
const empty = (): Snapshot => ({ enabled: false, items: [], error: '' });
/** One index and one set of native subscriptions per extension document. */
export class BookmarkStore {
  private snapshot = empty();
  private listeners = new Set<() => void>();
  private generation = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private treeEvents: Array<{
    addListener(callback: () => void): void;
    removeListener(callback: () => void): void;
  }> = [];
  constructor(private browser: () => Pick<typeof chrome, 'permissions' | 'bookmarks'>) {}
  getSnapshot = () => this.snapshot;
  private publish(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      const { permissions } = this.browser();
      permissions.onAdded.addListener(this.check);
      permissions.onRemoved.addListener(this.revoked);
      void this.check();
    }
    return () => {
      this.listeners.delete(listener);
      if (!this.listeners.size) {
        this.generation++;
        const { permissions } = this.browser();
        permissions.onAdded.removeListener(this.check);
        permissions.onRemoved.removeListener(this.revoked);
        this.detach();
        this.snapshot = empty();
      }
    };
  };
  private detach() {
    clearTimeout(this.timer);
    for (const event of this.treeEvents) event.removeListener(this.refresh);
    this.treeEvents = [];
  }
  private revoked = (removed: chrome.permissions.Permissions) => {
    if (removed.permissions?.includes('bookmarks')) {
      this.generation++;
      this.detach();
      this.publish(empty());
    }
    void this.check();
  };
  private check = async () => {
    const version = ++this.generation;
    try {
      const enabled = await this.browser().permissions.contains({ permissions: ['bookmarks'] });
      if (version !== this.generation || !this.listeners.size) return;
      if (!enabled) {
        this.detach();
        this.publish(empty());
        return;
      }
      this.publish({ enabled: true, error: '' });
      if (!this.treeEvents.length) {
        const b = this.browser().bookmarks;
        this.treeEvents = [
          b.onCreated,
          b.onRemoved,
          b.onChanged,
          b.onMoved,
          b.onChildrenReordered,
          b.onImportEnded,
        ];
        for (const event of this.treeEvents) event.addListener(this.refresh);
      }
      await this.load();
    } catch (error) {
      if (version === this.generation && this.listeners.size)
        this.publish({ error: String(error) });
    }
  };
  private load = async () => {
    const version = ++this.generation;
    try {
      const roots = await this.browser().bookmarks.getTree();
      if (version === this.generation && this.listeners.size)
        this.publish({ items: bookmarkItems(roots), error: '' });
    } catch (error) {
      if (version === this.generation && this.listeners.size)
        this.publish({ error: String(error) });
    }
  };
  private refresh = () => {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(), 120);
  };
  toggle = async () => {
    try {
      if (this.snapshot.enabled)
        await this.browser().permissions.remove({ permissions: ['bookmarks'] });
      else if (!(await this.browser().permissions.request({ permissions: ['bookmarks'] }))) {
        this.publish({ error: 'Bookmark access was not granted.' });
        return;
      }
      await this.check();
    } catch (error) {
      this.publish({ error: String(error) });
    }
  };
}
