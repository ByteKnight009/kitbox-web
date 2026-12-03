import { useState, useEffect, type ChangeEvent, type WheelEvent } from 'react';

interface ViewerImg {
  name: string;
  url: string;
}

export default function ImageViewerLightbox() {
  const [images, setImages] = useState<ViewerImg[]>([]);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const items = files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
    setImages(items);
    setIndex(0);
    setZoom(1);
    setRotation(0);
    setFlipH(false);
  };

  useEffect(() => {
    if (images.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % images.length);
      else if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + images.length) % images.length);
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(5, +(z + 0.25).toFixed(2)));
      else if (e.key === '-') setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)));
      else if (e.key === '0') { setZoom(1); setRotation(0); setFlipH(false); }
      else if (e.key.toLowerCase() === 'r') setRotation((r) => (r + 90) % 360);
      else if (e.key.toLowerCase() === 'f') setFlipH((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [images.length]);

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoom((z) => Math.min(5, Math.max(0.25, +(z + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2))));
  };

  const current = images[index];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Keyboard Image Viewer &amp; Lightbox</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Shortcuts: <code className="text-zinc-300">&larr;/&rarr;</code> navigate, <code className="text-zinc-300">+/-</code> or scroll to zoom, <code className="text-zinc-300">R</code> rotate, <code className="text-zinc-300">F</code> flip, <code className="text-zinc-300">0</code> reset.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Open Images
          <input type="file" accept="image/*" multiple onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!current ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Select one or multiple images to inspect with zoom, rotate, flip, and keyboard navigation.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-xs">
            <span className="truncate font-medium text-zinc-200">
              {index + 1} / {images.length} — {current.name}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)} className="rounded bg-zinc-800 px-2.5 py-1 text-white hover:bg-zinc-700">&larr; Prev</button>
              <button type="button" onClick={() => setIndex((i) => (i + 1) % images.length)} className="rounded bg-zinc-800 px-2.5 py-1 text-white hover:bg-zinc-700">Next &rarr;</button>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} className="rounded bg-zinc-800 px-2.5 py-1 text-white">-</button>
              <span className="px-2 py-1 font-mono text-zinc-300">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(5, +(z + 0.25).toFixed(2)))} className="rounded bg-zinc-800 px-2.5 py-1 text-white">+</button>
              <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className="rounded bg-zinc-800 px-2.5 py-1 text-white">Rotate</button>
              <button type="button" onClick={() => setFlipH((v) => !v)} className="rounded bg-zinc-800 px-2.5 py-1 text-white">Flip</button>
              <button type="button" onClick={() => { setZoom(1); setRotation(0); setFlipH(false); }} className="rounded bg-zinc-800 px-2.5 py-1 text-zinc-400 hover:text-white">Reset</button>
            </div>
          </div>

          <div onWheel={onWheel} className="flex h-[30rem] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <img
              src={current.url}
              alt={current.name}
              className="max-h-full max-w-full select-none object-contain transition-transform duration-150"
              style={{ transform: `scale(${zoom}) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1})` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}