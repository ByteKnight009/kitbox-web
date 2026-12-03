import { useState, useRef, useEffect, useMemo, type ChangeEvent } from 'react';

interface SpriteItem {
  name: string;
  el: HTMLImageElement;
}

export default function SpriteSheetGenerator() {
  const [sprites, setSprites] = useState<SpriteItem[]>([]);
  const [cols, setCols] = useState(4);
  const [padding, setPadding] = useState(4);
  const [copied, setCopied] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded = await Promise.all(
      files.map(
        (f) =>
          new Promise<SpriteItem>((resolve) => {
            const img = new Image();
            img.onload = () =>
              resolve({
                name: f.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-'),
                el: img,
              });
            img.src = URL.createObjectURL(f);
          })
      )
    );
    setSprites((prev) => [...prev, ...loaded]);
  };

  const atlas = useMemo(() => {
    if (sprites.length === 0) return { w: 0, h: 0, frames: [] as { name: string; x: number; y: number; w: number; h: number }[] };
    const cellW = Math.max(...sprites.map((s) => s.el.naturalWidth));
    const cellH = Math.max(...sprites.map((s) => s.el.naturalHeight));
    const usedCols = Math.min(cols, sprites.length);
    const rows = Math.ceil(sprites.length / usedCols);
    const w = usedCols * cellW + (usedCols + 1) * padding;
    const h = rows * cellH + (rows + 1) * padding;

    const frames = sprites.map((s, idx) => {
      const r = Math.floor(idx / usedCols);
      const c = idx % usedCols;
      return {
        name: s.name,
        x: padding + c * (cellW + padding),
        y: padding + r * (cellH + padding),
        w: s.el.naturalWidth,
        h: s.el.naturalHeight,
      };
    });
    return { w, h, frames };
  }, [sprites, cols, padding]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || atlas.frames.length === 0) return;
    c.width = atlas.w;
    c.height = atlas.h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, atlas.w, atlas.h);
    atlas.frames.forEach((f, idx) => {
      ctx.drawImage(sprites[idx].el, f.x, f.y, f.w, f.h);
    });
  }, [atlas, sprites]);

  const cssCode = useMemo(() => {
    if (atlas.frames.length === 0) return '';
    const base = `.sprite { background-image: url('spritesheet.png'); background-repeat: no-repeat; display: inline-block; }\n`;
    const items = atlas.frames
      .map((f) => `.sprite-${f.name} { width: ${f.w}px; height: ${f.h}px; background-position: -${f.x}px -${f.y}px; }`)
      .join('\n');
    return base + items;
  }, [atlas.frames]);

  const jsonCode = useMemo(() => {
    if (atlas.frames.length === 0) return '';
    const map: Record<string, { x: number; y: number; w: number; h: number }> = {};
    atlas.frames.forEach((f) => {
      map[f.name] = { x: f.x, y: f.y, w: f.w, h: f.h };
    });
    return JSON.stringify({ meta: { size: { w: atlas.w, h: atlas.h } }, frames: map }, null, 2);
  }, [atlas]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Sprite Sheet Generator (PNG + CSS + JSON)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pack multiple icons or game animation frames into a single PNG atlas with ready-to-use CSS and JSON metadata.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          + Upload Sprites
          <input type="file" accept="image/*" multiple onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {sprites.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
              <label>
                Columns:
                <input type="number" min={1} max={16} value={cols} onChange={(e) => setCols(Math.max(1, Number(e.target.value) || 4))} className="ml-1.5 w-14 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-white" />
              </label>
              <label>
                Padding (px):
                <input type="number" min={0} max={32} value={padding} onChange={(e) => setPadding(Math.max(0, Number(e.target.value) || 0))} className="ml-1.5 w-14 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-white" />
              </label>
              <span>Atlas: <strong className="text-white">{atlas.w} &times; {atlas.h}px</strong></span>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => setSprites([])} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:text-white">
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  canvasRef.current?.toBlob((blob) => {
                    if (!blob) return;
                    const u = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = u;
                    a.download = 'spritesheet.png';
                    a.click();
                    URL.revokeObjectURL(u);
                  }, 'image/png');
                }}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Download PNG
              </button>
            </div>
          </div>

          <div className="flex justify-center overflow-auto rounded-2xl border border-zinc-800 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:16px_16px] bg-zinc-950 p-4">
            <canvas ref={canvasRef} className="max-h-72 max-w-full object-contain" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-zinc-400">CSS Coordinates</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(cssCode);
                    setCopied('css');
                    setTimeout(() => setCopied(null), 1500);
                  }}
                  className="text-xs text-indigo-400 hover:underline"
                >
                  {copied === 'css' ? 'Copied!' : 'Copy CSS'}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl bg-zinc-950 p-3 font-mono text-xs text-emerald-300">{cssCode}</pre>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-zinc-400">JSON Atlas</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(jsonCode);
                    setCopied('json');
                    setTimeout(() => setCopied(null), 1500);
                  }}
                  className="text-xs text-indigo-400 hover:underline"
                >
                  {copied === 'json' ? 'Copied!' : 'Copy JSON'}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl bg-zinc-950 p-3 font-mono text-xs text-indigo-300">{jsonCode}</pre>
            </div>
          </div>
        </>
      )}
    </div>
  );
}