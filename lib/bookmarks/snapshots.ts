import Dexie, { type Table } from 'dexie';

export type SnapshotFormat = 'png' | 'pdf' | 'mhtml';
export interface SnapshotPage {
  id: string;
  title: string;
  url: string;
}
export interface PageSnapshot {
  id: string;
  bookmarkId: string;
  title: string;
  url: string;
  capturedUrl: string;
  createdAt: number;
  format: SnapshotFormat;
  size: number;
}
interface SnapshotFile {
  id: string;
  content: Blob;
  preview: Blob;
}
class SnapshotDatabase extends Dexie {
  snapshots!: Table<PageSnapshot, string>;
  files!: Table<SnapshotFile, string>;
  constructor() {
    super('nested-page-snapshots');
    this.version(1).stores({ snapshots: 'id, bookmarkId, url, createdAt', files: 'id' });
  }
}
export const snapshotDB = new SnapshotDatabase();
export const SNAPSHOT_CAPTURE = 'nested-capture-page-snapshot';
export function snapshotSize(bytes: number) {
  return bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
export const SNAPSHOT_MIME: Record<SnapshotFormat, string> = {
  png: 'image/png',
  pdf: 'application/pdf',
  mhtml: 'multipart/related',
};
export function snapshotUrl(url: string) {
  const parsed = new URL(url);
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    throw Error('Snapshots support http and https pages without credentials in the URL.');
  return parsed.href;
}
export async function storeSnapshot(meta: PageSnapshot, content: Blob, preview: Blob) {
  if (!content.size || content.size + preview.size > 80 * 1024 * 1024)
    throw Error('This snapshot is empty or exceeds the 80 MB limit. Try another format.');
  await snapshotDB.transaction('rw', snapshotDB.snapshots, snapshotDB.files, async () => {
    await snapshotDB.files.add({ id: meta.id, content, preview });
    await snapshotDB.snapshots.add({ ...meta, size: content.size });
  });
}
export async function deleteSnapshot(id: string) {
  await snapshotDB.transaction('rw', snapshotDB.snapshots, snapshotDB.files, async () => {
    await snapshotDB.snapshots.delete(id);
    await snapshotDB.files.delete(id);
  });
}
/** Capture only on explicit request; Chrome requires debugger in the manifest. */
export async function captureSnapshot(page: SnapshotPage, format: SnapshotFormat): Promise<string> {
  const result = await chrome.runtime.sendMessage({ type: SNAPSHOT_CAPTURE, page, format });
  if (!result?.ok) throw Error(result?.error || 'The snapshot could not be saved.');
  return result.id;
}
export function snapshotFilename(snapshot: PageSnapshot) {
  const title =
    snapshot.title
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
      .slice(0, 100)
      .trim() || 'page';
  return `${title}-${new Date(snapshot.createdAt).toISOString().replace(/[:.]/g, '-')}.${snapshot.format}`;
}
export async function downloadSnapshot(snapshot: PageSnapshot) {
  const file = await snapshotDB.files.get(snapshot.id);
  if (!file) throw Error('Snapshot file is missing.');
  const url = URL.createObjectURL(file.content);
  const link = document.createElement('a');
  link.href = url;
  link.download = snapshotFilename(snapshot);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function openSnapshot(id: string) {
  return chrome.tabs.create({
    url: chrome.runtime.getURL(`/snapshot.html?id=${encodeURIComponent(id)}`),
  });
}
