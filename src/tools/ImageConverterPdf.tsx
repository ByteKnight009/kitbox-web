import { useState, useRef, type ChangeEvent } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { Upload, Download, ArrowUp, ArrowDown, Trash2, FileImage, FileText } from 'lucide-react';

type Mode = 'to-pdf' | 'bulk-convert';
type TargetFormat = 'image/jpeg' | 'image/png' | 'image/webp';

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

async function renderToBlob(
  file: File,
  mime: TargetFormat,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;

  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Conversion failed'))),
      mime,
      mime === 'image/png' ? undefined : quality
    );
  });

  return { blob, width: canvas.width, height: canvas.height };
}

export default function ImageConverterPdf() {
  const [mode, setMode] = useState<Mode>('to-pdf');
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<TargetFormat>('image/webp');
  const [quality, setQuality] = useState<number>(85);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [resultName, setResultName] = useState('');
  const [resultKb, setResultKb] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetOutput = () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl('');
    setResultKb(null);
    setError('');
  };

  const handleAddFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;
    setFiles((prev) => [...prev, ...selected]);
    resetOutput();
    e.target.value = '';
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFiles(copy);
    resetOutput();
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    resetOutput();
  };

  const handleImagesToPdf = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    resetOutput();

    try {
      const pdfDoc = await PDFDocument.create();

      for (const file of files) {
        // Normalize any image (including WebP) to JPEG bytes for universal pdf-lib embedding
        const { blob, width, height } = await renderToBlob(file, 'image/jpeg', 0.92);
        const bytes = await blob.arrayBuffer();
        const embeddedImg = await pdfDoc.embedJpg(bytes);

        const page = pdfDoc.addPage([width, height]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
      }

      const outBytes = await pdfDoc.save();
      const outBlob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      setResultUrl(URL.createObjectURL(outBlob));
      setResultName('images_combined.pdf');
      setResultKb(Number((outBlob.size / 1024).toFixed(1)));
    } catch {
      setError('Failed to build PDF. Make sure all selected files are valid images.');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkConvert = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    resetOutput();

    const extMap: Record<TargetFormat, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const ext = extMap[format];

    try {
      if (files.length === 1) {
        const { blob } = await renderToBlob(files[0], format, quality / 100);
        const baseName = files[0].name.replace(/\.[^/.]+$/, '');
        setResultUrl(URL.createObjectURL(blob));
        setResultName(`${baseName}.${ext}`);
        setResultKb(Number((blob.size / 1024).toFixed(1)));
      } else {
        const zip = new JSZip();
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const { blob } = await renderToBlob(file, format, quality / 100);
          const baseName = file.name.replace(/\.[^/.]+$/, '');
          zip.file(`${baseName}_${i + 1}.${ext}`, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        setResultUrl(URL.createObjectURL(zipBlob));
        setResultName(`converted_${ext}_images.zip`);
        setResultKb(Number((zipBlob.size / 1024).toFixed(1)));
      }
    } catch {
      setError('Failed to convert one or more images.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Image-to-PDF & Bulk Format Converter</h1>
        <p className="text-sm text-zinc-400">
          Combine images into a PDF or batch-convert between JPG, PNG, and WebP locally.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('to-pdf');
            resetOutput();
          }}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-medium transition ${
            mode === 'to-pdf' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Images → PDF
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('bulk-convert');
            resetOutput();
          }}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-medium transition ${
            mode === 'bulk-convert' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <FileImage className="h-3.5 w-3.5" />
          Bulk Format Converter
        </button>
      </div>

      {/* Upload Box */}
      <div
        onClick={() => inputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/50 p-8 transition hover:border-emerald-500/60"
      >
        <Upload className="mb-2 h-6 w-6 text-emerald-400" />
        <p className="text-sm text-zinc-300">Click to add images (JPG, PNG, WebP — select multiple)</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleAddFiles}
          className="hidden"
        />
      </div>

      {/* Format Controls (Only in Bulk Convert mode) */}
      {mode === 'bulk-convert' && (
        <div className="grid grid-cols-2 gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <label className="space-y-1 text-xs text-zinc-400">
            Target Format
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as TargetFormat);
                resetOutput();
              }}
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
            >
              <option value="image/webp">WebP (Smallest)</option>
              <option value="image/jpeg">JPG (Universal)</option>
              <option value="image/png">PNG (Lossless)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-zinc-400">
            Quality ({quality}%)
            <input
              type="range"
              min={20}
              max={100}
              value={quality}
              disabled={format === 'image/png'}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500 disabled:opacity-40"
            />
          </label>
        </div>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
            >
              <span className="truncate text-zinc-200">
                <span className="mr-2 text-xs text-zinc-500">{idx + 1}.</span>
                {file.name}
              </span>
              <div className="flex items-center gap-1">
                {mode === 'to-pdf' && (
                  <>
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
                      disabled={idx === files.length - 1}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </>
                )}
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
        onClick={mode === 'to-pdf' ? handleImagesToPdf : handleBulkConvert}
        disabled={files.length === 0 || processing}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {mode === 'to-pdf' ? <FileText className="h-4 w-4" /> : <FileImage className="h-4 w-4" />}
        {processing
          ? 'Processing...'
          : mode === 'to-pdf'
          ? `Create PDF (${files.length} ${files.length === 1 ? 'image' : 'images'})`
          : `Convert ${files.length} ${files.length === 1 ? 'Image' : 'Images'}`}
      </button>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {resultUrl && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-zinc-900 p-5">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-emerald-400">Ready to download</p>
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
            Download
          </a>
        </div>
      )}
    </div>
  );
}