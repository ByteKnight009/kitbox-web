import { useState, useMemo } from 'react';

interface DiffRow {
  type: 'same' | 'add' | 'remove';
  leftNum: number | null;
  rightNum: number | null;
  text: string;
}

function getTextStats(text: string) {
  const chars = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;
  const estTokens = Math.ceil(chars / 4);
  const readSec = Math.ceil((words / 225) * 60);
  return { chars, words, lines, estTokens, readSec };
}

function computeLineDiff(
  leftRaw: string,
  rightRaw: string,
  ignoreWhitespace: boolean,
  ignoreCase: boolean
): { rows: DiffRow[]; truncated: boolean } {
  const leftLines = leftRaw === '' ? [] : leftRaw.split(/\r?\n/);
  const rightLines = rightRaw === '' ? [] : rightRaw.split(/\r?\n/);

  const normalize = (line: string) => {
    let s = ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line;
    if (ignoreCase) s = s.toLowerCase();
    return s;
  };

  const MAX_LINES = 600;
  const truncated = leftLines.length > MAX_LINES || rightLines.length > MAX_LINES;
  const a = leftLines.slice(0, MAX_LINES);
  const b = rightLines.slice(0, MAX_LINES);
  const n = a.length;
  const m = b.length;

  const normA = a.map(normalize);
  const normB = b.map(normalize);

  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (normA[i] === normB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (normA[i] === normB[j]) {
      rows.push({ type: 'same', leftNum: i + 1, rightNum: j + 1, text: b[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'remove', leftNum: i + 1, rightNum: null, text: a[i] });
      i++;
    } else {
      rows.push({ type: 'add', leftNum: null, rightNum: j + 1, text: b[j] });
      j++;
    }
  }

  while (i < n) {
    rows.push({ type: 'remove', leftNum: i + 1, rightNum: null, text: a[i] });
    i++;
  }
  while (j < m) {
    rows.push({ type: 'add', leftNum: null, rightNum: j + 1, text: b[j] });
    j++;
  }

  return { rows, truncated };
}

export default function TextDiffCounter() {
  const [leftText, setLeftText] = useState(
    'function greet(user) {\n  console.log("Hello " + user);\n  return true;\n}'
  );
  const [rightText, setRightText] = useState(
    'function greet(user: string): boolean {\n  console.log(`Hello, ${user}!`);\n  return true;\n}'
  );
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [copied, setCopied] = useState(false);

  const leftStats = useMemo(() => getTextStats(leftText), [leftText]);
  const rightStats = useMemo(() => getTextStats(rightText), [rightText]);

  const diffResult = useMemo(
    () => computeLineDiff(leftText, rightText, ignoreWhitespace, ignoreCase),
    [leftText, rightText, ignoreWhitespace, ignoreCase]
  );

  const counts = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const r of diffResult.rows) {
      if (r.type === 'add') added++;
      if (r.type === 'remove') removed++;
    }
    return { added, removed };
  }, [diffResult.rows]);

  const copyUnifiedDiff = async () => {
    const patch = diffResult.rows
      .map((r) => {
        const prefix = r.type === 'add' ? '+ ' : r.type === 'remove' ? '- ' : '  ';
        return prefix + r.text;
      })
      .join('\n');
    await navigator.clipboard.writeText(patch);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Text Diff Checker &amp; LLM Token Counter
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Compare text or code side-by-side and inspect live word, character, and token counts locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-900 text-indigo-600"
            />
            Ignore whitespace
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-900 text-indigo-600"
            />
            Ignore case
          </label>
          <button
            type="button"
            onClick={() => {
              setLeftText(rightText);
              setRightText(leftText);
            }}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
          >
            Swap Sides
          </button>
          <button
            type="button"
            onClick={() => {
              setLeftText('');
              setRightText('');
            }}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Dual Text Panes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="diff-left" className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Original Text
            </label>
            <span className="text-xs text-zinc-400">
              {leftStats.words} words | {leftStats.chars} chars | ~{leftStats.estTokens} tokens
            </span>
          </div>
          <textarea
            id="diff-left"
            rows={9}
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            placeholder="Paste original text, prompt, or code here..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="diff-right" className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Modified Text
            </label>
            <span className="text-xs text-zinc-400">
              {rightStats.words} words | {rightStats.chars} chars | ~{rightStats.estTokens} tokens
            </span>
          </div>
          <textarea
            id="diff-right"
            rows={9}
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder="Paste revised text, prompt, or code here..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Diff Output */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-white">Line-by-Line Comparison</h2>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
              +{counts.added} added
            </span>
            <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-400">
              -{counts.removed} removed
            </span>
          </div>

          <button
            type="button"
            onClick={copyUnifiedDiff}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
          >
            {copied ? 'Copied Patch!' : 'Copy Unified Diff'}
          </button>
        </div>

        {diffResult.truncated && (
          <p className="mb-3 text-xs text-amber-400">
            Showing diff for the first 600 lines for instant browser performance.
          </p>
        )}

        <div className="max-h-96 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 font-mono text-xs">
          {diffResult.rows.length === 0 ? (
            <p className="p-6 text-center text-zinc-500">Enter text above to compare lines.</p>
          ) : (
            diffResult.rows.map((row, idx) => (
              <div
                key={idx}
                className={`flex border-b border-zinc-900/80 px-3 py-1 ${
                  row.type === 'add'
                    ? 'bg-emerald-950/50 text-emerald-300'
                    : row.type === 'remove'
                    ? 'bg-rose-950/50 text-rose-300'
                    : 'text-zinc-400'
                }`}
              >
                <span className="w-8 shrink-0 select-none text-right text-zinc-600">
                  {row.leftNum ?? ''}
                </span>
                <span className="w-8 shrink-0 select-none text-right text-zinc-600">
                  {row.rightNum ?? ''}
                </span>
                <span className="w-6 shrink-0 select-none text-center font-bold">
                  {row.type === 'add' ? '+' : row.type === 'remove' ? '-' : ' '}
                </span>
                <pre className="whitespace-pre-wrap break-all">{row.text || ' '}</pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}