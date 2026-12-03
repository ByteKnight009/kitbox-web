import { useState, useEffect, useMemo } from 'react';
import LZString from 'lz-string';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  Plus,
  Trash2,
  Share2,
  Check,
  RotateCcw,
  Users,
  Receipt,
  CheckCircle2,
  FileDown,
} from 'lucide-react';

type SplitType = 'equal' | 'exact' | 'percent' | 'shares';

interface Expense {
  id: string;
  title: string;
  amount: number;
  paidBy: string;
  splitType: SplitType;
  shares: Record<string, number>;
  isSettlement?: boolean;
}

interface BillState {
  tripName: string;
  people: string[];
  upiIds: Record<string, string>;
  expenses: Expense[];
}

interface Settlement {
  from: string;
  to: string;
  amount: number;
}

const DEFAULT_STATE: BillState = {
  tripName: 'Weekend Trip / Dinner',
  people: ['Adarsh', 'Rahul'],
  upiIds: {},
  expenses: [],
};

function computeDirectSettlements(people: string[], expenses: Expense[]): Settlement[] {
  const pair: Record<string, Record<string, number>> = {};
  people.forEach((a) => {
    pair[a] = {};
    people.forEach((b) => (pair[a][b] = 0));
  });

  for (const exp of expenses) {
    for (const [member, owed] of Object.entries(exp.shares)) {
      if (member !== exp.paidBy && owed > 0 && pair[member]?.[exp.paidBy] !== undefined) {
        pair[member][exp.paidBy] += owed;
      }
    }
  }

  const settlements: Settlement[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i];
      const b = people[j];
      const net = Math.round((pair[a][b] - pair[b][a]) * 100) / 100;
      if (net > 0.01) settlements.push({ from: a, to: b, amount: net });
      else if (net < -0.01) settlements.push({ from: b, to: a, amount: -net });
    }
  }
  return settlements;
}

function computeMinimumSettlements(people: string[], expenses: Expense[]): Settlement[] {
  const balances: Record<string, number> = {};
  people.forEach((p) => (balances[p] = 0));

  for (const exp of expenses) {
    if (balances[exp.paidBy] !== undefined) balances[exp.paidBy] += exp.amount;
    for (const [member, owed] of Object.entries(exp.shares)) {
      if (balances[member] !== undefined) balances[member] -= owed;
    }
  }

  const debtors: { name: string; amount: number }[] = [];
  const creditors: { name: string; amount: number }[] = [];

  for (const [name, bal] of Object.entries(balances)) {
    const rounded = Math.round(bal * 100) / 100;
    if (rounded < -0.01) debtors.push({ name, amount: -rounded });
    else if (rounded > 0.01) creditors.push({ name, amount: rounded });
  }

  const settlements: Settlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    settlements.push({
      from: debtors[i].name,
      to: creditors[j].name,
      amount: Math.round(pay * 100) / 100,
    });
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return settlements;
}

