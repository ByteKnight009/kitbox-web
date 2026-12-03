import { useState, useMemo, type FormEvent } from 'react';

interface GradeOption {
  label: string;
  points: number;
}

interface ScaleConfig {
  label: string;
  max: number;
  grades: GradeOption[];
}

interface CourseItem {
  id: string;
  name: string;
  credits: number;
  points: number;
}

const SCALES: Record<'iit10' | 'std10' | 'us4', ScaleConfig> = {
  iit10: {
    label: '10-Point (A*/A=10, A-=9, B=8...)',
    max: 10,
    grades: [
      { label: 'A* / A (10)', points: 10 },
      { label: 'A- (9)', points: 9 },
      { label: 'B (8)', points: 8 },
      { label: 'B- (7)', points: 7 },
      { label: 'C (6)', points: 6 },
      { label: 'C- (5)', points: 5 },
      { label: 'D (4)', points: 4 },
      { label: 'F (0)', points: 0 },
    ],
  },
  std10: {
    label: '10-Point (O=10, A+=9, A=8...)',
    max: 10,
    grades: [
      { label: 'O (10)', points: 10 },
      { label: 'A+ (9)', points: 9 },
      { label: 'A (8)', points: 8 },
      { label: 'B+ (7)', points: 7 },
      { label: 'B (6)', points: 6 },
      { label: 'C (5)', points: 5 },
      { label: 'P (4)', points: 4 },
      { label: 'F (0)', points: 0 },
    ],
  },
  us4: {
    label: '4.0 Scale (A=4.0, A-=3.7, B+=3.3...)',
    max: 4,
    grades: [
      { label: 'A / A+ (4.0)', points: 4.0 },
      { label: 'A- (3.7)', points: 3.7 },
      { label: 'B+ (3.3)', points: 3.3 },
      { label: 'B (3.0)', points: 3.0 },
      { label: 'B- (2.7)', points: 2.7 },
      { label: 'C+ (2.3)', points: 2.3 },
      { label: 'C (2.0)', points: 2.0 },
      { label: 'D (1.0)', points: 1.0 },
      { label: 'F (0.0)', points: 0.0 },
    ],
  },
};

