import { useState, useMemo } from 'react';

const PRESETS = [
  { name: 'Email', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
  { name: 'Indian Mobile', pattern: '(?:\\+91[-\\s]?)?[6-9]\\d{9}', flags: 'g' },
  { name: 'UPI ID', pattern: '[a-zA-Z0-9._-]+@[a-zA-Z]{3,}', flags: 'g' },
  { name: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi' },
  { name: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
];

export default function RegexTester() {
  const [pattern, setPattern] = useState('([a-zA-Z0-9._-]+)@([a-zA-Z]{3,})');
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState(
    'Send split share to adarsh@okicici or rohan.dev@oksbi before 9 PM.'
  );
  const [replacement, setReplacement] = useState('$1@[masked]');

  const toggleFlag = (flag: string) => {
    setFlags((prev) => (prev.includes(flag) ? prev.replace(flag, '') : prev + flag));
  };

  const analysis = useMemo(() => {
    if (!pattern) {
      return { valid: true, error: null, matches: [] as RegExpExecArray[], replaced: sample };
    }
    try {
      const effectiveFlags = flags.includes('g') ? flags : flags + 'g';
      const rx = new RegExp(pattern, effectiveFlags);
      const matches: RegExpExecArray[] = [];
      let m: RegExpExecArray | null;
      while ((m = rx.exec(sample)) !== null) {
        matches.push(m);
        if (m[0] === '') rx.lastIndex++;
        if (matches.length >= 200) break;
      }
      const userRx = new RegExp(pattern, flags);
      const replaced = sample.replace(userRx, replacement);
      return { valid: true, error: null, matches, replaced };
    } catch (err) {
      return {
        valid: false,
        error: err instanceof Error ? err.message : 'Invalid regular expression',
        matches: [] as RegExpExecArray[],
        replaced: sample,
      };
    }
  }, [pattern, flags, sample, replacement]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">Regex Tester &amp; Match Inspector</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Test JavaScript regular expressions, inspect capture groups, and preview replacements live.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setPattern(p.pattern);
                setFlags(p.flags);
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-12">
        <div className="sm:col-span-9">
          <label htmlFor="rx-pattern" className="mb-1.5 block text-xs font-medium text-zinc-400">
            Regular Expression Pattern
          </label>
          <input
            id="rx-pattern"
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="e.g., \d+"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-emerald-300 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <span className="mb-1.5 block text-xs font-medium text-zinc-400">Flags</span>
          <div className="flex gap-1.5">
            {['g', 'i', 'm', 's'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => toggleFlag(f)}
                className={`flex-1 rounded-lg py-2 font-mono text-xs font-bold ${
                  flags.includes(f) ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!analysis.valid && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {analysis.error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <label htmlFor="rx-sample" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Test String ({analysis.matches.length} matches)
          </label>
          <textarea
            id="rx-sample"
            rows={6}
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div>
            <label htmlFor="rx-replace" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Replacement Template
            </label>
            <input
              id="rx-replace"
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <span className="mb-1 block text-xs text-zinc-400">Replacement Output</span>
            <pre className="min-h-[6.5rem] whitespace-pre-wrap break-all rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-indigo-300">
              {analysis.replaced}
            </pre>
          </div>
        </div>
      </div>

      {analysis.matches.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="mb-3 text-sm font-semibold text-white">Matched Tokens &amp; Capture Groups</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Full Match</th>
                <th className="px-3 py-2">Index</th>
                <th className="px-3 py-2">Capture Groups</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70 font-mono text-zinc-200">
              {analysis.matches.map((m, i) => (
                <tr key={i}>
                  <td className="px-3 py-2 text-zinc-500">{i + 1}</td>
                  <td className="px-3 py-2 text-emerald-400">{m[0]}</td>
                  <td className="px-3 py-2">{m.index}</td>
                  <td className="px-3 py-2 text-zinc-300">
                    {m.length > 1 ? m.slice(1).map((g, gi) => `$${gi + 1}: ${g ?? 'null'}`).join(' | ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}