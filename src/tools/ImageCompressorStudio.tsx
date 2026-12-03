import { useState, useRef, useEffect, type ChangeEvent } from 'react';

type OutMime = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/avif';

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ImageCompressorStudio() {
  const [origFile, setOrigFile] = useState<File | null>(null);
  const [natDims, setNatDims] = useState({ w: 0, h: 0 });
  const [targetW, setTargetW] = useState(0);
  const [targetH, setTargetH] = useState(0);
  const [lockAspect, setLockAspect] = useState(true);
  const [format, setFormat] = useState<OutMime>('image/webp');
  const [quality, setQuality] = useState(82);

  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOrigFile(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setNatDims({ w: img.naturalWidth, h: img.naturalHeight });
      setTargetW(img.naturalWidth);
      setTargetH(img.naturalHeight);
    };
    img.src = url;
  };

  useEffect(() => {
    const img = imgRef.current;
    if (!img || targetW <= 0 || targetH <= 0) return;
    let active = true;

    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    c.toBlob(
      (blob) => {
        if (!active || !blob) return;
        setOutBlob(blob);
        setOutUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      },
      format,
      quality / 100
    );

    return () => {
      active = false;
    };
  }, [origFile, targetW, targetH, format, quality]);

  const setWidth = (w: number) => {
    const clean = Math.max(1, w || 1);
    setTargetW(clean);
    if (lockAspect && natDims.w > 0) {
      setTargetH(Math.max(1, Math.round((clean / natDims.w) * natDims.h)));
    }
  };

  const setHeight = (h: number) => {
    const clean = Math.max(1, h || 1);
    setTargetH(clean);
    if (lockAspect && natDims.h > 0) {
      setTargetW(Math.max(1, Math.round((clean / natDims.h) * natDims.w)));
    }
  };

  const applyScalePct = (pct: number) => {
    if (natDims.w === 0) return;
    setTargetW(Math.max(1, Math.round((natDims.w * pct) / 100)));
    setTargetH(Math.max(1, Math.round((natDims.h * pct) / 100)));
  };

  const downloadOut = () => {
    if (!outBlob || !origFile) return;
    const ext = format.split('/')[1].replace('jpeg', 'jpg');
    const url = URL.createObjectURL(outBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${origFile.name.replace(/\.[^.]+$/, '')}-opt.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const savingsPct = origFile && outBlob ? ((1 - outBlob.size / origFile.size) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Live Image Compressor, Resizer &amp; WebP Optimizer</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Compress with live file-size preview, resize by pixels or percentage with aspect lock, and convert to WebP, AVIF, JPEG, or PNG.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Select Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!origFile ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Upload an image to compress, resize, or optimize for the web with live quality preview.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[11px] text-zinc-400">Original Size</p>
                <p className="mt-1 font-mono text-sm font-bold text-white">{fmtBytes(origFile.size)}</p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[11px] text-zinc-400">Compressed Size</p>
                <p className={`mt-1 font-mono text-sm font-bold ${savingsPct >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {outBlob ? `${fmtBytes(outBlob.size)} (${savingsPct >= 0 ? '-' : '+'}${Math.abs(savingsPct).toFixed(0)}%)` : '...'}
                </p>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs text-zinc-400">Output Format</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['image/webp', 'WebP'],
                    ['image/jpeg', 'JPEG'],
                    ['image/png', 'PNG'],
                    ['image/avif', 'AVIF'],
                  ] as const
                ).map(([m, label]) => (
                  <button key={m} type="button" onClick={() => setFormat(m)} className={`rounded-lg py-2 text-xs font-semibold ${format === m ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {format !== 'image/png' && (
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-400">
                  <span>Quality</span>
                  <span className="font-mono text-white">{quality}%</span>
                </div>
                <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-indigo-500" />
              </div>
            )}

            <div className="space-y-2 border-t border-zinc-800 pt-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Resize Dimensions (px)</span>
                <label className="flex cursor-pointer items-center gap-1.5 text-zinc-300">
                  <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
                  Lock Aspect
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} value={targetW} onChange={(e) => setWidth(Number(e.target.value))} aria-label="Width" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-white" />
                <input type="number" min={1} value={targetH} onChange={(e) => setHeight(Number(e.target.value))} aria-label="Height" className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-white" />
              </div>
              <div className="flex gap-1.5">
                {[25, 50, 75, 100].map((pct) => (
                  <button key={pct} type="button" onClick={() => applyScalePct(pct)} className="flex-1 rounded-lg bg-zinc-800 py-1 text-xs text-zinc-300 hover:bg-zinc-700">
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <button type="button" onClick={downloadOut} className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500">
              Download Optimized Image
            </button>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-7">
            {outUrl && <img src={outUrl} alt="Optimized preview" className="max-h-[28rem] max-w-full rounded-lg object-contain" />}
          </div>
        </div>
      )}
    </div>
  );
}