import { describe, expect, it, vi } from 'vitest';
import { INBOX, initialState, makeNode } from '../core/model';
import {
  closestProject,
  resolveVoice,
  similarity,
  understandSpeech,
  voiceProjects,
  voicePrompt,
} from '../core/task-voice';

/** Thursday 12 November 2026, 10:00 local time. */
const NOW = new Date(2026, 10, 12, 10, 0).getTime();
function library() {
  const state = initialState();
  const site = { ...makeNode('folder', 'Сайт компанії', INBOX), id: 'site' };
  const shop = { ...makeNode('folder', 'Online shop', INBOX), id: 'shop' };
  const old = { ...makeNode('folder', 'Old', INBOX), id: 'old', archived: true };
  const tab = { ...makeNode('tab', 'Docs', 'site'), id: 'tab', url: 'https://example.com' };
  state.nodes.push(site, shop, old, tab);
  return voiceProjects(state);
}
const answer = (extra: Record<string, unknown> = {}) => ({
  transcript: 'Проєкт сайт. Надіслати звіт. Завтра о третій.',
  kind: 'task',
  project: 'сайт',
  projectId: 'site',
  title: 'Надіслати звіт',
  due: '2026-11-13',
  time: '15:00',
  remindMinutes: 60,
  priority: null,
  repeatUnit: null,
  repeatEvery: null,
  notes: null,
  ...extra,
});

describe('dictated tasks', () => {
  it('offers workspaces and folders, not tabs or archived folders', () => {
    const projects = library();
    expect(projects.map((p) => p.id)).toEqual([INBOX, 'site', 'shop']);
    expect(projects[1]!.path).toMatch(/ \/ Сайт компанії$/);
    const prompt = voicePrompt({ projects, now: NOW, language: 'uk', audio: true });
    expect(prompt).toContain('site — ');
    expect(prompt).toContain('2026-11-12 (Thursday) 10:00');
  });
  it('turns the answer into a task under the matched project', () => {
    const result = resolveVoice(answer(), library(), NOW);
    expect(result.task).toEqual({
      kind: 'task',
      title: 'Надіслати звіт',
      nodeId: 'site',
      due: '2026-11-13',
      dueTime: '15:00',
      remind: 60,
    });
    expect(result.missingProject).toBeUndefined();
  });
  it('finds a project by a name said imprecisely when Gemini gives no id', () => {
    const projects = library();
    expect(similarity('Сайт компанії', 'сайт компанія')).toBeGreaterThan(0.7);
    expect(closestProject('онлайн шоп', projects)).toBeUndefined();
    expect(closestProject('online shops', projects)?.id).toBe('shop');
    const result = resolveVoice(
      answer({ projectId: 'invented', project: 'сайт компанія' }),
      projects,
      NOW,
    );
    expect(result.task.nodeId).toBe('site');
  });
  it('marks an unknown project as missing and leaves the task without one', () => {
    const result = resolveVoice(answer({ projectId: null, project: 'Бухгалтерія' }), library(), NOW);
    expect(result.task.nodeId).toBeUndefined();
    expect(result.missingProject).toBe('Бухгалтерія');
    expect(resolveVoice(answer({ projectId: null, project: null }), library(), NOW).missingProject)
      .toBeUndefined();
  });
  it('reads a time alone as today, or tomorrow once it has passed', () => {
    const later = resolveVoice(answer({ due: null, time: '18:30' }), library(), NOW);
    expect(later.task).toMatchObject({ due: '2026-11-12', dueTime: '18:30' });
    const passed = resolveVoice(answer({ due: null, time: '09:00' }), library(), NOW);
    expect(passed.task).toMatchObject({ due: '2026-11-13', dueTime: '09:00' });
  });
  it('drops fields it cannot trust and keeps the rest', () => {
    const result = resolveVoice(
      answer({ due: 'next week', time: '25:00', remindMinutes: -5, priority: 9, title: ' ' }),
      library(),
      NOW,
    );
    expect(result.task).toEqual({
      kind: 'task',
      title: 'Проєкт сайт. Надіслати звіт. Завтра о третій.',
      nodeId: 'site',
    });
    expect(() => resolveVoice({ transcript: '', title: '' }, library(), NOW)).toThrow('Nothing was heard');
  });
  it('makes a habit with its reminder time and a repeating task', () => {
    const habit = resolveVoice(
      answer({ kind: 'habit', title: 'Пити воду', due: null, time: '09:00', remindMinutes: null }),
      library(),
      NOW,
    );
    expect(habit.task).toEqual({ kind: 'habit', title: 'Пити воду', nodeId: 'site', remindAt: '09:00' });
    const weekly = resolveVoice(
      answer({ repeatUnit: 'week', repeatEvery: null, priority: 4, notes: ' деталі ' }),
      library(),
      NOW,
    );
    expect(weekly.task).toMatchObject({
      repeat: { unit: 'week', every: 1 },
      priority: 4,
      notes: 'деталі',
    });
  });
  it('sends the recording with the project list and returns the task', async () => {
    const fetcher = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init!.body));
      expect(body.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'audio/wav', data: 'AAAA' } });
      expect(body.contents[0].parts[1].text).toContain('shop — ');
      return new Response(
        JSON.stringify({
          candidates: [
            { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(answer()) }] } },
          ],
        }),
      );
    });
    const result = await understandSpeech(
      { apiKey: 'key', model: 'gemini-test' },
      { projects: library(), now: NOW, language: 'uk', audio: { mimeType: 'audio/wav', data: 'AAAA' } },
      fetcher as unknown as typeof fetch,
    );
    expect(result.task.nodeId).toBe('site');
    expect(fetcher).toHaveBeenCalledTimes(1);
    await expect(
      understandSpeech({ apiKey: 'key', model: 'gemini-test' }, { projects: [], now: NOW, language: 'uk' }),
    ).rejects.toThrow('Nothing was heard');
  });
});