export default function CgpaCalculator() {
  const [tab, setTab] = useState<'sgpa' | 'target'>('sgpa');
  const [scaleKey, setScaleKey] = useState<'iit10' | 'std10' | 'us4'>('iit10');
  const scale = SCALES[scaleKey];

  const [courses, setCourses] = useState<CourseItem[]>([
    { id: '1', name: 'Algorithms & Data Structures', credits: 4, points: 9 },
    { id: '2', name: 'Operating Systems', credits: 4, points: 8 },
    { id: '3', name: 'Probability & Statistics', credits: 3, points: 10 },
    { id: '4', name: 'Systems Lab', credits: 2, points: 9 },
  ]);

  const [courseName, setCourseName] = useState('');
  const [courseCredits, setCourseCredits] = useState('4');
  const [coursePoints, setCoursePoints] = useState<number>(9);
  const [copied, setCopied] = useState(false);

  // Target CGPA planner state
  const [currentCgpa, setCurrentCgpa] = useState('8.15');
  const [completedCredits, setCompletedCredits] = useState('84');
  const [remainingCredits, setRemainingCredits] = useState('44');
  const [targetCgpa, setTargetCgpa] = useState('8.50');

  const handleScaleChange = (nextKey: 'iit10' | 'std10' | 'us4') => {
    setScaleKey(nextKey);
    const nextMax = SCALES[nextKey].max;
    setCoursePoints(SCALES[nextKey].grades[0].points);
    if (nextMax === 4) {
      setCurrentCgpa('3.40');
      setTargetCgpa('3.60');
    } else {
      setCurrentCgpa('8.15');
      setTargetCgpa('8.50');
    }
  };

  const sgpaStats = useMemo(() => {
    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    const weightedPoints = courses.reduce((sum, c) => sum + c.credits * c.points, 0);
    const sgpa = totalCredits > 0 ? weightedPoints / totalCredits : 0;
    return { totalCredits, weightedPoints, sgpa };
  }, [courses]);

  const targetStats = useMemo(() => {
    const curr = Math.max(0, parseFloat(currentCgpa) || 0);
    const done = Math.max(0, parseFloat(completedCredits) || 0);
    const rem = Math.max(0, parseFloat(remainingCredits) || 0);
    const target = Math.max(0, parseFloat(targetCgpa) || 0);

    if (rem <= 0) {
      return { requiredSpi: 0, feasible: curr >= target, maxPossible: curr, scenarios: [] };
    }

    const totalCredits = done + rem;
    const requiredSpi = (target * totalCredits - curr * done) / rem;
    const maxPossible = (curr * done + scale.max * rem) / totalCredits;

    const sampleSpis =
      scale.max === 4 ? [2.8, 3.0, 3.3, 3.7, 4.0] : [7.5, 8.0, 8.5, 9.0, 9.5, 10.0];

    const scenarios = sampleSpis.map((spi) => ({
      spi,
      finalCgpa: (curr * done + spi * rem) / totalCredits,
    }));

    return {
      requiredSpi,
      feasible: requiredSpi <= scale.max,
      maxPossible,
      scenarios,
    };
  }, [currentCgpa, completedCredits, remainingCredits, targetCgpa, scale.max]);

  const handleAddCourse = (e: FormEvent) => {
    e.preventDefault();
    const credits = Math.max(0.5, parseFloat(courseCredits) || 0);
    if (credits <= 0) return;

    setCourses((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: courseName.trim() || `Course ${prev.length + 1}`,
        credits,
        points: coursePoints,
      },
    ]);
    setCourseName('');
  };

  const updateCourse = (id: string, field: 'name' | 'credits' | 'points', value: string | number) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (field === 'name') return { ...c, name: String(value) };
        if (field === 'credits') return { ...c, credits: Math.max(0, Number(value) || 0) };
        return { ...c, points: Number(value) || 0 };
      })
    );
  };

  const exportCsv = () => {
    const header = 'Course,Credits,Grade Points,Weighted Points\n';
    const rows = courses
      .map(
        (c) =>
          `"${c.name.replace(/"/g, '""')}",${c.credits},${c.points},${(c.credits * c.points).toFixed(2)}`
      )
      .join('\n');
    const footer = `\nTotal Credits,${sgpaStats.totalCredits},SGPA,${sgpaStats.sgpa.toFixed(3)}`;
    const blob = new Blob([header + rows + footer], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sgpa-breakdown.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = async () => {
    const lines = courses.map(
      (c) => `- ${c.name} (${c.credits} cr): ${c.points}`
    );
    const text = `SGPA Summary: ${sgpaStats.sgpa.toFixed(2)} / ${scale.max} (${sgpaStats.totalCredits} credits)\n${lines.join('\n')}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            SGPA / CGPA &amp; Target SPI Calculator
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Compute credit-weighted semester GPA or plan the exact SPI needed for your target CPI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="grade-scale" className="mb-1 block text-xs text-zinc-400">
              Grading Scale
            </label>
            <select
              id="grade-scale"
              value={scaleKey}
              onChange={(e) => handleScaleChange(e.target.value as 'iit10' | 'std10' | 'us4')}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {Object.entries(SCALES).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('sgpa')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'sgpa' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Semester SGPA Calculator
        </button>
        <button
          type="button"
          onClick={() => setTab('target')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'target' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Target CGPA Planner
        </button>
      </div>

      {tab === 'sgpa' ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Calculated SGPA
              </p>
              <p className="mt-1.5 text-3xl font-bold text-emerald-400">
                {sgpaStats.sgpa.toFixed(2)}
                <span className="text-base font-normal text-zinc-500"> / {scale.max}</span>
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Total Credits
              </p>
              <p className="mt-1.5 text-3xl font-bold text-white">{sgpaStats.totalCredits}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {sgpaStats.weightedPoints.toFixed(1)} total grade points
              </p>
            </div>

            <div className="flex flex-col justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <button
                type="button"
                onClick={exportCsv}
                className="w-full rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-zinc-700"
              >
                Download CSV Backup
              </button>
              <button
                type="button"
                onClick={copySummary}
                className="w-full rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
              >
                {copied ? 'Copied Summary!' : 'Copy Plain-Text Summary'}
              </button>
            </div>
          </div>

          {/* Add Course Form */}
          <form
            onSubmit={handleAddCourse}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5"
          >
            <h2 className="mb-4 text-sm font-semibold text-zinc-200">Add Course</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label htmlFor="course-name" className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Course Name / Code
                </label>
                <input
                  id="course-name"
                  type="text"
                  placeholder="e.g., CS-301 Computer Networks"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="course-credits" className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Credits
                </label>
                <input
                  id="course-credits"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={courseCredits}
                  onChange={(e) => setCourseCredits(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="course-grade" className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Grade
                </label>
                <select
                  id="course-grade"
                  value={coursePoints}
                  onChange={(e) => setCoursePoints(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  {scale.grades.map((g) => (
                    <option key={g.label} value={g.points}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  + Add
                </button>
              </div>
            </div>
          </form>

          {/* Course List */}
          <div className="space-y-2.5">
            {courses.map((course) => (
              <div
                key={course.id}
                className="grid grid-cols-1 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={course.name}
                  onChange={(e) => updateCourse(course.id, 'name', e.target.value)}
                  aria-label="Course name"
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none sm:col-span-6"
                />
                <div className="flex items-center gap-2 sm:col-span-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={course.credits}
                    onChange={(e) => updateCourse(course.id, 'credits', e.target.value)}
                    aria-label="Course credits"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <span className="text-xs text-zinc-500">cr</span>
                </div>
                <select
                  value={course.points}
                  onChange={(e) => updateCourse(course.id, 'points', e.target.value)}
                  aria-label="Course grade"
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none sm:col-span-3"
                >
                  {scale.grades.map((g) => (
                    <option key={g.label} value={g.points}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => setCourses((prev) => prev.filter((c) => c.id !== course.id))}
                    aria-label={`Remove ${course.name}`}
                    className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                  >
                    X
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Target CGPA Planner */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="curr-cgpa" className="mb-1.5 block text-xs font-medium text-zinc-400">
                Current CGPA / CPI
              </label>
              <input
                id="curr-cgpa"
                type="number"
                step="0.01"
                min="0"
                max={scale.max}
                value={currentCgpa}
                onChange={(e) => setCurrentCgpa(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="done-credits" className="mb-1.5 block text-xs font-medium text-zinc-400">
                Credits Completed So Far
              </label>
              <input
                id="done-credits"
                type="number"
                min="0"
                value={completedCredits}
                onChange={(e) => setCompletedCredits(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="rem-credits" className="mb-1.5 block text-xs font-medium text-zinc-400">
                Remaining Credits
              </label>
              <input
                id="rem-credits"
                type="number"
                min="1"
                value={remainingCredits}
                onChange={(e) => setRemainingCredits(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="target-cgpa" className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Final CGPA
              </label>
              <input
                id="target-cgpa"
                type="number"
                step="0.01"
                min="0"
                max={scale.max}
                value={targetCgpa}
                onChange={(e) => setTargetCgpa(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Required Average SPI in Remaining Credits
            </p>
            <p
              className={`mt-2 text-3xl font-bold ${
                targetStats.feasible ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {targetStats.requiredSpi.toFixed(2)}
              <span className="text-base font-normal text-zinc-500"> / {scale.max}</span>
            </p>
            <p className="mt-1.5 text-sm text-zinc-400">
              {targetStats.feasible
                ? `Achievable! Scoring an average of ${targetStats.requiredSpi.toFixed(2)} across your next ${remainingCredits} credits brings your CGPA to ${targetCgpa}.`
                : `Exceeds the ${scale.max} scale ceiling. Your maximum possible CGPA (with ${scale.max} in every remaining course) is ${targetStats.maxPossible.toFixed(2)}.`}
            </p>

            {targetStats.scenarios.length > 0 && (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {targetStats.scenarios.map((s) => (
                  <div
                    key={s.spi}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-center"
                  >
                    <p className="text-xs text-zinc-500">If Avg SPI = {s.spi.toFixed(1)}</p>
                    <p className="mt-1 text-base font-bold text-white">
                      {s.finalCgpa.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}