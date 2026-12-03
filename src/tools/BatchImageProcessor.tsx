import { useState, type ChangeEvent } from 'react';
import { buildZipBlob, type ZipEntry } from '../utils/zipBuilder';

type BatchFormat = 'image/webp' | 'image/jpeg' | 'image/png';
type RatioOpt = 'original' | '1:1' | '4:5' | '16:9';

export default function BatchImageProcessor() {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<BatchFormat>('image/webp');
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState('1600');
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [aspect, setAspect] = useState<RatioOpt>('original');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState('');

  const handleSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (list.length) setFiles((prev) => [...prev, ...list]);
  };

  const processAllToZip = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    const entries: ZipEntry[] = [];
    const ext = format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';
    const maxW = parseInt(maxWidth, 10) || 0;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setProgress(`Processing ${i + 1} / ${files.length}: ${f.name}`);

      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const url = URL.createObjectURL(f);
        const el = new Image();
        el.onload = () => {
          URL.revokeObjectURL(url);
          resolve(el);
        };
        el.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        el.src = url;
      });
      if (!img) continue;

      const swapped = rotation % 180 !== 0;
      const rotW = swapped ? img.naturalHeight : img.naturalWidth;
      const rotH = swapped ? img.naturalWidth : img.naturalHeight;

      const tmp = document.createElement('canvas');
      tmp.width = rotW;
      tmp.height = rotH;
      const tctx = tmp.getContext('2d');
      if (!tctx) continue;
      tctx.translate(rotW / 2, rotH / 2);
      tctx.rotate((rotation * Math.PI) / 180);
      tctx.scale(flipH ? -1 : 1, 1);
      tctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

      let cropW = rotW;
      let cropH = rotH;
      const ratioMap: Record<RatioOpt, number | null> = { original: null, '1:1': 1, '4:5': 4 / 5, '16:9': 16 / 9 };
      const rVal = ratioMap[aspect];
      if (rVal !== null) {
        if (cropW / cropH > rVal) cropW = Math.round(cropH * rVal);
        else cropH = Math.round(cropW / rVal);
      }

      const sx = Math.round((rotW - cropW) / 2);
      const sy = Math.round((rotH - cropH) / 2);
      const scale = maxW > 0 && cropW > maxW ? maxW / cropW : 1;
      const outW = Math.max(1, Math.round(cropW * scale));
      const outH = Math.max(1, Math.round(cropH * scale));

      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const octx = out.getContext('2d');
      if (!octx) continue;
      if (format === 'image/jpeg') {
        octx.fillStyle = '#ffffff';
        octx.fillRect(0, 0, outW, outH);
      }
      octx.drawImage(tmp, sx, sy, cropW, cropH, 0, 0, outW, outH);

      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, format, quality / 100));
      if (!blob) continue;
      const arr = new Uint8Array(await blob.arrayBuffer());
      entries.push({ name: `${f.name.replace(/\.[^.]+$/, '')}.${ext}`, data: arr });
    }

    if (entries.length > 0) {
      const zipBlob = buildZipBlob(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kitbox-batch-${entries.length}-images.zip`;
      a.click();
      URL.revokeObjectURL(url);
    }

    setProcessing(false);
    setProgress(`Done! Exported ${entries.length} processed images to ZIP.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Batch Image Processor (Resize, Convert, Rotate, Crop &rarr; ZIP)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Process dozens of images at once—compress, convert formats, rotate, or aspect-crop and download as a single ZIP.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          + Add Images
          <input type="file" accept="image/*" multiple onChange={handleSelect} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1.5 block text-xs text-zinc-400">Target Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value as BatchFormat)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white">
            <option value="image/webp">WebP (Smallest)</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-zinc-400">Quality ({quality}%)</label>
          <input type="range" min={20} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="mt-2 w-full accent-indigo-500" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-zinc-400">Max Width px (0 = keep)</label>
          <input type="number" min={0} value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-zinc-400">Aspect Crop</label>
          <select value={aspect} onChange={(e) => setAspect(e.target.value as RatioOpt)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white">
            <option value="original">Original Ratio</option>
            <option value="1:1">1:1 Square</option>
            <option value="4:5">4:5 Social</option>
            <option value="16:9">16:9 Widescreen</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-zinc-400">Rotate / Flip</label>
          <div className="flex gap-1.5">
            <select value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs text-white">
              <option value={0}>0°</option>
              <option value={90}>90°</option>
              <option value={180}>180°</option>
              <option value={270}>270°</option>
            </select>
            <button type="button" onClick={() => setFlipH((v) => !v)} className={`rounded-lg px-2.5 text-xs font-medium ${flipH ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
              Flip
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-400">
            Queue: <strong className="text-white">{files.length} images</strong> {progress && `— ${progress}`}
          </p>
          <div className="flex gap-2">
            {files.length > 0 && (
              <button type="button" onClick={() => { setFiles([]); setProgress(''); }} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-400 hover:text-white">
                Clear Queue
              </button>
            )}
            <button
              type="button"
              disabled={files.length === 0 || processing}
              onClick={processAllToZip}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              {processing ? 'Processing...' : `Process & Download ZIP (${files.length})`}
            </button>
          </div>
        </div>

        {files.length > 0 && (
          <div className="max-h-56 divide-y divide-zinc-800/70 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 text-xs">
            {files.map((f, i) => (
              <div key={`${f.name}-${i}`} className="flex items-center justify-between px-3 py-2">
                <span className="truncate text-zinc-200">{f.name}</span>
                <span className="ml-3 shrink-0 font-mono text-zinc-500">{(f.size / 1024).toFixed(1)} KB</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}