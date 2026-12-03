import { useState, useMemo, type ChangeEvent } from 'react';

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

function flattenRecord(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (val === null || val === undefined) {
      out[fullKey] = '';
    } else if (Array.isArray(val)) {
      out[fullKey] = JSON.stringify(val);
    } else if (typeof val === 'object') {
      Object.assign(out, flattenRecord(val as Record<string, unknown>, fullKey));
    } else {
      out[fullKey] = String(val);
    }
  }
  return out;
}

function extractTable(parsed: unknown): { headers: string[]; rows: Record<string, string>[] } | null {
  let targetArray: unknown[] | null = null;

  if (Array.isArray(parsed)) {
    targetArray = parsed;
  } else if (parsed !== null && typeof parsed === 'object') {
    for (const val of Object.values(parsed as Record<string, unknown>)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object' && val[0] !== null) {
        targetArray = val;
        break;
      }
    }
  }

  if (!targetArray || targetArray.length === 0) return null;

  const objectItems = targetArray.filter(
    (item): item is Record<string, unknown> =>
      item !== null && typeof item === 'object' && !Array.isArray(item)
  );

  if (objectItems.length === 0) return null;

  const rows = objectItems.map((item) => flattenRecord(item));
  const headerSet = new Set<string>();
  for (const row of rows) {
    for (const k of Object.keys(row)) {
      headerSet.add(k);
    }
  }

  return { headers: Array.from(headerSet), rows };
}

function buildCsv(headers: string[], rows: Record<string, string>[]): string {
  const escapeCell = (val: string) => {
    if (/[",\r\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const headLine = headers.map(escapeCell).join(',');
  const bodyLines = rows.map((r) => headers.map((h) => escapeCell(r[h] ?? '')).join(','));
  return [headLine, ...bodyLines].join('\n');
}

const SAMPLE_JSON = `[
  {
    "id": 101,
    "name": "Adarsh",
    "role": "Systems & ML",
    "metrics": { "rating": 1480, "solved": 365 }
  },
  {
    "id": 102,
    "name": "Rohan",
    "role": "Full-Stack",
    "metrics": { "rating": 1390, "solved": 290 }
  }
]`;

export default function JsonFormatterCsv() {
  const [rawInput, setRawInput] = useState(SAMPLE_JSON);
  const [indentSize, setIndentSize] = useState<number>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedCsv, setCopiedCsv] = useState(false);

  const analysis = useMemo(() => {
    if (!rawInput.trim()) {
      return { valid: false, error: 'Paste JSON above to validate and format.', formatted: '', table: null };
    }
    try {
      const parsed = JSON.parse(rawInput);
      const prepared = sortKeys ? sortKeysDeep(parsed) : parsed;
      const formatted = JSON.stringify(prepared, null, indentSize);
      const table = extractTable(prepared);
      return { valid: true, error: null, formatted, table };
    } catch (err) {
      return {
        valid: false,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax',
        formatted: '',
        table: null,
      };
    }
  }, [rawInput, indentSize, sortKeys]);

  const handleRepairTrailingCommas = () => {
    const cleaned = rawInput.replace(/,\s*([}\]])/g, '$1');
    setRawInput(cleaned);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            JSON Formatter &amp; JSON-to-CSV Converter
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Validate, pretty-print, minify, sort keys, and flatten JSON arrays into downloadable CSV tables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700">
            Upload .json
            <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setRawInput(SAMPLE_JSON)}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Load Sample
          </button>
          <button
            type="button"
            onClick={handleRepairTrailingCommas}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Strip Trailing Commas
          </button>
        </div>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-xl border px-4 py-3 text-xs font-medium ${
          analysis.valid
            ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
            : 'border-rose-500/30 bg-rose-950/30 text-rose-300'
        }`}
      >
        {analysis.valid
          ? `Valid JSON (${new Blob([analysis.formatted]).size} bytes)${
              analysis.table ? ` - Detected ${analysis.table.rows.length} tabular records ready for CSV` : ''
            }`
          : `Syntax Error: ${analysis.error}`}
      </div>

      {/* Dual Editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="json-raw" className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Raw JSON Input
            </label>
            <button
              type="button"
              onClick={() => setRawInput('')}
              className="text-xs text-zinc-500 hover:text-white"
            >
              Clear
            </button>
          </div>
          <textarea
            id="json-raw"
            rows={12}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder='{"key": "value"}'
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Formatted Output
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[2, 4, 0].map((space) => (
                <button
                  key={space}
                  type="button"
                  onClick={() => setIndentSize(space)}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    indentSize === space
                      ? 'bg-indigo-600 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {space === 0 ? 'Minify' : `${space} Spaces`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSortKeys((s) => !s)}
                className={`rounded px-2 py-1 text-xs font-medium ${
                  sortKeys ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                Sort Keys
              </button>
              <button
                type="button"
                disabled={!analysis.valid}
                onClick={async () => {
                  await navigator.clipboard.writeText(analysis.formatted);
                  setCopiedJson(true);
                  setTimeout(() => setCopiedJson(false), 2000);
                }}
                className="rounded bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
              >
                {copiedJson ? 'Copied!' : 'Copy'}
              </button>
              <button
                type="button"
                disabled={!analysis.valid}
                onClick={() => downloadFile(analysis.formatted, 'formatted.json', 'application/json')}
                className="rounded bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
              >
                .json
              </button>
            </div>
          </div>
          <textarea
            readOnly
            rows={12}
            value={analysis.formatted}
            aria-label="Formatted JSON output"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-emerald-300 focus:outline-none"
          />
        </div>
      </div>

      {/* Automatic CSV Table Preview */}
      {analysis.table && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Flattened CSV Preview</h2>
              <p className="text-xs text-zinc-400">
                {analysis.table.rows.length} rows x {analysis.table.headers.length} columns
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!analysis.table) return;
                  await navigator.clipboard.writeText(
                    buildCsv(analysis.table.headers, analysis.table.rows)
                  );
                  setCopiedCsv(true);
                  setTimeout(() => setCopiedCsv(false), 2000);
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                {copiedCsv ? 'Copied CSV!' : 'Copy CSV'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!analysis.table) return;
                  downloadFile(
                    buildCsv(analysis.table.headers, analysis.table.rows),
                    'converted.csv',
                    'text/csv;charset=utf-8;'
                  );
                }}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Download .csv
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-xl border border-zinc-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-zinc-950 text-zinc-300">
                <tr>
                  {analysis.table.headers.map((h) => (
                    <th key={h} className="border-b border-zinc-800 px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 bg-zinc-900/40 text-zinc-300">
                {analysis.table.rows.slice(0, 50).map((row, idx) => (
                  <tr key={idx}>
                    {analysis.table!.headers.map((h) => (
                      <td key={h} className="whitespace-nowrap px-3 py-2 font-mono">
                        {row[h] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}