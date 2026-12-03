import type { ComponentType } from 'react';
import FormPhotoResizer from '../tools/FormPhotoResizer';
import PdfSuite from '../tools/PdfSuite';
import ImageConverterPdf from '../tools/ImageConverterPdf';
import BillSplitter from '../tools/BillSplitter';
import UpiCsvAnalyzer from '../tools/UpiCsvAnalyzer';
import UrlCleanerQr from '../tools/UrlCleanerQr';
import AttendanceCalculator from '../tools/AttendanceCalculator';
import CgpaCalculator from '../tools/CgpaCalculator';
import TextDiffCounter from '../tools/TextDiffCounter';
import JsonFormatterCsv from '../tools/JsonFormatterCsv';

export interface ToolMeta {
  id: string;
  name: string;
  description: string;
  path: string;
  category: 'Files & Images' | 'Links & Sharing' | 'Student & Study' | 'AI & Text';
  mode: 'Local (Private)' | 'Cloud Assisted';
  keywords: string[];
  component: ComponentType;
}

export const TOOLS: ToolMeta[] = [
  {
    id: 'form-photo-resizer',
    name: 'Form Photo & Signature Resizer',
    description: 'Resize photos and signatures to exact pixel dimensions and target KB limits locally.',
    path: '/tools/form-resizer',
    category: 'Files & Images',
    mode: 'Local (Private)',
    keywords: ['photo', 'signature', 'resize', 'kb', 'exam', 'portal', 'compress'],
    component: FormPhotoResizer,
  },
  {
    id: 'pdf-suite',
    name: 'PDF Merger & Page Extractor',
    description: 'Merge multiple PDFs, reorder files, or extract specific page ranges locally in your browser.',
    path: '/tools/pdf-suite',
    category: 'Files & Images',
    mode: 'Local (Private)',
    keywords: ['pdf', 'merge', 'split', 'extract', 'combine', 'pages'],
    component: PdfSuite,
  },
  {
    id: 'image-converter-pdf',
    name: 'Image-to-PDF & Bulk Converter',
    description: 'Combine multiple images into a PDF or bulk-convert between JPG, PNG, and WebP with ZIP download.',
    path: '/tools/image-converter',
    category: 'Files & Images',
    mode: 'Local (Private)',
    keywords: ['image', 'pdf', 'webp', 'png', 'jpg', 'convert', 'zip', 'bulk'],
    component: ImageConverterPdf,
  },
  {
    id: 'bill-splitter',
    name: 'Zero-Database Bill & Trip Splitter',
    description: 'Split group expenses and share the entire bill via a compressed URL link with zero signups.',
    path: '/tools/bill-splitter',
    category: 'Links & Sharing',
    mode: 'Local (Private)',
    keywords: ['bill', 'split', 'trip', 'expense', 'money', 'friends', 'upi'],
    component: BillSplitter,
  },
  {
    id: 'upi-csv-analyzer',
    name: 'UPI & Bank CSV Statement Analyzer',
    description: 'Drop any bank or UPI CSV statement to auto-categorize spending and view charts locally.',
    path: '/tools/upi-analyzer',
    category: 'Student & Study',
    mode: 'Local (Private)',
    keywords: ['upi', 'bank', 'csv', 'expense', 'spending', 'finance', 'statement'],
    component: UpiCsvAnalyzer,
  },
  {
    id: 'url-cleaner-qr',
    name: 'Clean URL Stripper & High-Res QR',
    description: 'Strip tracking parameters from links and generate crisp PNG or vector SVG QR codes locally.',
    path: '/tools/url-qr',
    category: 'Links & Sharing',
    mode: 'Local (Private)',
    keywords: ['url', 'link', 'clean', 'utm', 'qr', 'qrcode', 'svg', 'png'],
    component: UrlCleanerQr,
  },
  {
    id: 'attendance-calculator',
    name: 'Attendance & Bunk Calculator',
    description: 'Track subject-wise attendance, safe bunks, and recovery classes locally in your browser.',
    path: '/tools/attendance',
    category: 'Student & Study',
    mode: 'Local (Private)',
    keywords: ['attendance', 'bunk', 'college', 'classes', '75%', 'percentage', 'tracker', 'student'],
    component: AttendanceCalculator,
  },
  {
    id: 'cgpa-calculator',
    name: 'SGPA / CGPA & Target SPI Calculator',
    description: 'Compute credit-weighted SGPA, export CSV backups, and plan the SPI needed for your target CGPA.',
    path: '/tools/cgpa-calculator',
    category: 'Student & Study',
    mode: 'Local (Private)',
    keywords: ['sgpa', 'cgpa', 'cpi', 'spi', 'gpa', 'grades', 'credits', 'college', 'target'],
    component: CgpaCalculator,
  },
  {
    id: 'text-diff-counter',
    name: 'Text Diff Checker & LLM Token Counter',
    description: 'Compare text or code line-by-line and check live word, character, and estimated LLM token counts.',
    path: '/tools/text-diff',
    category: 'AI & Text',
    mode: 'Local (Private)',
    keywords: ['diff', 'compare', 'text', 'code', 'tokens', 'llm', 'word', 'counter', 'patch'],
    component: TextDiffCounter,
  },
  {
    id: 'json-formatter-csv',
    name: 'JSON Formatter & JSON-to-CSV Converter',
    description: 'Validate, pretty-print, minify, sort keys, and convert JSON arrays into downloadable CSV tables.',
    path: '/tools/json-tools',
    category: 'AI & Text',
    mode: 'Local (Private)',
    keywords: ['json', 'format', 'pretty', 'minify', 'validate', 'csv', 'convert', 'table'],
    component: JsonFormatterCsv,
  },
];