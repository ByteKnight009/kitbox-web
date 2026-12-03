import { useState, useRef, useMemo, type ChangeEvent } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Upload, PieChart, FileSpreadsheet } from 'lucide-react';

// Wire up pdf.js worker locally for Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface Transaction {
  date: string;
  description: string;
  debit: number;
  credit: number;
  category: string;
}

const CATEGORY_RULES: { name: string; color: string; regex: RegExp }[] = [
  {
    name: 'Food & Dining',
    color: 'bg-orange-500',
    regex: /zomato|swiggy|blinkit|zepto|instamart|dominos|kfc|mcdonald|cafe|tea|chai|canteen|mess|bakery|restaurant|food|starbucks/i,
  },
  {
    name: 'Travel & Commute',
    color: 'bg-sky-500',
    regex: /uber|ola|rapido|irctc|metro|rail|redbus|indigo|makemytrip|petrol|fuel|auto|cab|toll|fastag/i,
  },
  {
    name: 'Shopping',
    color: 'bg-purple-500',
    regex: /amazon|flipkart|myntra|ajio|nykaa|meesho|decathlon|dmart|mart|store|retail/i,
  },
  {
    name: 'Bills & Recharges',
    color: 'bg-amber-500',
    regex: /jio|airtel|vi\b|bsnl|electricity|broadband|wifi|recharge|billdesk|bbps|gas|rent|hostel/i,
  },
  {
    name: 'Subscriptions & Tech',
    color: 'bg-pink-500',
    regex: /netflix|spotify|youtube|google play|apple|prime|chatgpt|openai|github|vercel|hotstar/i,
  },
  {
    name: 'Transfers & UPI P2P',
    color: 'bg-emerald-500',
    regex: /upi|imps|neft|rtgs|transfer|paytm|phonepe|gpay|paid to|received from/i,
  },
];

const SAMPLE_CSV = `Date,Narration,Withdrawal Amt.,Deposit Amt.
2026-11-01,UPI/ZOMATO/ORDER 8821,245.00,
2026-11-02,UPI/RAPIDO/AUTO RIDE,65.00,
2026-11-03,UPI/HOSTEL CANTEEN/SNACKS,110.00,
2026-11-04,UPI/AMAZON PAY/HEADPHONES,1299.00,
2026-11-05,NEFT/STIPEND CREDIT,,8000.00
2026-11-06,UPI/JIO PREPAID RECHARGE,299.00,
2026-11-08,UPI/SWIGGY INSTAMART,380.00,
2026-11-10,UPI/IRCTC TICKET BOOKING,640.00,
2026-11-12,UPI/SPOTIFY PREMIUM,119.00,
2026-11-14,UPI/RAHUL KUMAR/SPLIT,450.00,`;

function categorize(desc: string): string {
  for (const rule of CATEGORY_RULES) {
    if (rule.regex.test(desc)) return rule.name;
  }
  return 'Other';
}

function parseAmount(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/[₹,\s]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : Math.abs(num);
}

function findColumn(headers: string[], patterns: RegExp[]): string | undefined {
  return headers.find((h) => patterns.some((p) => p.test(h.trim())));
}

// Reconstruct readable lines from pdf.js text items using Y-coordinate grouping
async function extractPdfLines(arrayBuffer: ArrayBuffer): Promise<string[]> {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    const items = (content.items as any[])
      .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
      .map((it) => ({
        str: it.str.trim(),
        x: it.transform[4] as number,
        y: it.transform[5] as number,
      }));

    // Sort top-to-bottom (Y desc), then left-to-right (X asc)
    items.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

    let currentY: number | null = null;
    let currentLine: string[] = [];

    for (const item of items) {
      if (currentY === null || Math.abs(item.y - currentY) <= 4) {
        currentLine.push(item.str);
        if (currentY === null) currentY = item.y;
      } else {
        allLines.push(currentLine.join(' '));
        currentLine = [item.str];
        currentY = item.y;
      }
    }
    if (currentLine.length > 0) allLines.push(currentLine.join(' '));
  }

  return allLines;
}

