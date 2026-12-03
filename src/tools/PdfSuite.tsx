import { useState, useRef, type ChangeEvent } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Download, ArrowUp, ArrowDown, Trash2, Layers, Scissors } from 'lucide-react';

type Mode = 'merge' | 'split';

function parsePageRanges(input: string, maxPages: number): number[] {
  const indices = new Set<number>();
  const parts = input.split(',').map((s) => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr, 10));
      const end = Math.min(maxPages, parseInt(endStr, 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) indices.add(p - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= maxPages) indices.add(p - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export default function PdfSuite() {
  const [mode, setMode] = useState<Mode>('merge');

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const mergeInputRef = useRef<HTMLInputElement>(null);

  // Split state
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageRange, setPageRange] = useState<string>('1');
  const splitInputRef = useRef<HTMLInputElement>(null);

  // Shared output state
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [resultName, setResultName] = useState('');
  const [resultKb, setResultKb] = useState<number | null>(null);

  const resetOutput = () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl('');
    setResultKb(null);
    setError('');
  };

  // --- MERGE HANDLERS ---
  const handleAddMergeFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;
    setMergeFiles((prev) => [...prev, ...selected]);
    resetOutput();
    e.target.value = '';
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= mergeFiles.length) return;
    const copy = [...mergeFiles];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setMergeFiles(copy);
    resetOutput();
  };

  const removeFile = (index: number) => {
    setMergeFiles((prev) => prev.filter((_, i) => i !== index));
    resetOutput();
  };

  const handleMerge = async () => {
    if (mergeFiles.length < 2) {
      setError('Upload at least 2 PDF files to merge.');
      return;
    }
    setProcessing(true);
    resetOutput();

    try {
      const mergedPdf = await PDFDocument.create();
      for (const file of mergeFiles) {
        const bytes = await file.arrayBuffer();
        const pdf = await PDFDocument.load(bytes);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      const outBytes = await mergedPdf.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      setResultUrl(URL.createObjectURL(blob));
      setResultName('merged_document.pdf');
      setResultKb(Number((blob.size / 1024).toFixed(1)));
    } catch {
      setError('Failed to merge PDFs. Make sure none of the files are password-protected.');
    } finally {
      setProcessing(false);
    }
  };

  // --- SPLIT HANDLERS ---
  const handleSelectSplitFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    resetOutput();
    try {
      const bytes = await file.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);
      const count = pdf.getPageCount();
      setSplitFile(file);
      setTotalPages(count);
      setPageRange(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setError('Could not read this PDF. It may be corrupted or encrypted.');
    }
  };

  const handleSplit = async () => {
    if (!splitFile) return;
    const indices = parsePageRanges(pageRange, totalPages);
    if (indices.length === 0) {
      setError(`Enter valid page numbers between 1 and ${totalPages} (e.g., 1-3, 5).`);
      return;
    }

    setProcessing(true);
    resetOutput();

    try {
      const bytes = await splitFile.arrayBuffer();
      const srcPdf = await PDFDocument.load(bytes);
      const newPdf = await PDFDocument.create();
      const copied = await newPdf.copyPages(srcPdf, indices);
      copied.forEach((p) => newPdf.addPage(p));

      const outBytes = await newPdf.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      setResultUrl(URL.createObjectURL(blob));
      setResultName(`extracted_${splitFile.name}`);
      setResultKb(Number((blob.size / 1024).toFixed(1)));
    } catch {
      setError('Failed to extract pages from this PDF.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">PDF Merger & Page Extractor</h1>
        <p className="text-sm text-zinc-400">
          Combine multiple PDFs or extract specific pages. Your files never leave your browser.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('merge');
            resetOutput();
          }}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-medium transition ${
            mode === 'merge' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Merge PDFs
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('split');
            resetOutput();
          }}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-medium transition ${
            mode === 'split' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Scissors className="h-3.5 w-3.5" />
          Extract / Split Pages
        </button>
      </div>

      {/* MERGE UI */}
      {mode === 'merge' && (
        <div className="space-y-4">
          <div
            onClick={() => mergeInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/50 p-8 transition hover:border-emerald-500/60"
          >
            <Upload className="mb-2 h-6 w-6 text-emerald-400" />
            <p className="text-sm text-zinc-300">Click to add PDF files (select multiple)</p>
            <input
              ref={mergeInputRef}
              type="file"
              accept="application/pdf"
              multiple
              onChange={handleAddMergeFiles}
              className="hidden"
            />
          </div>

          {mergeFiles.length > 0 && (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              {mergeFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                >
                  <span className="truncate text-zinc-200">
                    <span className="mr-2 text-xs text-zinc-500">{idx + 1}.</span>
                    {file.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveFile(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFile(idx, 1)}
                      disabled={idx === mergeFiles.length - 1}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="rounded p-1 text-zinc-400 hover:bg-red-500/20 hover:text-red-400"
                      title="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleMerge}
            disabled={mergeFiles.length < 2 || processing}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Layers className="h-4 w-4" />
            {processing ? 'Merging...' : `Merge ${mergeFiles.length} PDFs`}
          </button>
        </div>
      )}

      {/* SPLIT UI */}
      {mode === 'split' && (
        <div className="space-y-4">
          <div
            onClick={() => splitInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/50 p-8 transition hover:border-emerald-500/60"
          >
            <Upload className="mb-2 h-6 w-6 text-emerald-400" />
            <p className="text-sm text-zinc-300">
              {splitFile ? `${splitFile.name} (${totalPages} pages)` : 'Click to upload a PDF to split'}
            </p>
            <input
              ref={splitInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleSelectSplitFile}
              className="hidden"
            />
          </div>

          {splitFile && (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <label className="block text-xs text-zinc-400">
                Pages to extract (1 to {totalPages}) — e.g. <code className="text-emerald-400">1-3, 5</code>
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleSplit}
            disabled={!splitFile || processing}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Scissors className="h-4 w-4" />
            {processing ? 'Extracting...' : 'Extract Selected Pages'}
          </button>
        </div>
      )}

      {/* Error */}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {/* Output */}
      {resultUrl && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-zinc-900 p-5">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-emerald-400">PDF Ready</p>
            <p className="text-zinc-400">
              {resultName} · <strong className="text-white">{resultKb} KB</strong>
            </p>
          </div>
          <a
            href={resultUrl}
            download={resultName}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </a>
        </div>
      )}
    </div>
  );
}