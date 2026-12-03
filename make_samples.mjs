import fs from 'fs';
import * as XLSX from 'xlsx';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const rows = [
  ['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.'],
  ['2026-11-01', 'UPI/ZOMATO/ORDER 8821', '245.00', ''],
  ['2026-11-02', 'UPI/RAPIDO/AUTO RIDE', '65.00', ''],
  ['2026-11-03', 'UPI/HOSTEL CANTEEN/SNACKS', '110.00', ''],
  ['2026-11-04', 'UPI/AMAZON PAY/HEADPHONES', '1299.00', ''],
  ['2026-11-05', 'NEFT/STIPEND CREDIT', '', '8000.00'],
  ['2026-11-06', 'UPI/JIO PREPAID RECHARGE', '299.00', ''],
  ['2026-11-08', 'UPI/SWIGGY INSTAMART', '380.00', ''],
  ['2026-11-10', 'UPI/IRCTC TICKET BOOKING', '640.00', ''],
  ['2026-11-12', 'UPI/SPOTIFY PREMIUM', '119.00', ''],
  ['2026-11-14', 'UPI/RAHUL KUMAR/SPLIT', '450.00', ''],
];

// 1. Generate CSV
const csvContent = rows.map((r) => r.join(',')).join('\n');
fs.writeFileSync('sample_statement.csv', csvContent, 'utf8');

// 2. Generate Excel (.xlsx) with 2 bank-style metadata rows at the top
const xlsxRows = [
  ['HDFC Bank Account Statement', 'Account: XXXX1234', '', ''],
  ['Period: Nov 2026', '', '', ''],
  ...rows,
];
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.aoa_to_sheet(xlsxRows);
XLSX.utils.book_append_sheet(wb, ws, 'Statement');
XLSX.writeFile(wb, 'sample_statement.xlsx');

// 3. Generate text-based Bank/UPI PDF
const pdfDoc = await PDFDocument.create();
const page = pdfDoc.addPage([595, 842]);
const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

let y = 790;
page.drawText('Sample Bank & UPI Statement - Nov 2026', { x: 40, y, size: 14, font });
y -= 28;

let balance = 10000;
for (const [date, desc, debit, credit] of rows.slice(1)) {
  const isCredit = Boolean(credit);
  const amt = parseFloat(isCredit ? credit : debit);
  balance = isCredit ? balance + amt : balance - amt;
  const line = `${date}   ${desc}   ${isCredit ? 'CR' : 'DR'}   ${amt.toFixed(2)}   ${balance.toFixed(2)}`;
  page.drawText(line, { x: 40, y, size: 10, font });
  y -= 20;
}

fs.writeFileSync('sample_statement.pdf', await pdfDoc.save());
console.log('Created: sample_statement.csv, sample_statement.xlsx, sample_statement.pdf');