function loadFromHash(): BillState {
  try {
    const hash = window.location.hash;
    if (hash.startsWith('#data=')) {
      const json = LZString.decompressFromEncodedURIComponent(hash.slice(6));
      if (json) {
        const parsed = JSON.parse(json) as Partial<BillState>;
        if (Array.isArray(parsed.people) && Array.isArray(parsed.expenses)) {
          const migratedExpenses: Expense[] = parsed.expenses.map((e: any) => {
            if (e.shares) return e as Expense;
            const list: string[] = Array.isArray(e.splitAmong) ? e.splitAmong : [];
            const shares: Record<string, number> = {};
            const per = list.length > 0 ? e.amount / list.length : 0;
            list.forEach((m) => (shares[m] = per));
            return {
              id: e.id ?? crypto.randomUUID(),
              title: e.title ?? 'Expense',
              amount: Number(e.amount) || 0,
              paidBy: e.paidBy ?? parsed.people![0],
              splitType: 'equal',
              shares,
            };
          });
          return {
            tripName: parsed.tripName ?? DEFAULT_STATE.tripName,
            people: parsed.people,
            upiIds: parsed.upiIds ?? {},
            expenses: migratedExpenses,
          };
        }
      }
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_STATE;
}

// Strip non-ASCII chars so standard Helvetica in pdf-lib never throws
function safePdfText(str: string): string {
  return str.replace(/[^\x20-\x7E]/g, '').trim() || '-';
}

export default function BillSplitter() {
  const [state, setState] = useState<BillState>(() => loadFromHash());
  const [newPerson, setNewPerson] = useState('');
  const [simplifyDebts, setSimplifyDebts] = useState(false);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(state.people[0] ?? '');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [equalMembers, setEqualMembers] = useState<string[]>(state.people);
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(state));
    window.history.replaceState(null, '', `#data=${compressed}`);
  }, [state]);

  useEffect(() => {
    if (!state.people.includes(paidBy) && state.people.length > 0) {
      setPaidBy(state.people[0]);
    }
  }, [state.people, paidBy]);

  const handleSwitchSplitType = (next: SplitType) => {
    setSplitType(next);
    setFormError('');
    const nextInputs: Record<string, string> = {};
    if (next === 'shares') {
      state.people.forEach((p) => (nextInputs[p] = '1'));
    } else if (next === 'percent' && state.people.length > 0) {
      const even = (100 / state.people.length).toFixed(1);
      state.people.forEach((p) => (nextInputs[p] = even));
    } else if (next === 'exact') {
      const num = parseFloat(amount);
      const even =
        !isNaN(num) && state.people.length > 0 ? (num / state.people.length).toFixed(2) : '';
      state.people.forEach((p) => (nextInputs[p] = even));
    }
    setCustomInputs(nextInputs);
  };

  const totalSpent = useMemo(
    () => state.expenses.filter((e) => !e.isSettlement).reduce((sum, e) => sum + e.amount, 0),
    [state.expenses]
  );

  const netBalances = useMemo(() => {
    const bal: Record<string, number> = {};
    state.people.forEach((p) => (bal[p] = 0));
    for (const exp of state.expenses) {
      if (bal[exp.paidBy] !== undefined) bal[exp.paidBy] += exp.amount;
      for (const [m, owed] of Object.entries(exp.shares)) {
        if (bal[m] !== undefined) bal[m] -= owed;
      }
    }
    return bal;
  }, [state.people, state.expenses]);

  const settlements = useMemo(
    () =>
      simplifyDebts
        ? computeMinimumSettlements(state.people, state.expenses)
        : computeDirectSettlements(state.people, state.expenses),
    [state.people, state.expenses, simplifyDebts]
  );

  const numAmount = parseFloat(amount) || 0;
  const enteredSum = useMemo(() => {
    return state.people.reduce((sum, p) => sum + (parseFloat(customInputs[p] ?? '0') || 0), 0);
  }, [state.people, customInputs]);

  const addPerson = () => {
    const trimmed = newPerson.trim();
    if (!trimmed || state.people.includes(trimmed)) return;
    setState((prev) => ({ ...prev, people: [...prev.people, trimmed] }));
    setEqualMembers((prev) => [...prev, trimmed]);
    if (splitType === 'shares') {
      setCustomInputs((prev) => ({ ...prev, [trimmed]: '1' }));
    }
    setNewPerson('');
  };

  const updateUpiId = (person: string, upi: string) => {
    setState((prev) => ({
      ...prev,
      upiIds: { ...prev.upiIds, [person]: upi.trim() },
    }));
  };

  const removePerson = (name: string) => {
    setState((prev) => {
      const { [name]: _, ...restUpi } = prev.upiIds;
      return {
        ...prev,
        people: prev.people.filter((p) => p !== name),
        upiIds: restUpi,
        expenses: prev.expenses
          .filter((e) => e.paidBy !== name)
          .map((e) => {
            const { [name]: __, ...restShares } = e.shares;
            return { ...e, shares: restShares };
          }),
      };
    });
    setEqualMembers((prev) => prev.filter((p) => p !== name));
  };

  const toggleEqualMember = (name: string) => {
    setEqualMembers((prev) =>
      prev.includes(name) ? prev.filter((m) => m !== name) : [...prev, name]
    );
  };

  const addExpense = () => {
    setFormError('');
    if (!title.trim()) {
      setFormError('Enter a description (e.g., Dinner, Cab).');
      return;
    }
    if (isNaN(numAmount) || numAmount <= 0) {
      setFormError('Enter a valid amount greater than 0.');
      return;
    }

    const shares: Record<string, number> = {};

    if (splitType === 'equal') {
      if (equalMembers.length === 0) {
        setFormError('Select at least one person to split with.');
        return;
      }
      const per = numAmount / equalMembers.length;
      equalMembers.forEach((m) => (shares[m] = per));
    } else if (splitType === 'exact') {
      if (Math.abs(enteredSum - numAmount) > 0.05) {
        setFormError(
          `Exact amounts sum to ₹${enteredSum.toFixed(2)}, but total is ₹${numAmount.toFixed(2)}.`
        );
        return;
      }
      state.people.forEach((p) => {
        const val = parseFloat(customInputs[p] ?? '0') || 0;
        if (val > 0) shares[p] = val;
      });
    } else if (splitType === 'percent') {
      if (Math.abs(enteredSum - 100) > 0.1) {
        setFormError(`Percentages must add up to 100% (currently ${enteredSum.toFixed(1)}%).`);
        return;
      }
      state.people.forEach((p) => {
        const pct = parseFloat(customInputs[p] ?? '0') || 0;
        if (pct > 0) shares[p] = (numAmount * pct) / 100;
      });
    } else if (splitType === 'shares') {
      if (enteredSum <= 0) {
        setFormError('Total shares must be greater than 0.');
        return;
      }
      state.people.forEach((p) => {
        const w = parseFloat(customInputs[p] ?? '0') || 0;
        if (w > 0) shares[p] = (numAmount * w) / enteredSum;
      });
    }

    const expense: Expense = {
      id: crypto.randomUUID(),
      title: title.trim(),
      amount: numAmount,
      paidBy,
      splitType,
      shares,
    };

    setState((prev) => ({ ...prev, expenses: [expense, ...prev.expenses] }));
    setTitle('');
    setAmount('');
    if (splitType === 'exact') setCustomInputs({});
  };

  const handleMarkPaid = (s: Settlement) => {
    const payment: Expense = {
      id: crypto.randomUUID(),
      title: `Settlement: ${s.from} paid ${s.to}`,
      amount: s.amount,
      paidBy: s.from,
      splitType: 'exact',
      shares: { [s.to]: s.amount },
      isSettlement: true,
    };
    setState((prev) => ({ ...prev, expenses: [payment, ...prev.expenses] }));
  };

  const removeExpense = (id: string) => {
    setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
  };

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setState(DEFAULT_STATE);
    setEqualMembers(DEFAULT_STATE.people);
    setPaidBy(DEFAULT_STATE.people[0]);
    setCustomInputs({});
    setFormError('');
  };

  // --- GENERATE PDF WITH UPI QR CODES ---
  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const PAGE_W = 595.28; // A4 width
      const PAGE_H = 841.89; // A4 height
      const MARGIN = 44;

      let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      let y = PAGE_H - MARGIN;

      const ensureSpace = (needed: number) => {
        if (y - needed < MARGIN) {
          page = pdfDoc.addPage([PAGE_W, PAGE_H]);
          y = PAGE_H - MARGIN;
        }
      };

      // Title Header
      page.drawText(safePdfText(state.tripName || 'Bill Summary'), {
        x: MARGIN,
        y,
        size: 20,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.14),
      });
      y -= 20;

      const dateStr = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      page.drawText(
        `Generated on ${dateStr}  |  Total Spent: Rs. ${totalSpent.toFixed(2)}  |  People: ${state.people.length}`,
        {
          x: MARGIN,
          y,
          size: 10,
          font: fontRegular,
          color: rgb(0.35, 0.4, 0.48),
        }
      );
      y -= 16;

      // Divider line
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: PAGE_W - MARGIN, y },
        thickness: 1,
        color: rgb(0.85, 0.87, 0.9),
      });
      y -= 24;

      // Section 1: Settlements & UPI QR Codes
      page.drawText('Settlements & Scan-to-Pay UPI QR Codes', {
        x: MARGIN,
        y,
        size: 13,
        font: fontBold,
        color: rgb(0.04, 0.45, 0.32),
      });
      y -= 18;

      if (settlements.length === 0) {
        page.drawText('All settled up! No pending payments.', {
          x: MARGIN,
          y,
          size: 10,
          font: fontRegular,
          color: rgb(0.4, 0.45, 0.5),
        });
        y -= 24;
      } else {
        for (const s of settlements) {
          const upiId = state.upiIds[s.to]?.trim();
          const cardHeight = upiId ? 105 : 44;
          ensureSpace(cardHeight + 12);

          // Card background
          page.drawRectangle({
            x: MARGIN,
            y: y - cardHeight,
            width: PAGE_W - MARGIN * 2,
            height: cardHeight,
            color: rgb(0.97, 0.98, 0.99),
            borderColor: rgb(0.85, 0.88, 0.91),
            borderWidth: 1,
          });

          page.drawText(
            `${safePdfText(s.from)}  pays  ${safePdfText(s.to)}  -  Rs. ${s.amount.toFixed(2)}`,
            {
              x: MARGIN + 14,
              y: y - 24,
              size: 12,
              font: fontBold,
              color: rgb(0.08, 0.1, 0.15),
            }
          );

          if (upiId) {
            page.drawText(`UPI ID: ${safePdfText(upiId)}`, {
              x: MARGIN + 14,
              y: y - 44,
              size: 10,
              font: fontRegular,
              color: rgb(0.25, 0.3, 0.38),
            });
            page.drawText('Scan QR with GPay / PhonePe / Paytm (amount pre-filled)', {
              x: MARGIN + 14,
              y: y - 62,
              size: 9,
              font: fontRegular,
              color: rgb(0.42, 0.47, 0.54),
            });

            // Generate pre-filled UPI QR PNG
            const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
              s.to
            )}&am=${s.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(state.tripName)}`;
            const qrDataUrl = await QRCode.toDataURL(upiUri, { width: 220, margin: 1 });
            const qrBytes = await fetch(qrDataUrl).then((r) => r.arrayBuffer());
            const qrImg = await pdfDoc.embedPng(qrBytes);

            const qrSize = 84;
            page.drawImage(qrImg, {
              x: PAGE_W - MARGIN - qrSize - 12,
              y: y - cardHeight + (cardHeight - qrSize) / 2,
              width: qrSize,
              height: qrSize,
            });
          } else {
            page.drawText('No UPI ID added for receiver (add UPI ID in People section to embed QR)', {
              x: MARGIN + 14,
              y: y - 38,
              size: 8.5,
              font: fontRegular,
              color: rgb(0.55, 0.58, 0.63),
            });
          }

          y -= cardHeight + 10;
        }
      }

      y -= 10;
      ensureSpace(50);

      // Section 2: Itemized Expenses
      page.drawText('Itemized Expenses', {
        x: MARGIN,
        y,
        size: 13,
        font: fontBold,
        color: rgb(0.06, 0.09, 0.14),
      });
      y -= 18;

      if (state.expenses.length === 0) {
        page.drawText('No expenses recorded.', {
          x: MARGIN,
          y,
          size: 10,
          font: fontRegular,
          color: rgb(0.45, 0.5, 0.55),
        });
      } else {
        for (const exp of state.expenses) {
          ensureSpace(36);
          const splitSummary = exp.isSettlement
            ? 'Settlement recorded'
            : Object.entries(exp.shares)
                .map(([m, amt]) => `${safePdfText(m)}: Rs.${amt.toFixed(0)}`)
                .join(', ');

          page.drawText(
            `${safePdfText(exp.title)}  (Paid by ${safePdfText(exp.paidBy)})`,
            {
              x: MARGIN,
              y,
              size: 10.5,
              font: fontBold,
              color: rgb(0.1, 0.12, 0.18),
            }
          );

          const amtStr = `Rs. ${exp.amount.toFixed(2)}`;
          const amtW = fontBold.widthOfTextAtSize(amtStr, 10.5);
          page.drawText(amtStr, {
            x: PAGE_W - MARGIN - amtW,
            y,
            size: 10.5,
            font: fontBold,
            color: rgb(0.04, 0.45, 0.32),
          });
          y -= 14;

          page.drawText(splitSummary.slice(0, 95), {
            x: MARGIN,
            y,
            size: 8.5,
            font: fontRegular,
            color: rgb(0.45, 0.5, 0.55),
          });
          y -= 18;
        }
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(state.tripName || 'bill').replace(/[^a-z0-9]/gi, '_').toLowerCase()}_bill.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Zero-Database Bill & Trip Splitter</h1>
          <p className="text-sm text-zinc-400">
            Split equally, by exact amounts, percentages, or shares—and export a PDF with UPI QR codes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" />
            {exportingPdf ? 'Building PDF...' : 'Download Bill PDF'}
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            {copied ? 'Link Copied!' : 'Copy Share Link'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Trip Name */}
      <input
        type="text"
        value={state.tripName}
        onChange={(e) => setState((prev) => ({ ...prev, tripName: e.target.value }))}
        placeholder="Trip or Group Name..."
        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white focus:border-emerald-500 focus:outline-none"
      />

      {/* People, Net Balances & UPI IDs */}
      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <Users className="h-4 w-4 text-emerald-400" />
            People & UPI IDs ({state.people.length})
          </div>
          <span className="text-[11px] text-zinc-500">Add UPI ID to embed QR in PDF</span>
        </div>

        <div className="space-y-2">
          {state.people.map((person) => {
            const bal = Math.round((netBalances[person] ?? 0) * 100) / 100;
            return (
              <div
                key={person}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2"
              >
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-zinc-200">{person}</span>
                  {Math.abs(bal) >= 0.01 && (
                    <span
                      className={`text-xs font-semibold ${
                        bal > 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {bal > 0 ? `+₹${bal.toFixed(0)}` : `-₹${Math.abs(bal).toFixed(0)}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={state.upiIds[person] ?? ''}
                    onChange={(e) => updateUpiId(person, e.target.value)}
                    placeholder="UPI ID (e.g. name@okaxis)"
                    className="w-48 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
                  />
                  {state.people.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePerson(person)}
                      className="rounded p-1 text-zinc-500 hover:bg-red-500/20 hover:text-red-400"
                      title="Remove person"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={newPerson}
            onChange={(e) => setNewPerson(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addPerson()}
            placeholder="Add friend's name..."
            className="flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addPerson}
            className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* Add Expense Form */}
      <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <Receipt className="h-4 w-4 text-emerald-400" />
          Add Expense
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Item (e.g., Dinner, Auto)"
            className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Total Amount (₹)"
            className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
          <select
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            {state.people.map((p) => (
              <option key={p} value={p}>
                Paid by {p}
              </option>
            ))}
          </select>
        </div>

        {/* Split Mode Tabs */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['equal', 'Split Equally'],
                ['exact', 'Exact Amounts (₹)'],
                ['percent', 'Percentages (%)'],
                ['shares', 'By Shares (×)'],
              ] as [SplitType, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSwitchSplitType(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  splitType === mode
                    ? 'bg-emerald-600 text-white'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {splitType === 'equal' && (
            <div className="flex flex-wrap gap-2">
              {state.people.map((p) => {
                const active = equalMembers.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleEqualMember(p)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-700 bg-zinc-950 text-zinc-500'
                    }`}
                  >
                    {p}
                    {active && numAmount > 0 && equalMembers.length > 0
                      ? ` (₹${(numAmount / equalMembers.length).toFixed(0)})`
                      : ''}
                  </button>
                );
              })}
            </div>
          )}

          {splitType !== 'equal' && (
            <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {state.people.map((p) => (
                  <div key={p} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-zinc-300">{p}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={customInputs[p] ?? ''}
                        onChange={(e) =>
                          setCustomInputs((prev) => ({ ...prev, [p]: e.target.value }))
                        }
                        placeholder="0"
                        className="w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-right text-sm text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <span className="w-6 text-zinc-500">
                        {splitType === 'exact' ? '₹' : splitType === 'percent' ? '%' : '×'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-zinc-800 pt-2 text-xs text-zinc-400">
                {splitType === 'exact' && (
                  <span>
                    Allocated: <strong className="text-white">₹{enteredSum.toFixed(2)}</strong> / ₹
                    {numAmount.toFixed(2)}{' '}
                    {numAmount > 0 && Math.abs(numAmount - enteredSum) > 0.05 && (
                      <span className="text-amber-400">
                        (Remaining: ₹{(numAmount - enteredSum).toFixed(2)})
                      </span>
                    )}
                  </span>
                )}
                {splitType === 'percent' && (
                  <span>
                    Total: <strong className="text-white">{enteredSum.toFixed(1)}%</strong> / 100%{' '}
                    {Math.abs(100 - enteredSum) > 0.1 && (
                      <span className="text-amber-400">
                        (Remaining: {(100 - enteredSum).toFixed(1)}%)
                      </span>
                    )}
                  </span>
                )}
                {splitType === 'shares' && (
                  <span>
                    Total Shares: <strong className="text-white">{enteredSum}</strong>
                    {enteredSum > 0 && numAmount > 0 && (
                      <span className="ml-2 text-zinc-500">
                        (₹{(numAmount / enteredSum).toFixed(2)} per share)
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {formError && <p className="text-xs text-red-400">{formError}</p>}

        <button
          type="button"
          onClick={addExpense}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      {/* Settlement Summary */}
      <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-zinc-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-emerald-400">Who Owes Whom</h2>
          <div className="flex items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={simplifyDebts}
                onChange={(e) => setSimplifyDebts(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              Simplify debts (min transfers)
            </label>
            <span className="text-xs text-zinc-400">
              Total Spent: <strong className="text-white">₹{totalSpent.toFixed(2)}</strong>
            </span>
          </div>
        </div>

        {settlements.length === 0 ? (
          <p className="text-sm text-zinc-500">All settled up! Add expenses above to calculate splits.</p>
        ) : (
          <ul className="space-y-2">
            {settlements.map((s, idx) => (
              <li
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm"
              >
                <span>
                  <strong className="text-white">{s.from}</strong>{' '}
                  <span className="text-zinc-500">pays</span>{' '}
                  <strong className="text-white">{s.to}</strong>
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-emerald-400">₹{s.amount.toFixed(2)}</span>
                  <button
                    type="button"
                    onClick={() => handleMarkPaid(s)}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Paid
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Expense & Settlement History */}
      {state.expenses.length > 0 && (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Activity ({state.expenses.length})
          </h3>
          {state.expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
            >
              <div>
                <p className={`font-medium ${exp.isSettlement ? 'text-emerald-400' : 'text-white'}`}>
                  {exp.title}
                </p>
                <p className="text-xs text-zinc-400">
                  Paid by {exp.paidBy} ·{' '}
                  {exp.isSettlement
                    ? 'Settlement recorded'
                    : Object.entries(exp.shares)
                        .map(([m, amt]) => `${m}: ₹${amt.toFixed(0)}`)
                        .join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-zinc-200">₹{exp.amount.toFixed(2)}</span>
                <button
                  type="button"
                  onClick={() => removeExpense(exp.id)}
                  className="rounded p-1 text-zinc-500 hover:bg-red-500/20 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}