import { generateJSON, type AISettings } from './ai';

/**
 * Searching by voice: a short recording goes to Gemini and comes back as the words to type
 * into the search box. Nothing else is sent: the list of tabs and tasks stays in the browser.
 */
export const voiceSearchSchema = {
  type: 'object',
  properties: { query: { type: 'string' } },
  required: ['query'],
};
export function voiceSearchPrompt(language: string) {
  return [
    'The attached recording is a short spoken search query. Answer with JSON only: {"query": "..."}.',
    'The person searches their own browser tabs, bookmarks, folders, tasks and habits.',
    `They most likely speak "${language}" or English, and may mix languages in one phrase.`,
    'Rules:',
    '- query: only the words to search for, lower-case unless a name needs capitals, no punctuation at the end.',
    '- Names of sites, products and companies are written the way they are spelled on the web, in Latin letters, even when pronounced in another language ("гітхаб" is "github", "ютуб" is "youtube").',
    '- Other words stay in the language and script they were said in; do not translate them.',
    '- Leave out words that only ask for the search ("find", "search for", "show me", "знайди", "покажи", "znajdź").',
    '- When nothing clear was said, the query is an empty string.',
  ].join('\n');
}
/** The search words heard in a recording; throws when nothing was understood. */
export async function hearQuery(
  settings: AISettings,
  audio: { mimeType: string; data: string },
  language: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const raw = await generateJSON(
    settings,
    voiceSearchPrompt(language),
    voiceSearchSchema,
    fetcher,
    audio,
  );
  const query = (raw as { query?: unknown } | null)?.query;
  const text = typeof query === 'string' ? query.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  if (!text) throw Error('Nothing was heard. Try again a little louder.');
  return text;
}
