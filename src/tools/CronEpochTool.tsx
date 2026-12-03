import { useState, useEffect, useMemo } from 'react';

function matchCronField(expr: string, val: number, min: number, max: number): boolean {
  return expr.split(',').some((part) => {
    const [rangePart, stepPart] = part.trim().split('/');
    const step = stepPart ? parseInt(stepPart, 10) : 1;
    if (Number.isNaN(step) || step <= 0) return false;

    if (rangePart === '*') {
      return (val - min) % step === 0;
    }
    if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-').map((n) => parseInt(n, 10));
      if (Number.isNaN(a) || Number.isNaN(b)) return false;
      return val >= a && val <= b && (val - a) % step === 0;
    }
    const exact = parseInt(rangePart, 10);
    return !Number.isNaN(exact) && exact >= min && exact <= max && val === exact;
  });
}

function getNextCronRuns(cron: string): { valid: boolean; runs: Date[]; error?: string } {
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) {
    return { valid: false, runs: [], error: 'Standard cron requires exactly 5 fields: minute hour day month weekday' };
  }
  const [minF, hourF, domF, monF, dowF] = fields;
  const cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const runs: Date[] = [];
  const maxChecks = 525600; // 1 year of minutes
  for (let i = 0; i < maxChecks && runs.length < 5; i++) {
    const m = cursor.getMinutes();
    const h = cursor.getHours();
    const dom = cursor.getDate();
    const mon = cursor.getMonth() + 1;
    const dow = cursor.getDay();

    if (
      matchCronField(minF, m, 0, 59) &&
      matchCronField(hourF, h, 0, 23) &&
      matchCronField(domF, dom, 1, 31) &&
      matchCronField(monF, mon, 1, 12) &&
      matchCronField(dowF, dow, 0, 6)
    ) {
      runs.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  return runs.length > 0
    ? { valid: true, runs }
    : { valid: false, runs: [], error: 'No matching run times found in the next 365 days (check field syntax).' };
}

export default function CronEpochTool() {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [epochInput, setEpochInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [cronExpr, setCronExpr] = useState('30 9 * * 1-5');

  useEffect(() => {
    const id = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedDate = useMemo(() => {
    const raw = Number(epochInput.trim());
    if (!epochInput.trim() || Number.isNaN(raw)) return null;
    const ms = Math.abs(raw) >= 1e12 ? raw : raw * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [epochInput]);

  const cronAnalysis = useMemo(() => getNextCronRuns(cronExpr), [cronExpr]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Unix Epoch &amp; Cron Expression Parser</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Convert Unix timestamps (seconds or milliseconds) and preview upcoming 5-field cron schedules.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Current Unix Epoch</p>
          <p className="font-mono text-lg font-bold text-emerald-400">{nowSec}</p>
        </div>
      </div>

      {/* Epoch Converter */}
      <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-white">Unix Timestamp Converter</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={epochInput}
            onChange={(e) => setEpochInput(e.target.value)}
            placeholder="Enter Unix timestamp in seconds or ms..."
            aria-label="Unix timestamp"
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
          />
          <button
            type="button"
            onClick={() => setEpochInput(String(Math.floor(Date.now() / 1000)))}
            className="rounded-lg bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            Use Current Time
          </button>
        </div>

        {parsedDate ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
              <p className="text-xs text-zinc-500">Local Time</p>
              <p className="mt-1 font-mono text-sm text-zinc-200">{parsedDate.toString()}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
              <p className="text-xs text-zinc-500">UTC / ISO-8601</p>
              <p className="mt-1 font-mono text-sm text-indigo-300">{parsedDate.toISOString()}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-rose-400">Enter a valid numeric timestamp.</p>
        )}
      </div>

      {/* Cron Parser */}
      <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">5-Field Cron Schedule Tester</h2>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['Every 5m', '*/5 * * * *'],
              ['Daily 9:00', '0 9 * * *'],
              ['Weekdays 9:30', '30 9 * * 1-5'],
              ['Sunday Midnight', '0 0 * * 0'],
            ].map(([label, expr]) => (
              <button
                key={label}
                type="button"
                onClick={() => setCronExpr(expr)}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-700"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="cron-input" className="mb-1.5 block text-xs text-zinc-400">
            Cron Expression (<code className="text-zinc-300">minute hour day-of-month month day-of-week</code>)
          </label>
          <input
            id="cron-input"
            type="text"
            value={cronExpr}
            onChange={(e) => setCronExpr(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-emerald-300"
          />
        </div>

        {cronAnalysis.valid ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-400">Next 5 Scheduled Executions (Local Time):</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {cronAnalysis.runs.map((d, i) => (
                <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200">
                  <span className="block text-[10px] text-zinc-500">Run #{i + 1}</span>
                  {d.toLocaleString()}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-rose-400">{cronAnalysis.error}</p>
        )}
      </div>
    </div>
  );
}