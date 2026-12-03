import { useState, type ChangeEvent } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { buildZipBlob, type ZipEntry } from '../utils/zipBuilder';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface RenderedPage {
  pageNum: number;
  url: string;
  bytes: Uint8Array;
  w: number;
  h: number;
}

export default function PdfToImagesTool() {
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [baseName, setBaseName] = useState('document');
  const [scale, setScale] = useState(2);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setPages([]);
    setBaseName(file.name.replace(/\.pdf$/i, ''));
    setStatus('Loading PDF...');

    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data }).promise;
      const total = Math.min(pdf.numPages, 40);
      const rendered: RenderedPage[] = [];

      for (let p = 1; p <= total; p++) {
        setStatus(`Rendering page ${p} / ${total}...`);
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        if (format === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        await page.render({ canvasContext: ctx, viewport, canvas } as unknown as Parameters<typeof page.render>[0]).promise;

        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, format, 0.92));
        if (!blob) continue;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        rendered.push({
          pageNum: p,
          url: URL.createObjectURL(blob),
          bytes,
          w: canvas.width,
          h: canvas.height,
        });
      }

      setPages(rendered);
      setStatus(`Rendered ${rendered.length} page(s) at ${Math.round(scale * 72)} DPI.`);
    } catch {
      setStatus('Failed to render PDF. Ensure the file is a valid, unlocked PDF.');
    } finally {
      setBusy(false);
    }
  };

  const downloadZip = () => {
    if (pages.length === 0) return;
    const ext = format === 'image/png' ? 'png' : 'jpg';
    const entries: ZipEntry[] = pages.map((p) => ({
      name: `${baseName}-page-${String(p.pageNum).padStart(2, '0')}.${ext}`,
      data: p.bytes,
    }));
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}-pages.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ext = format === 'image/png' ? 'png' : 'jpg';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">PDF to High-DPI Images</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Render PDF pages to PNG or JPEG at selectable DPI completely in your browser and download individually or as a ZIP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={scale} onChange={(e) => setScale(Number(e.target.value))} aria-label="DPI scale" className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-white">
            <option value={1}>72 DPI (1x)</option>
            <option value={1.5}>108 DPI (1.5x)</option>
            <option value={2}>144 DPI (2x Crisp)</option>
            <option value={3}>216 DPI (3x Print)</option>
          </select>
          <select value={format} onChange={(e) => setFormat(e.target.value as 'image/png' | 'image/jpeg')} aria-label="Image format" className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-white">
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
          </select>
          <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
            {busy ? 'Rendering...' : 'Select PDF'}
            <input type="file" accept="application/pdf" onChange={handleUpload} disabled={busy} className="hidden" />
          </label>
          {pages.length > 0 && (
            <button type="button" onClick={downloadZip} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500">
              Download ZIP ({pages.length})
            </button>
          )}
        </div>
      </div>

      {status && <p className="text-xs text-zinc-400">{status}</p>}

      {pages.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map((p) => (
            <div key={p.pageNum} className="space-y-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3">
              <img src={p.url} alt={`Page ${p.pageNum}`} className="max-h-72 w-full rounded-lg bg-zinc-950 object-contain" />
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-zinc-400">Page {p.pageNum} ({p.w} &times; {p.h})</span>
                <a href={p.url} download={`${baseName}-page-${p.pageNum}.${ext}`} className="font-semibold text-indigo-400 hover:underline">
                  Download .{ext}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}