// Heuristic parser for Indian bank / PhonePe / GPay PDF statement lines
function parsePdfLinesToTransactions(lines: string[]): Transaction[] {
  const txns: Transaction[] = [];
  // Matches formats like 01/11/2026, 01-11-26, 2026-11-01, 01 Nov 2026, Nov 01, 2026
  const dateRegex =
    /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{2,4})\b/i;
  const amountRegex = /(?:₹|Rs\.?\s*)?(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+\.\d{2})/g;

  for (const line of lines) {
    const dateMatch = line.match(dateRegex);
    if (!dateMatch) continue;

    const date = dateMatch[0];
    const rest = line.replace(date, '').trim();

    // Collect numeric amounts (ignore 4-digit years or long ref numbers)
    const matches = Array.from(rest.matchAll(amountRegex))
      .map((m) => ({
        raw: m[0],
        val: parseFloat(m[1].replace(/,/g, '')),
      }))
      .filter((m) => !isNaN(m.val) && m.val > 0 && m.val < 10000000 && !(m.val >= 2000 && m.val <= 2035 && !m.raw.includes('.')));

    if (matches.length === 0) continue;

    // Often the last number is running balance and the one before it is the transaction amount
    const txnAmt = matches.length >= 2 ? matches[matches.length - 2].val : matches[0].val;
    const isCredit = /\b(cr|credit|received|deposit|refund|cashback)\b/i.test(rest) || /\+\s*₹/.test(rest);

    const cleanDesc = rest
      .replace(amountRegex, '')
      .replace(/\b(dr|cr|debit|credit)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    txns.push({
      date,
      description: cleanDesc || 'PDF Transaction',
      debit: isCredit ? 0 : txnAmt,
      credit: isCredit ? txnAmt : 0,
      category: categorize(cleanDesc),
    });
  }

  return txns;
}

