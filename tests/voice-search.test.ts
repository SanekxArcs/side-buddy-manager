import { describe, expect, it, vi } from 'vitest';
import { hearQuery, voiceSearchPrompt } from '../core/voice-search';
import { rankSearch, type SearchItem } from '../core/search';

const settings = { apiKey: 'key', model: 'gemini-test' };
const audio = { mimeType: 'audio/wav', data: 'AAAA' };
const answer = (query: unknown) =>
  vi.fn(async (_url: unknown, _init?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ query }) }] } },
      ],
    }),
    text: async () => '',
  }));

describe('voice search', () => {
  it('sends the recording with a prompt that names the likely language', async () => {
    const fetcher = answer('  github   pull requests ');
    const query = await hearQuery(settings, audio, 'uk', fetcher as unknown as typeof fetch);
    expect(query).toBe('github pull requests');
    const body = JSON.parse(String(fetcher.mock.calls[0]![1]!.body));
    expect(body.contents[0].parts[0]).toEqual({ inlineData: audio });
    expect(body.contents[0].parts[1].text).toBe(voiceSearchPrompt('uk'));
    expect(voiceSearchPrompt('uk')).toMatch(/most likely speak "uk" or English/);
  });
  it('says so when nothing was heard', async () => {
    await expect(
      hearQuery(settings, audio, 'en', answer('') as unknown as typeof fetch),
    ).rejects.toThrow('Nothing was heard');
    await expect(
      hearQuery(settings, audio, 'en', answer(null) as unknown as typeof fetch),
    ).rejects.toThrow('Nothing was heard');
  });
});

describe('tasks in search', () => {
  const item = (kind: SearchItem['kind'], title: string, extra = ''): SearchItem => ({
    id: title,
    kind,
    title,
    url: '',
    path: '',
    extra,
  });
  const items = [
    item('tab', 'Passport office'),
    item('task', 'Renew the passport'),
    item('habit', 'Read', 'passport of a reader'),
    item('folder', 'Travel'),
  ];
  it('keeps tasks and habits in their own filters and in All', () => {
    expect(rankSearch('passport', items, 'tasks').map((n) => n.id)).toEqual(['Renew the passport']);
    expect(rankSearch('passport', items, 'habits').map((n) => n.id)).toEqual(['Read']);
    expect(rankSearch('passport', items, 'all')).toHaveLength(3);
    expect(rankSearch('passport', items, 'tabs').map((n) => n.id)).toEqual(['Passport office']);
    expect(rankSearch('', items, 'tasks')).toHaveLength(1);
  });
});
