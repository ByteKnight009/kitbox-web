import { useState, useMemo } from 'react';

function fmtInr(val: number): string {
  return '₹' + Math.round(val).toLocaleString('en-IN');
}

export default function EmiSipCalculator() {
  const [tab, setTab] = useState<'sip' | 'emi'>('sip');

  // SIP state
  const [monthlySip, setMonthlySip] = useState('10000');
  const [sipRate, setSipRate] = useState('12');
  const [sipYears, setSipYears] = useState('10');
  const [inflation, setInflation] = useState('6');

  // EMI state
  const [loanAmount, setLoanAmount] = useState('800000');
  const [loanRate, setLoanRate] = useState('8.5');
  const [loanYears, setLoanYears] = useState('5');

  const sipStats = useMemo(() => {
    const p = Math.max(0, parseFloat(monthlySip) || 0);
    const r = Math.max(0, parseFloat(sipRate) || 0) / 100 / 12;
    const yrs = Math.min(50, Math.max(1, parseInt(sipYears, 10) || 1));
    const inf = Math.max(0, parseFloat(inflation) || 0) / 100;

    const months = yrs * 12;
    const invested = p * months;
    const futureValue = r > 0 ? p * ((Math.pow(1 + r, months) - 1) / r) * (1 + r) : invested;
    const realValue = futureValue / Math.pow(1 + inf, yrs);

    const schedule = Array.from({ length: yrs }, (_, i) => {
      const m = (i + 1) * 12;
      const inv = p * m;
      const val = r > 0 ? p * ((Math.pow(1 + r, m) - 1) / r) * (1 + r) : inv;
      return { year: i + 1, invested: inv, value: val };
    });

    return { invested, futureValue, gain: futureValue - invested, realValue, schedule };
  }, [monthlySip, sipRate, sipYears, inflation]);

  const emiStats = useMemo(() => {
    const P = Math.max(0, parseFloat(loanAmount) || 0);
    const r = Math.max(0, parseFloat(loanRate) || 0) / 100 / 12;
    const yrs = Math.min(40, Math.max(1, parseInt(loanYears, 10) || 1));
    const n = yrs * 12;

    const emi = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
    const totalPayment = emi * n;
    const totalInterest = totalPayment - P;

    let balance = P;
    const yearly: { year: number; principalPaid: number; interestPaid: number; endingBalance: number }[] = [];
    for (let y = 1; y <= yrs; y++) {
      let pPaid = 0;
      let iPaid = 0;
      for (let m = 0; m < 12; m++) {
        const interest = balance * r;
        const principal = Math.min(balance, emi - interest);
        iPaid += interest;
        pPaid += principal;
        balance = Math.max(0, balance - principal);
      }
      yearly.push({ year: y, principalPaid: pPaid, interestPaid: iPaid, endingBalance: balance });
    }

    return { emi, totalPayment, totalInterest, yearly };
  }, [loanAmount, loanRate, loanYears]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">SIP Compounding &amp; Loan EMI Planner</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Model systematic investment returns with inflation adjustment or inspect loan amortization schedules.
        </p>
      </div>

      <div className="flex w-fit gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
        <button
          type="button"
          onClick={() => setTab('sip')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'sip' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          SIP Wealth Calculator
        </button>
        <button
          type="button"
          onClick={() => setTab('emi')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'emi' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          Loan EMI Calculator
        </button>
      </div>

      {tab === 'sip' ? (
        <>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Monthly SIP (₹)</label>
              <input type="number" min={100} value={monthlySip} onChange={(e) => setMonthlySip(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Expected Return (% p.a.)</label>
              <input type="number" step="0.5" value={sipRate} onChange={(e) => setSipRate(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Duration (Years)</label>
              <input type="number" min={1} max={50} value={sipYears} onChange={(e) => setSipYears(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Inflation Rate (% p.a.)</label>
              <input type="number" step="0.5" value={inflation} onChange={(e) => setInflation(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Total Invested</p>
              <p className="mt-1 text-2xl font-bold text-white">{fmtInr(sipStats.invested)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Projected Corpus</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400">{fmtInr(sipStats.futureValue)}</p>
              <p className="mt-0.5 text-xs text-zinc-500">Est. Gains: {fmtInr(sipStats.gain)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Inflation-Adjusted Value</p>
              <p className="mt-1 text-2xl font-bold text-indigo-400">{fmtInr(sipStats.realValue)}</p>
              <p className="mt-0.5 text-xs text-zinc-500">In today&apos;s purchasing power</p>
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Year</th>
                  <th className="px-3 py-2">Invested</th>
                  <th className="px-3 py-2">Est. Gains</th>
                  <th className="px-3 py-2">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-zinc-200">
                {sipStats.schedule.map((row) => (
                  <tr key={row.year}>
                    <td className="px-3 py-2">Year {row.year}</td>
                    <td className="px-3 py-2">{fmtInr(row.invested)}</td>
                    <td className="px-3 py-2 text-emerald-400">{fmtInr(row.value - row.invested)}</td>
                    <td className="px-3 py-2 font-semibold">{fmtInr(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Loan Principal (₹)</label>
              <input type="number" min={1000} value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Interest Rate (% p.a.)</label>
              <input type="number" step="0.1" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Tenure (Years)</label>
              <input type="number" min={1} max={40} value={loanYears} onChange={(e) => setLoanYears(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Monthly EMI</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400">{fmtInr(emiStats.emi)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Total Interest Payable</p>
              <p className="mt-1 text-2xl font-bold text-amber-400">{fmtInr(emiStats.totalInterest)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-xs uppercase text-zinc-400">Total Payment</p>
              <p className="mt-1 text-2xl font-bold text-white">{fmtInr(emiStats.totalPayment)}</p>
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Year</th>
                  <th className="px-3 py-2">Principal Paid</th>
                  <th className="px-3 py-2">Interest Paid</th>
                  <th className="px-3 py-2">Ending Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-zinc-200">
                {emiStats.yearly.map((row) => (
                  <tr key={row.year}>
                    <td className="px-3 py-2">Year {row.year}</td>
                    <td className="px-3 py-2 text-emerald-400">{fmtInr(row.principalPaid)}</td>
                    <td className="px-3 py-2 text-amber-400">{fmtInr(row.interestPaid)}</td>
                    <td className="px-3 py-2">{fmtInr(row.endingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}