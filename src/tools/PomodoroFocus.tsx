import { useState, useEffect, useRef, type FormEvent } from 'react';

interface FocusTask {
  id: string;
  title: string;
  done: boolean;
}

type Mode = 'focus' | 'short' | 'long';

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export default function PomodoroFocus() {
  const [durations, setDurations] = useState({ focus: 25, short: 5, long: 15 });
  const [mode, setMode] = useState<Mode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState<number>(() => {
    return Number(localStorage.getItem('kitbox_pomodoro_count') || 0);
  });
  const [tasks, setTasks] = useState<FocusTask[]>(() => {
    try {
      const saved = localStorage.getItem('kitbox_pomodoro_tasks');
      return saved ? JSON.parse(saved) : [{ id: '1', title: 'Complete problem set', done: false }];
    } catch {
      return [];
    }
  });
  const [newTask, setNewTask] = useState('');
  const endTimeRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('kitbox_pomodoro_count', String(sessionsCompleted));
  }, [sessionsCompleted]);

  useEffect(() => {
    localStorage.setItem('kitbox_pomodoro_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    if (!running) {
      endTimeRef.current = null;
      return;
    }
    endTimeRef.current = Date.now() + secondsLeft * 1000;
    const timer = window.setInterval(() => {
      if (!endTimeRef.current) return;
      const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setRunning(false);
        playChime();
        if (mode === 'focus') {
          setSessionsCompleted((c) => c + 1);
        }
      }
    }, 250);
    return () => clearInterval(timer);
  }, [running, mode]);

  const switchMode = (next: Mode) => {
    setRunning(false);
    setMode(next);
    setSecondsLeft(durations[next] * 60);
  };

  const updateDuration = (target: Mode, mins: number) => {
    const clean = Math.min(120, Math.max(1, mins || 1));
    setDurations((prev) => ({ ...prev, [target]: clean }));
    if (mode === target && !running) {
      setSecondsLeft(clean * 60);
    }
  };

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), title: newTask.trim(), done: false }]);
    setNewTask('');
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalSecs = durations[mode] * 60;
  const progress = totalSecs > 0 ? ((totalSecs - secondsLeft) / totalSecs) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Study Timer &amp; Pomodoro Tracker</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Drift-free focus timer with Web Audio chime and persistent study task list.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-right">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Completed Sessions</p>
          <p className="text-xl font-bold text-emerald-400">
            {sessionsCompleted} <span className="text-xs font-normal text-zinc-500">({sessionsCompleted * durations.focus} mins)</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center lg:col-span-7">
          <div className="flex justify-center gap-2">
            {(
              [
                ['focus', 'Focus'],
                ['short', 'Short Break'],
                ['long', 'Long Break'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchMode(key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  mode === key ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="py-4 font-mono text-6xl font-bold tracking-tight text-white sm:text-7xl">
            {mins}:{secs}
          </div>

          <div className="mx-auto h-2 w-full max-w-md overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              {running ? 'Pause' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(durations[mode] * 60);
              }}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-700"
            >
              Reset
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-zinc-800 pt-4 text-left">
            {(
              [
                ['focus', 'Focus (min)'],
                ['short', 'Short (min)'],
                ['long', 'Long (min)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="mb-1 block text-xs text-zinc-400">{label}</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={durations[key]}
                  onChange={(e) => updateDuration(key, Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-sm text-white"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-5">
          <h2 className="text-sm font-semibold text-white">Study Session Checklist</h2>
          <form onSubmit={addTask} className="flex gap-2">
            <input
              type="text"
              placeholder="Add topic or task..."
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
              Add
            </button>
          </form>

          <div className="space-y-2">
            {tasks.length === 0 && <p className="text-xs text-zinc-500">No tasks added yet.</p>}
            {tasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() =>
                      setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                    }
                    className="rounded border-zinc-700 bg-zinc-900 text-indigo-600"
                  />
                  <span className={t.done ? 'text-zinc-500 line-through' : 'text-zinc-200'}>{t.title}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                  className="text-xs text-zinc-500 hover:text-rose-400"
                >
                  X
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}