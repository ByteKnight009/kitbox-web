import { useState, useRef, type ChangeEvent } from 'react';
import { Upload, Download, Sliders } from 'lucide-react';

interface Preset {
  label: string;
  width: number;
  height: number;
  maxKb: number;
}

const PRESETS: Preset[] = [
  { label: 'Exam Photo (200×230, ≤50 KB)', width: 200, height: 230, maxKb: 50 },
  { label: 'Signature (140×60, ≤20 KB)', width: 140, height: 60, maxKb: 20 },
  { label: 'Passport (413×531, ≤100 KB)', width: 413, height: 531, maxKb: 100 },
];

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed'))),
      'image/jpeg',
      quality
    );
  });
}

export default function FormPhotoResizer() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [origMeta, setOrigMeta] = useState<{ w: number; h: number; kb: number } | null>(null);

  const [width, setWidth] = useState(200);
  const [height, setHeight] = useState(230);
  const [maxKb, setMaxKb] = useState(100);

  const [resultUrl, setResultUrl] = useState('');
  const [resultKb, setResultKb] = useState<number | null>(null);
  const [usedQuality, setUsedQuality] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(selected);
    setFile(selected);
    setPreviewUrl(url);
    setResultUrl('');
    setResultKb(null);

    // Auto-fill the image's actual dimensions so it doesn't accidentally shrink to 140x60
    const img = new Image();
    img.onload = () => {
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setOrigMeta({
        w: img.naturalWidth,
        h: img.naturalHeight,
        kb: Number((selected.size / 1024).toFixed(1)),
      });
    };
    img.src = url;
  };

  const applyPreset = (p: Preset) => {
    setWidth(p.width);
    setHeight(p.height);
    setMaxKb(p.maxKb);
  };

  const handleResize = async () => {
    if (!file || !previewUrl) return;
    setProcessing(true);

    try {
      const img = new Image();
      img.src = previewUrl;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const targetBytes = maxKb * 1024;

      // Fast-path: if max quality (0.98) already fits under targetBytes, use it directly
      let bestBlob = await canvasToBlob(canvas, 0.98);
      let bestQ = 0.98;

      if (bestBlob.size > targetBytes) {
        let low = 0.05;
        let high = 0.98;
        bestBlob = await canvasToBlob(canvas, low);
        bestQ = low;

        for (let i = 0; i < 10; i++) {
          const mid = (low + high) / 2;
          const blob = await canvasToBlob(canvas, mid);
          if (blob.size <= targetBytes) {
            bestBlob = blob;
            bestQ = mid;
            low = mid;
          } else {
            high = mid;
          }
        }
      }

      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultUrl(URL.createObjectURL(bestBlob));
      setResultKb(Number((bestBlob.size / 1024).toFixed(2)));
      setUsedQuality(Math.round(bestQ * 100));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Form Photo & Signature Resizer</h1>
        <p className="text-sm text-zinc-400">
          Hit exact pixel dimensions and KB limits for exam & government portals. 100% local in your browser.
        </p>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:border-emerald-500 hover:text-white"
          >
            {p.label}
          </button>
        ))}
        {origMeta && (
          <button
            type="button"
            onClick={() => {
              setWidth(origMeta.w);
              setHeight(origMeta.h);
            }}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20"
          >
            Original ({origMeta.w}×{origMeta.h})
          </button>
        )}
      </div>

      {/* Upload Box */}
      <div
        onClick={() => inputRef.current?.click()}
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/50 p-8 transition hover:border-emerald-500/60"
      >
        <Upload className="mb-2 h-6 w-6 text-emerald-400" />
        <p className="text-sm text-zinc-300">
          {file ? file.name : 'Click to upload photo or signature (JPG, PNG, WebP)'}
        </p>
        {origMeta && (
          <p className="mt-1 text-xs text-zinc-500">
            Original: {origMeta.w} × {origMeta.h} px · {origMeta.kb} KB
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Dimension & KB Controls */}
      <div className="grid grid-cols-3 gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <label className="space-y-1 text-xs text-zinc-400">
          Width (px)
          <input
            type="number"
            min={1}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="space-y-1 text-xs text-zinc-400">
          Height (px)
          <input
            type="number"
            min={1}
            value={height}
            onChange={(e) => setHeight(Number(e.target.value))}
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="space-y-1 text-xs text-zinc-400">
          Max Size (KB)
          <input
            type="number"
            min={1}
            value={maxKb}
            onChange={(e) => setMaxKb(Number(e.target.value))}
            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleResize}
        disabled={!file || processing}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Sliders className="h-4 w-4" />
        {processing ? 'Compressing...' : 'Resize & Compress'}
      </button>

      {/* Output */}
      {resultUrl && (
        <div className="flex flex-col items-start gap-4 rounded-xl border border-emerald-500/30 bg-zinc-900 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <img src={resultUrl} alt="Resized output" className="max-h-24 rounded border border-zinc-700 bg-white" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-emerald-400">Ready to upload</p>
              <p className="text-zinc-400">
                {width} × {height} px · <strong className="text-white">{resultKb} KB</strong>
                {usedQuality !== null && <span className="ml-2 text-xs text-zinc-500">(Quality {usedQuality}%)</span>}
              </p>
            </div>
          </div>
          <a
            href={resultUrl}
            download={`resized_${width}x${height}_${resultKb}kb.jpg`}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            <Download className="h-4 w-4" />
            Download JPG
          </a>
        </div>
      )}
    </div>
  );
}