import { useState, useMemo } from 'react';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMarkdown(md: string): string {
  const codeBlocks: string[] = [];
  let text = md.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_match, _lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<pre class="my-3 overflow-x-auto rounded-lg bg-zinc-950 p-3 text-xs text-emerald-300"><code>${escapeHtml(code.trimEnd())}</code></pre>`
    );
    return `@@CODEBLOCK_${idx}@@`;
  });

  text = escapeHtml(text);

  text = text.replace(/^### (.+)$/gm, '<h3 class="mt-4 mb-1 text-base font-bold text-white">$1</h3>');
  text = text.replace(/^## (.+)$/gm, '<h2 class="mt-5 mb-2 text-lg font-bold text-white">$1</h2>');
  text = text.replace(/^# (.+)$/gm, '<h1 class="mt-2 mb-3 text-2xl font-bold text-white">$1</h1>');
  text = text.replace(/^---$/gm, '<hr class="my-4 border-zinc-700" />');
  text = text.replace(/^&gt; (.+)$/gm, '<blockquote class="my-2 border-l-2 border-indigo-500 pl-3 italic text-zinc-300">$1</blockquote>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');
  text = text.replace(/\*(.+?)\*/g, '<em class="italic text-zinc-200">$1</em>');
  text = text.replace(/`([^`]+)`/g, '<code class="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-indigo-300">$1</code>');
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-indigo-400 underline">$1</a>');
  text = text.replace(/^(?:- |\* )(.+)$/gm, '<li class="ml-5 list-disc text-zinc-300">$1</li>');

  text = text
    .split(/\n{2,}/)
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      if (/^<(h1|h2|h3|hr|blockquote|li|pre)/.test(trimmed) || trimmed.startsWith('@@CODEBLOCK_')) {
        return trimmed;
      }
      return `<p class="my-2 leading-relaxed text-zinc-300">${trimmed.replace(/\n/g, '<br />')}</p>`;
    })
    .join('\n');

  codeBlocks.forEach((html, idx) => {
    text = text.replace(`@@CODEBLOCK_${idx}@@`, html);
  });

  return text;
}

const STARTER_MD = `# KitBox Notes

Write **Markdown** on the left and preview formatted output on the right.

## Quick Features
- Supports headings, **bold**, *italic*, and \`inline code\`
- Safe HTML escaping with one-click \`.md\` or \`.html\` download

> Everything stays local in your browser.

\`\`\`python
def solve(n: int) -> int:
    return n * (n + 1) // 2
\`\`\``;

export default function MarkdownPreview() {
  const [markdown, setMarkdown] = useState(STARTER_MD);
  const [copiedHtml, setCopiedHtml] = useState(false);

  const htmlOutput = useMemo(() => renderMarkdown(markdown), [markdown]);

  const download = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Live Markdown Editor &amp; HTML Exporter</h1>
          <p className="mt-1 text-sm text-zinc-400">Draft READMEs, notes, or docs with live rendering and clean exports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(htmlOutput);
              setCopiedHtml(true);
              setTimeout(() => setCopiedHtml(false), 1800);
            }}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            {copiedHtml ? 'Copied HTML!' : 'Copy HTML'}
          </button>
          <button
            type="button"
            onClick={() => download(markdown, 'document.md', 'text/markdown;charset=utf-8')}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
          >
            Download .md
          </button>
          <button
            type="button"
            onClick={() =>
              download(
                `<!doctype html><html><body style="font-family:system-ui;max-width:720px;margin:2rem auto;background:#09090b;color:#e4e4e7">${htmlOutput}</body></html>`,
                'document.html',
                'text/html;charset=utf-8'
              )
            }
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Download .html
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['H2', '\n## Heading\n'],
          ['Bold', '**bold text**'],
          ['Italic', '*italic text*'],
          ['Code', '`code`'],
          ['List', '\n- Item 1\n- Item 2\n'],
          ['Link', '[Label](https://example.com)'],
        ].map(([label, snippet]) => (
          <button
            key={label}
            type="button"
            onClick={() => setMarkdown((m) => m + snippet)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
          >
            + {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <label htmlFor="md-input" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Markdown Source
          </label>
          <textarea
            id="md-input"
            rows={16}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Rendered Preview
          </span>
          <div
            className="min-h-[22rem] rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm"
            dangerouslySetInnerHTML={{ __html: htmlOutput }}
          />
        </div>
      </div>
    </div>
  );
}