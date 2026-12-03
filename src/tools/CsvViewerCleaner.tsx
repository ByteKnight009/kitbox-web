import { useState, useMemo, type ChangeEvent } from 'react';

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function serializeCsv(rows: string[][]): string {
  return rows
    .map((r) =>
      r
        .map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
        .join(',')
    )
    .join('\n');
}

const SAMPLE_CSV = `RollNo,Name,Branch,CGPA
240101,Adarsh Anand,Chemical,8.65
240102,Rohan Sharma,CSE,8.90
240101,Adarsh Anand,Chemical,8.65
240103,Priya Verma,ECE,8.42`;

export default function CsvViewerCleaner() {
  const [rawCsv, setRawCsv] = useState(SAMPLE_CSV);
  const [search, setSearch] = useState('');

  const parsed = useMemo(() => {
    const all = parseCsvRows(rawCsv.trim());
    if (all.length === 0) return { headers: [] as string[], body: [] as string[][] };
    return { headers: all[0], body: all.slice(1) };
  }, [rawCsv]);

  const filteredBody = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return parsed.body;
    return parsed.body.filter((row) => row.some((cell) => cell.toLowerCase().includes(q)));
  }, [parsed.body, search]);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRawCsv(reader.result);
    };
    reader.readAsText(file);
  };

  const trimWhitespace = () => {
    const all = parseCsvRows(rawCsv.trim()).map((r) => r.map((c) => c.trim()));
    setRawCsv(serializeCsv(all));
  };

  const deduplicateRows = () => {
    const all = parseCsvRows(rawCsv.trim());
    if (all.length <= 1) return;
    const seen = new Set<string>();
    const uniqueBody = all.slice(1).filter((r) => {
      const key = JSON.stringify(r);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    setRawCsv(serializeCsv([all[0], ...uniqueBody]));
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

  const exportJson = () => {
    const records = filteredBody.map((row) => {
      const obj: Record<string, string> = {};
      parsed.headers.forEach((h, i) => {
        obj[h || `col_${i + 1}`] = row[i] ?? '';
      });
      return obj;
    });
    downloadFile(JSON.stringify(records, null, 2), 'cleaned-data.json', 'application/json');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">CSV Viewer, Cleaner &amp; JSON Exporter</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Inspect CSV spreadsheets, trim whitespace, remove duplicate rows, filter records, and export CSV or JSON.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700">
            Upload .csv
            <input type="file" accept=".csv,text/csv" onChange={handleUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={trimWhitespace}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Trim Cells
          </button>
          <button
            type="button"
            onClick={deduplicateRows}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Remove Duplicates
          </button>
          <button
            type="button"
            onClick={() => downloadFile(serializeCsv([parsed.headers, ...filteredBody]), 'cleaned.csv', 'text/csv;charset=utf-8')}
            className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            Export .csv
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Export .json
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <label htmlFor="csv-raw" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Raw CSV Data
        </label>
        <textarea
          id="csv-raw"
          rows={6}
          value={rawCsv}
          onChange={(e) => setRawCsv(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-zinc-400">
            Showing <strong className="text-white">{filteredBody.length}</strong> of {parsed.body.length} rows
          </p>
          <input
            type="text"
            placeholder="Filter rows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white sm:w-64"
          />
        </div>

        <div className="max-h-80 overflow-auto rounded-xl border border-zinc-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-zinc-950 text-zinc-300">
              <tr>
                {parsed.headers.map((h, i) => (
                  <th key={i} className="border-b border-zinc-800 px-3 py-2 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70 bg-zinc-900/40 text-zinc-200">
              {filteredBody.slice(0, 100).map((row, ri) => (
                <tr key={ri}>
                  {parsed.headers.map((_, ci) => (
                    <td key={ci} className="whitespace-nowrap px-3 py-2 font-mono">{row[ci] ?? ''}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}