import type { State, TreeNode } from './model';

export type TextFormat = 'links' | 'markdown' | 'html' | 'text';

/** The address a saved or open entry would open at. */
const address = (n: TreeNode) => n.home?.url ?? n.url ?? '';
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Row = { n: TreeNode; depth: number };
/** Depth-first in display order, unlike `subtree`, which visits last siblings first. */
function rows(s: State, id: string): Row[] {
  const byParent = new Map<string | null, TreeNode[]>();
  for (const n of s.nodes) byParent.set(n.parentId, [...(byParent.get(n.parentId) ?? []), n]);
  for (const list of byParent.values())
    list.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const root = s.nodes.find((n) => n.id === id);
  if (!root) throw Error('This item no longer exists.');
  const out: Row[] = [];
  const todo: Row[] = [{ n: root, depth: 0 }];
  while (todo.length) {
    const row = todo.pop()!;
    out.push(row);
    const children = byParent.get(row.n.id) ?? [];
    for (let i = children.length - 1; i >= 0; i--)
      todo.push({ n: children[i]!, depth: row.depth + 1 });
  }
  return out;
}

/**
 * A folder or workspace as plain text people can paste elsewhere. Markdown nests with
 * list indentation, HTML is a simple page with nested lists, text indents with spaces,
 * and links is one address per line.
 */
export function formatTree(s: State, id: string, format: TextFormat): string {
  const list = rows(s, id);
  if (format === 'links')
    return list
      .filter(({ n }) => n.type === 'tab' && address(n))
      .map(({ n }) => address(n))
      .join('\n');
  if (format === 'markdown')
    return list
      .map(({ n, depth }) => {
        const pad = '  '.repeat(Math.max(0, depth - 1));
        if (depth === 0) return `# ${n.title}${n.notes ? `\n\n${n.notes}\n` : ''}`;
        if (n.type !== 'tab') return `${pad}- **${n.title}**${n.notes ? ` — ${n.notes}` : ''}`;
        const url = address(n);
        const note = n.notes ? ` — ${n.notes.split('\n')[0]}` : '';
        return `${pad}- ${url ? `[${n.title}](${url})` : n.title}${note}`;
      })
      .join('\n');
  if (format === 'text')
    return list
      .map(({ n, depth }) => {
        const pad = '  '.repeat(depth);
        const url = n.type === 'tab' ? address(n) : '';
        return `${pad}${n.title}${url ? `  ${url}` : ''}`;
      })
      .join('\n');
  // HTML: a nested list the browser opens directly and Notion/Docs can paste.
  const parts: string[] = [];
  let open = 0;
  for (const { n, depth } of list) {
    if (depth === 0) {
      parts.push(`<h1>${escape(n.title)}</h1>`);
      if (n.notes) parts.push(`<p>${escape(n.notes)}</p>`);
      continue;
    }
    while (open < depth) {
      parts.push('<ul>');
      open++;
    }
    while (open > depth) {
      parts.push('</ul>');
      open--;
    }
    const url = n.type === 'tab' ? address(n) : '';
    parts.push(
      // Only web and file addresses become links; javascript: and the like stay text.
      url && /^(https?|file):/i.test(url)
        ? `<li><a href="${escape(url)}">${escape(n.title)}</a></li>`
        : url
          ? `<li>${escape(n.title)} (${escape(url)})</li>`
          : `<li><strong>${escape(n.title)}</strong></li>`,
    );
  }
  while (open > 0) {
    parts.push('</ul>');
    open--;
  }
  const root = list[0]?.n.title ?? '';
  return `<!doctype html>\n<meta charset="utf-8">\n<title>${escape(root)}</title>\n${parts.join('\n')}\n`;
}

export const textExtension: Record<TextFormat, string> = {
  links: 'txt',
  markdown: 'md',
  html: 'html',
  text: 'txt',
};
