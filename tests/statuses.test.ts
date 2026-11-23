import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { initialState, normalizeState, makeNode, INBOX, type State } from '../core/model';
import { exportBackup, importBackup, parseBackup } from '../core/backup';
import { harness } from './helpers';
describe('custom folder statuses', () => {
  it('persists manual status order without changing names, colors, assignments or undo history', async () => {
    const h = harness();
    let e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const original = s.statuses!.map((status) => ({ ...status })),
      first = original[0]!,
      second = original[1]!;
    await e.execute({ type: 'edit', id: INBOX, status: first.name });
    const before = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({ type: 'statusMove', id: first.id, direction: 'down' })) as State;
    expect(s.statuses!.map((v) => v.id)).toEqual([
      second.id,
      first.id,
      ...original.slice(2).map((v) => v.id),
    ]);
    expect(s.statuses!.find((v) => v.id === first.id)).toEqual(first);
    expect(s.nodes[0]?.status).toBe(first.name);
    expect(s.history).toEqual(before.history);
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.statuses![0]!.id).toBe(second.id);
    expect(JSON.parse(exportBackup(s)).statuses.map((v: { id: string }) => v.id)).toEqual(
      s.statuses!.map((v) => v.id),
    );
    s = (await e.execute({ type: 'statusMove', id: first.id, direction: 'up' })) as State;
    expect(s.statuses).toEqual(original);
    s = (await e.execute({ type: 'statusMove', id: first.id, direction: 'up' })) as State;
    expect(s.statuses).toEqual(original);
    // Dragging puts a status at any place in one step.
    const last = original.length - 1;
    s = (await e.execute({ type: 'statusMove', id: first.id, to: last })) as State;
    expect(s.statuses!.map((v) => v.id)).toEqual([
      ...original.slice(1).map((v) => v.id),
      first.id,
    ]);
    s = (await e.execute({ type: 'statusMove', id: first.id, to: 0 })) as State;
    expect(s.statuses).toEqual(original);
    s = (await e.execute({ type: 'statusMove', id: first.id, to: 99 })) as State;
    expect(s.statuses!.at(-1)!.id).toBe(first.id);
    await expect(e.execute({ type: 'statusMove', id: 'missing', direction: 'up' })).rejects.toThrow(
      'no longer exists',
    );
  });
  it('migrates existing free text statuses without losing assignments or custom folder colors', () => {
    const s = initialState();
    s.nodes.push({
      ...makeNode('folder', 'Legacy', INBOX),
      status: 'Needs approval',
      color: 'purple',
    });
    normalizeState(s);
    expect(s.statuses?.find((v) => v.name === 'Needs approval')?.color).toBe('purple');
    expect(s.nodes[1]?.status).toBe('Needs approval');
  });
  it('creates, assigns and recolors a custom status while preserving explicitly manual folder colors', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Client' })) as State;
    const id = s.nodes.find((n) => n.title === 'Client')!.id;
    s = (await e.execute({ type: 'statusUpsert', name: 'For review', color: 'purple' })) as State;
    const status = s.statuses!.find((v) => v.name === 'For review')!;
    s = (await e.execute({ type: 'edit', id, status: status.name, colorByStatus: true })) as State;
    expect(s.nodes.find((n) => n.id === id)?.color).toBe('purple');
    s = (await e.execute({
      type: 'statusUpsert',
      id: status.id,
      name: status.name,
      color: 'orange',
    })) as State;
    expect(s.nodes.find((n) => n.id === id)?.color).toBe('orange');
    await e.execute({ type: 'edit', id, colorByStatus: false, color: 'blue' });
    s = (await e.execute({
      type: 'statusUpsert',
      id: status.id,
      name: status.name,
      color: 'red',
    })) as State;
    expect(s.nodes.find((n) => n.id === id)?.color).toBe('blue');
    const restarted = new Engine(h.api, h.repo);
    s = (await restarted.execute({ type: 'read' })) as State;
    expect(s.statuses!.find((v) => v.id === status.id)?.color).toBe('red');
  });
  it('propagates rename and deletion into snapshots/history and clears assignments without deleting folders', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Client' })) as State;
    const id = s.nodes.find((n) => n.title === 'Client')!.id;
    await e.execute({ type: 'edit', id, status: 'Waiting', colorByStatus: true });
    await e.execute({ type: 'snapshot', id, title: 'Saved client' });
    s = (await e.execute({ type: 'read' })) as State;
    const def = s.statuses!.find((v) => v.name === 'Waiting')!;
    s = (await e.execute({
      type: 'statusUpsert',
      id: def.id,
      name: 'Client feedback',
      color: 'cyan',
    })) as State;
    expect(s.nodes.find((n) => n.id === id)?.status).toBe('Client feedback');
    expect(s.snapshots![0]!.nodes.find((n) => n.id === id)?.status).toBe('Client feedback');
    s = (await e.execute({ type: 'statusDelete', id: def.id })) as State;
    expect(s.nodes.find((n) => n.id === id)).toBeDefined();
    expect(s.nodes.find((n) => n.id === id)?.status).toBeUndefined();
    expect(s.snapshots![0]!.nodes.find((n) => n.id === id)?.status).toBeUndefined();
    const restarted = new Engine(h.api, h.repo);
    s = (await restarted.execute({ type: 'read' })) as State;
    expect(s.statuses!.some((v) => v.name === 'Waiting' || v.name === 'Client feedback')).toBe(
      false,
    );
  });
  it('rejects duplicate, empty and missing statuses before changing catalog or assignments', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    await expect(e.execute({ type: 'statusUpsert', name: 'done', color: 'red' })).rejects.toThrow(
      'already exists',
    );
    await expect(e.execute({ type: 'statusUpsert', name: '  ', color: 'red' })).rejects.toThrow(
      '1 to 40',
    );
    await expect(e.execute({ type: 'edit', id: INBOX, status: 'Missing' })).rejects.toThrow(
      'Create this status',
    );
    expect(((await e.execute({ type: 'read' })) as State).statuses).toEqual(s.statuses);
  });
  it('includes status definitions in backups and merges existing names without changing local colors', () => {
    const incoming = initialState();
    normalizeState(incoming);
    incoming.statuses!.push({ id: 'custom', name: 'For review', color: 'purple' });
    incoming.nodes.push({
      ...makeNode('folder', 'Client', INBOX),
      status: 'For review',
      colorByStatus: true,
      color: 'purple',
    });
    const backup = exportBackup(incoming);
    expect(parseBackup(backup).some((n) => n.status === 'For review')).toBe(true);
    const local = initialState();
    normalizeState(local);
    local.statuses!.push({ id: 'local', name: 'For review', color: 'orange' });
    importBackup(local, backup);
    expect(local.statuses!.filter((v) => v.name === 'For review')).toHaveLength(1);
    expect(local.nodes.find((n) => n.title === 'Client')?.color).toBe('orange');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...JSON.parse(backup),
          statuses: [incoming.statuses![0], incoming.statuses![0]],
        }),
      ),
    ).toThrow('Duplicate status');
  });
});
