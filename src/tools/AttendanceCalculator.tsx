import { useState, useEffect, useMemo } from 'react';

interface SubjectRecord {
  id: string;
  name: string;
  attended: number;
  total: number;
  remaining?: number;
}

interface CalcResult {
  percentage: number;
  isSafe: boolean;
  safeBunks: number;
  classesNeeded: number;
  maxPossiblePct: number | null;
  isRecoverable: boolean;
}

const STORAGE_KEY = 'kitbox_attendance_subjects_v1';
const TARGET_KEY = 'kitbox_attendance_target_v1';

function calculateStats(
  attended: number,
  total: number,
  targetPct: number,
  remaining?: number
): CalcResult {
  const safeTotal = Math.max(0, total);
  const safeAttended = Math.min(Math.max(0, attended), safeTotal);
  const r = Math.min(Math.max(targetPct, 1), 99.9) / 100;

  if (safeTotal === 0) {
    return {
      percentage: 100,
      isSafe: true,
      safeBunks: 0,
      classesNeeded: 0,
      maxPossiblePct: 100,
      isRecoverable: true,
    };
  }

  const percentage = (safeAttended / safeTotal) * 100;
  const isSafe = percentage >= targetPct;

  const safeBunks = isSafe
    ? Math.max(0, Math.floor((safeAttended - r * safeTotal) / r))
    : 0;

  const classesNeeded = !isSafe
    ? Math.max(1, Math.ceil((r * safeTotal - safeAttended) / (1 - r)))
    : 0;

  let maxPossiblePct: number | null = null;
  let isRecoverable = true;

  if (typeof remaining === 'number' && remaining >= 0) {
    const finalTotal = safeTotal + remaining;
    const finalMaxAttended = safeAttended + remaining;
    maxPossiblePct = finalTotal > 0 ? (finalMaxAttended / finalTotal) * 100 : 100;
    isRecoverable = maxPossiblePct >= targetPct;
  }

  return {
    percentage,
    isSafe,
    safeBunks,
    classesNeeded,
    maxPossiblePct,
    isRecoverable,
  };
}