export default function UpiCsvAnalyzer() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [fileName, setFileName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const parseCsvText = (text: string, name: string) => {
    setError('');

    // Auto-skip bank metadata rows at the top until we hit the real header row
    const rawLines = text.split(/\r?\n/);
    const headerIdx = rawLines.findIndex((line) =>
      /date/i.test(line) && /(narration|desc|particular|amount|withdrawal|debit|remark)/i.test(line)
    );
    const cleanedCsv = headerIdx > 0 ? rawLines.slice(headerIdx).join('\n') : text;

    const result = Papa.parse<Record<string, string>>(cleanedCsv, {
      header: true,
      skipEmptyLines: true,
    });

    const headers = result.meta.fields ?? [];
    if (headers.length === 0) {
      setError('Could not detect columns. Make sure the file is a valid CSV or Excel statement.');
      return;
    }

    const dateCol = findColumn(headers, [/date/i, /time/i]);
    const descCol = findColumn(headers, [/narration/i, /desc/i, /particular/i, /remark/i, /merchant/i, /detail/i]);
    const debitCol = findColumn(headers, [/withdrawal/i, /debit/i, /dr\b/i, /paid/i, /out/i]);
    const creditCol = findColumn(headers, [/deposit/i, /credit/i, /cr\b/i, /received/i, /in\b/i]);
    const singleAmountCol = !debitCol ? findColumn(headers, [/amount/i, /amt/i]) : undefined;

    if (!descCol && !debitCol && !singleAmountCol) {
      setError(`Could not auto-detect Amount/Description columns. Found headers: ${headers.join(', ')}`);
      return;
    }

    const parsed: Transaction[] = [];
    for (const row of result.data) {
      const desc = descCol ? String(row[descCol] ?? '').trim() : 'Transaction';
      const date = dateCol ? String(row[dateCol] ?? '').trim() : '-';
      let debit = 0;
      let credit = 0;

      if (debitCol || creditCol) {
        debit = debitCol ? parseAmount(row[debitCol]) : 0;
        credit = creditCol ? parseAmount(row[creditCol]) : 0;
      } else if (singleAmountCol) {
        const raw = String(row[singleAmountCol] ?? '').replace(/[₹,\s]/g, '');
        const num = parseFloat(raw);
        if (!isNaN(num)) {
          if (num < 0) debit = Math.abs(num);
          else credit = num;
        }
      }

      if (debit > 0 || credit > 0) {
        parsed.push({
          date,
          description: desc || 'Transaction',
          debit,
          credit,
          category: categorize(desc),
        });
      }
    }

    if (parsed.length === 0) {
      setError('No valid transactions with amounts found in this file.');
      return;
    }

    setTransactions(parsed);
    setFileName(name);
    setSelectedCategory('All');
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setLoading(true);
    setError('');
    const ext = file.name.split('.').pop()?.toLowerCase();

    try {
      if (ext === 'csv') {
        const text = await file.text();
        parseCsvText(text, file.name);
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        const workbook = XLSX.read(buf, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const csvText = XLSX.utils.sheet_to_csv(firstSheet);
        parseCsvText(csvText, file.name);
      } else if (ext === 'pdf') {
        const buf = await file.arrayBuffer();
        const lines = await extractPdfLines(buf);
        if (lines.length === 0) {
          setError('No readable text found in this PDF. Scanned image-only PDFs are not supported yet.');
          return;
        }
        const parsed = parsePdfLinesToTransactions(lines);
        if (parsed.length === 0) {
          setError('Could not detect transaction rows in this PDF layout. Try exporting as CSV/Excel from NetBanking.');
          return;
        }
        setTransactions(parsed);
        setFileName(file.name);
        setSelectedCategory('All');
      } else {
        setError('Unsupported file type. Please upload a .csv, .xlsx, .xls, or .pdf statement.');
      }
    } catch {
      setError('Failed to read this file. If it is a password-protected PDF, unlock it first.');
    } finally {
      setLoading(false);
    }
  };

  const { totalDebit, totalCredit, categoryTotals } = useMemo(() => {
    let deb = 0;
    let cred = 0;
    const map: Record<string, number> = {};

    for (const t of transactions) {
      deb += t.debit;
      cred += t.credit;
      if (t.debit > 0) {
        map[t.category] = (map[t.category] ?? 0) + t.debit;
      }
    }

    const sorted = Object.entries(map)
      .map(([name, amount]) => ({
        name,
        amount,
        color: CATEGORY_RULES.find((r) => r.name === name)?.color ?? 'bg-zinc-500',
        pct: deb > 0 ? (amount / deb) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { totalDebit: deb, totalCredit: cred, categoryTotals: sorted };
  }, [transactions]);

  const filteredTxns = useMemo(() => {
    if (selectedCategory === 'All') return transactions;
    return transactions.filter((t) => t.category === selectedCategory);
  }, [transactions, selectedCategory]);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">UPI & Bank Statement Analyzer</h1>
          <p className="text-sm text-zinc-400">
            Supports CSV, Excel (.xlsx/.xls), and text-based PDFs. 100% local in your browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => parseCsvText(SAMPLE_CSV, 'sample_upi_statement.csv')}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500 hover:text-white"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
          Load Sample CSV
        </button>
      </div>

      {/* Upload Box */}
      <div
        onClick={() => inputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/50 p-8 transition hover:border-emerald-500/60"
      >
        <Upload className="mb-2 h-6 w-6 text-emerald-400" />
        <p className="text-sm text-zinc-300">
          {loading
            ? 'Parsing statement locally...'
            : fileName
            ? `Loaded: ${fileName} (${transactions.length} transactions)`
            : 'Click to upload bank or UPI statement (.csv, .xlsx, .xls, .pdf)'}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,.pdf,application/pdf,text/csv"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {transactions.length > 0 && (
        <>
          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xs text-zinc-400">Total Spent (Debit)</p>
              <p className="mt-1 text-2xl font-bold text-red-400">₹{totalDebit.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xs text-zinc-400">Total Received (Credit)</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400">₹{totalCredit.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xs text-zinc-400">Net Cashflow</p>
              <p className="mt-1 text-2xl font-bold text-white">
                {totalCredit - totalDebit >= 0 ? '+' : '-'}₹
                {Math.abs(totalCredit - totalDebit).toFixed(2)}
              </p>
            </div>
          </div>

          {/* Category Breakdown Chart */}
          <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <PieChart className="h-4 w-4 text-emerald-400" />
              Spending by Category
            </div>
            <div className="space-y-3">
              {categoryTotals.map((cat) => (
                <div
                  key={cat.name}
                  onClick={() =>
                    setSelectedCategory(selectedCategory === cat.name ? 'All' : cat.name)
                  }
                  className="cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-200">{cat.name}</span>
                    <span className="text-zinc-400">
                      <strong className="text-white">₹{cat.amount.toFixed(2)}</strong> (
                      {cat.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full ${cat.color}`}
                      style={{ width: `${Math.max(cat.pct, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Transactions Table */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Transactions ({filteredTxns.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...categoryTotals.map((c) => c.name)].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      selectedCategory === cat
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-950 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Description</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredTxns.map((t, idx) => (
                    <tr key={idx} className="hover:bg-zinc-950/60">
                      <td className="whitespace-nowrap py-2.5 pr-4 text-zinc-400">{t.date}</td>
                      <td className="py-2.5 pr-4 text-zinc-200">{t.description}</td>
                      <td className="whitespace-nowrap py-2.5 pr-4">
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                          {t.category}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap py-2.5 text-right font-semibold ${
                          t.debit > 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {t.debit > 0 ? `-₹${t.debit.toFixed(2)}` : `+₹${t.credit.toFixed(2)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}