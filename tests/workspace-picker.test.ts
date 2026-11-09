import { expect, it } from 'vitest';
import { parseCommand } from '../core/commands';
import { Engine } from '../core/engine';
import type { State } from '../core/model';
import { harness } from './helpers';

it('accepts and persists the workspace picker toggle through background restarts', async () => {
  const h = harness();
  let engine = new Engine(h.api, h.repo);
  for (const enabled of [false, true]) {
    const command = parseCommand({ type: 'preferences', showWorkspacePicker: enabled });
    const updated = (await engine.execute(command)) as State;
    expect(updated.showWorkspacePicker).toBe(enabled);
    engine = new Engine(h.api, h.repo);
    const restored = (await engine.execute({ type: 'read' })) as State;
    expect(restored.showWorkspacePicker).toBe(enabled);
  }
});