export default function AttendanceCalculator() {
  const [targetPct, setTargetPct] = useState<number>(() => {
    const saved = localStorage.getItem(TARGET_KEY);
    return saved ? Number(saved) || 75 : 75;
  });

  const [subjects, setSubjects] = useState<SubjectRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Fallback to starter subjects if localStorage is corrupted
    }
    return [
      { id: '1', name: 'Data Structures & Algorithms', attended: 26, total: 30 },
      { id: '2', name: 'Operating Systems', attended: 19, total: 28 },
    ];
  });

  const [newName, setNewName] = useState('');
  const [newAttended, setNewAttended] = useState('15');
  const [newTotal, setNewTotal] = useState('20');
  const [newRemaining, setNewRemaining] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem(TARGET_KEY, String(targetPct));
  }, [targetPct]);

  const aggregate = useMemo(() => {
    const totalAttended = subjects.reduce((acc, s) => acc + s.attended, 0);
    const totalConducted = subjects.reduce((acc, s) => acc + s.total, 0);
    const belowTargetCount = subjects.filter(
      (s) => calculateStats(s.attended, s.total, targetPct).percentage < targetPct
    ).length;

    return {
      totalAttended,
      totalConducted,
      overallPct: totalConducted > 0 ? (totalAttended / totalConducted) * 100 : 0,
      belowTargetCount,
    };
  }, [subjects, targetPct]);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    const total = Math.max(0, parseInt(newTotal, 10) || 0);
    const attended = Math.min(Math.max(0, parseInt(newAttended, 10) || 0), total);
    const remaining =
      newRemaining.trim() !== '' ? Math.max(0, parseInt(newRemaining, 10) || 0) : undefined;

    setSubjects((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: trimmed,
        attended,
        total,
        remaining,
      },
    ]);

    setNewName('');
    setNewAttended('0');
    setNewTotal('0');
    setNewRemaining('');
  };

  const logClass = (id: string, present: boolean) => {
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        return {
          ...s,
          attended: present ? s.attended + 1 : s.attended,
          total: s.total + 1,
          remaining:
            typeof s.remaining === 'number' ? Math.max(0, s.remaining - 1) : undefined,
        };
      })
    );
  };

  const updateCount = (id: string, field: 'attended' | 'total', value: number) => {
    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const cleanVal = Math.max(0, value);
        if (field === 'total') {
          return {
            ...s,
            total: cleanVal,
            attended: Math.min(s.attended, cleanVal),
          };
        }
        return {
          ...s,
          attended: Math.min(cleanVal, s.total),
        };
      })
    );
  };

  const removeSubject = (id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
  };

  const copySummary = async () => {
    const lines = subjects.map((s) => {
      const stats = calculateStats(s.attended, s.total, targetPct, s.remaining);
      const action = stats.isSafe
        ? `Can bunk ${stats.safeBunks}`
        : `Need ${stats.classesNeeded} in a row`;
      return `• ${s.name}: ${s.attended}/${s.total} (${stats.percentage.toFixed(1)}%) — ${action}`;
    });

    const report = `Attendance Report (Target: ${targetPct}%)\nOverall: ${aggregate.overallPct.toFixed(
      1
    )}%\n\n${lines.join('\n')}`;

    await navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      {/* Header & Target Selector */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Attendance & Bunk Calculator</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track subject-wise safe bunks and recovery targets. Saved locally in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Target:
          </span>
          {[75, 80, 85].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTargetPct(preset)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                targetPct === preset
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {preset}%
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={99}
            value={targetPct}
            onChange={(e) => setTargetPct(Math.min(99, Math.max(1, Number(e.target.value) || 75)))}
            aria-label="Custom target percentage"
            className="w-16 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-center text-sm font-semibold text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Aggregate Overview Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">Aggregate Attendance</p>
          <p
            className={`mt-1 text-2xl font-bold ${
              aggregate.overallPct >= targetPct ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {aggregate.overallPct.toFixed(2)}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {aggregate.totalAttended} / {aggregate.totalConducted} total classes
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-wider text-slate-400">Subjects Below {targetPct}%</p>
          <p
            className={`mt-1 text-2xl font-bold ${
              aggregate.belowTargetCount === 0 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {aggregate.belowTargetCount} / {subjects.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {aggregate.belowTargetCount === 0
              ? 'All subjects above threshold'
              : 'Requires immediate attendance'}
          </p>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Share Status</p>
            <p className="mt-1 text-sm text-slate-300">Copy plain-text summary</p>
          </div>
          <button
            type="button"
            onClick={copySummary}
            className="rounded-lg bg-slate-800 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Add Subject Form */}
      <form
        onSubmit={handleAddSubject}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-12"
      >
        <input
          type="text"
          placeholder="Subject / Lab name (e.g., Compiler Design)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          required
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-5"
        />
        <input
          type="number"
          min={0}
          placeholder="Attended"
          value={newAttended}
          onChange={(e) => setNewAttended(e.target.value)}
          required
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
        />
        <input
          type="number"
          min={0}
          placeholder="Conducted"
          value={newTotal}
          onChange={(e) => setNewTotal(e.target.value)}
          required
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
        />
        <input
          type="number"
          min={0}
          placeholder="Left (opt.)"
          value={newRemaining}
          onChange={(e) => setNewRemaining(e.target.value)}
          title="Optional: classes remaining in semester"
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-1"
        />
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 sm:col-span-2"
        >
          + Add
        </button>
      </form>

      {/* Subject Cards */}
      <div className="space-y-3">
        {subjects.map((subject) => {
          const stats = calculateStats(
            subject.attended,
            subject.total,
            targetPct,
            subject.remaining
          );

          return (
            <div
              key={subject.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition hover:border-slate-700"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-white">{subject.name}</h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        stats.isSafe
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {stats.percentage.toFixed(2)}%
                    </span>
                  </div>

                  <p className="text-sm text-slate-300">
                    {stats.isSafe ? (
                      stats.safeBunks > 0 ? (
                        <>
                          Safe to bunk{' '}
                          <span className="font-bold text-emerald-400">
                            {stats.safeBunks} {stats.safeBunks === 1 ? 'class' : 'classes'}
                          </span>{' '}
                          and stay ≥ {targetPct}%
                        </>
                      ) : (
                        <span className="font-medium text-amber-400">
                          On the edge — skipping the next class drops you below {targetPct}%
                        </span>
                      )
                    ) : (
                      <>
                        Attend the next{' '}
                        <span className="font-bold text-rose-400">
                          {stats.classesNeeded}{' '}
                          {stats.classesNeeded === 1 ? 'class' : 'classes'} in a row
                        </span>{' '}
                        to reach {targetPct}%
                      </>
                    )}
                  </p>

                  {stats.maxPossiblePct !== null && (
                    <p
                      className={`text-xs ${
                        stats.isRecoverable ? 'text-slate-400' : 'text-rose-400 font-medium'
                      }`}
                    >
                      Max possible by semester end ({subject.remaining} left):{' '}
                      {stats.maxPossiblePct.toFixed(1)}%
                      {!stats.isRecoverable && ' — Shortage cannot be recovered without condonation'}
                    </p>
                  )}
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-300">
                    <input
                      type="number"
                      min={0}
                      max={subject.total}
                      value={subject.attended}
                      onChange={(e) =>
                        updateCount(subject.id, 'attended', parseInt(e.target.value, 10) || 0)
                      }
                      aria-label={`${subject.name} attended`}
                      className="w-11 bg-transparent text-center font-semibold text-white focus:outline-none"
                    />
                    <span className="text-slate-500">/</span>
                    <input
                      type="number"
                      min={0}
                      value={subject.total}
                      onChange={(e) =>
                        updateCount(subject.id, 'total', parseInt(e.target.value, 10) || 0)
                      }
                      aria-label={`${subject.name} total`}
                      className="w-11 bg-transparent text-center font-semibold text-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => logClass(subject.id, true)}
                    className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-600/30"
                  >
                    + Present
                  </button>
                  <button
                    type="button"
                    onClick={() => logClass(subject.id, false)}
                    className="rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-600/30"
                  >
                    + Bunk
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSubject(subject.id)}
                    aria-label={`Delete ${subject.name}`}
                    className="rounded-lg px-2 py-1.5 text-xs text-slate-500 transition hover:bg-slate-800 hover:text-rose-400"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}