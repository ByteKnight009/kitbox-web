import { useState, useRef, useEffect, type ChangeEvent } from 'react';

interface LoadedImg {
  id: string;
  name: string;
  el: HTMLImageElement;
}

export default function ImageStitchSplit() {
  const [tab, setTab] = useState<'stitch' | 'split'>('stitch');

  // Stitch & Contact Sheet state
  const [items, setItems] = useState<LoadedImg[]>([]);
  const [layout, setLayout] = useState<'vertical' | 'horizontal' | 'grid'>('vertical');
  const [cols, setCols] = useState(3);
  const [gap, setGap] = useState(12);
  const [bgColor, setBgColor] = useState('#09090b');
  const [showCaptions, setShowCaptions] = useState(false);
  const stitchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Grid Splitter state
  const [splitImg, setSplitImg] = useState<HTMLImageElement | null>(null);
  const [splitName, setSplitName] = useState('image');
  const [rows, setRows] = useState(2);
  const [splitCols, setSplitCols] = useState(2);
  const splitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleMultiUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded = await Promise.all(
      files.map(
        (file) =>
          new Promise<LoadedImg>((resolve) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => resolve({ id: crypto.randomUUID(), name: file.name, el: img });
            img.src = url;
          })
      )
    );
    setItems((prev) => [...prev, ...loaded]);
  };

  useEffect(() => {
    const canvas = stitchCanvasRef.current;
    if (!canvas || items.length === 0) return;

    const capH = showCaptions ? 28 : 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (layout === 'vertical') {
      const targetW = Math.min(1400, Math.max(...items.map((i) => i.el.naturalWidth)));
      const heights = items.map((i) => Math.round((i.el.naturalHeight / i.el.naturalWidth) * targetW));
      const totalH = heights.reduce((a, b) => a + b + capH, 0) + gap * (items.length + 1);
      canvas.width = targetW + gap * 2;
      canvas.height = totalH;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let y = gap;
      items.forEach((item, idx) => {
        ctx.drawImage(item.el, gap, y, targetW, heights[idx]);
        if (showCaptions) {
          ctx.fillStyle = '#d4d4d8';
          ctx.font = '500 14px system-ui, sans-serif';
          ctx.fillText(item.name, gap + 6, y + heights[idx] + 19);
        }
        y += heights[idx] + capH + gap;
      });
    } else if (layout === 'horizontal') {
      const targetH = Math.min(900, Math.max(...items.map((i) => i.el.naturalHeight)));
      const widths = items.map((i) => Math.round((i.el.naturalWidth / i.el.naturalHeight) * targetH));
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * (items.length + 1);
      canvas.width = totalW;
      canvas.height = targetH + capH + gap * 2;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let x = gap;
      items.forEach((item, idx) => {
        ctx.drawImage(item.el, x, gap, widths[idx], targetH);
        if (showCaptions) {
          ctx.fillStyle = '#d4d4d8';
          ctx.font = '500 13px system-ui, sans-serif';
          ctx.fillText(item.name.slice(0, 28), x + 4, gap + targetH + 19);
        }
        x += widths[idx] + gap;
      });
    } else {
      const cellW = 360;
      const cellH = 260;
      const gridRows = Math.ceil(items.length / cols);
      canvas.width = cols * cellW + (cols + 1) * gap;
      canvas.height = gridRows * (cellH + capH) + (gridRows + 1) * gap;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      items.forEach((item, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = gap + c * (cellW + gap);
        const y = gap + r * (cellH + capH + gap);

        const ratio = Math.min(cellW / item.el.naturalWidth, cellH / item.el.naturalHeight);
        const dw = item.el.naturalWidth * ratio;
        const dh = item.el.naturalHeight * ratio;
        ctx.drawImage(item.el, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);

        if (showCaptions) {
          ctx.fillStyle = '#d4d4d8';
          ctx.font = '500 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.name.slice(0, 32), x + cellW / 2, y + cellH + 18);
          ctx.textAlign = 'left';
        }
      });
    }
  }, [items, layout, cols, gap, bgColor, showCaptions]);

  const handleSplitUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSplitName(file.name.replace(/\.[^.]+$/, ''));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setSplitImg(img);
    img.src = url;
  };

  useEffect(() => {
    const canvas = splitCanvasRef.current;
    if (!canvas || !splitImg) return;
    const scale = Math.min(1, 900 / Math.max(splitImg.naturalWidth, splitImg.naturalHeight));
    const w = Math.round(splitImg.naturalWidth * scale);
    const h = Math.round(splitImg.naturalHeight * scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(splitImg, 0, 0, w, h);
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2;
    for (let r = 1; r < rows; r++) {
      const y = (h / rows) * r;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let c = 1; c < splitCols; c++) {
      const x = (w / splitCols) * c;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }, [splitImg, rows, splitCols]);

  const downloadTile = (r: number, c: number) => {
    if (!splitImg) return;
    const tw = Math.floor(splitImg.naturalWidth / splitCols);
    const th = Math.floor(splitImg.naturalHeight / rows);
    const off = document.createElement('canvas');
    off.width = tw;
    off.height = th;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(splitImg, c * tw, r * th, tw, th, 0, 0, tw, th);
    off.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${splitName}_r${r + 1}_c${c + 1}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">Image Stitcher, Contact Sheet &amp; Grid Splitter</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Stitch screenshots vertically or side-by-side, build captioned contact sheets, or slice one image into grid tiles.
        </p>
      </div>

      <div className="flex w-fit gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
        <button type="button" onClick={() => setTab('stitch')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'stitch' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
          Stitch &amp; Contact Sheet
        </button>
        <button type="button" onClick={() => setTab('split')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'split' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
          Image Grid Splitter
        </button>
      </div>

      {tab === 'stitch' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                + Add Images
                <input type="file" accept="image/*" multiple onChange={handleMultiUpload} className="hidden" />
              </label>
              {(['vertical', 'horizontal', 'grid'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setLayout(m)} className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${layout === m ? 'bg-zinc-700 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                  {m === 'grid' ? 'Contact Sheet' : `${m} Stitch`}
                </button>
              ))}
              {layout === 'grid' && (
                <label className="text-xs text-zinc-400">
                  Cols:
                  <input type="number" min={1} max={8} value={cols} onChange={(e) => setCols(Math.max(1, Number(e.target.value) || 2))} className="ml-1 w-12 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-center text-white" />
                </label>
              )}
              <label className="text-xs text-zinc-400">
                Gap:
                <input type="number" min={0} max={60} value={gap} onChange={(e) => setGap(Math.max(0, Number(e.target.value) || 0))} className="ml-1 w-14 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-center text-white" />
              </label>
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} aria-label="Background color" className="h-8 w-8 rounded border border-zinc-700 bg-zinc-950" />
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
                <input type="checkbox" checked={showCaptions} onChange={(e) => setShowCaptions(e.target.checked)} />
                Captions
              </label>
            </div>

            {items.length > 0 && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setItems([])} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:text-white">
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stitchCanvasRef.current?.toBlob((blob) => {
                      if (!blob) return;
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `kitbox-${layout}.png`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }, 'image/png');
                  }}
                  className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Download Combined PNG
                </button>
              </div>
            )}
          </div>

          {items.length > 0 ? (
            <div className="flex justify-center overflow-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <canvas ref={stitchCanvasRef} className="max-h-[34rem] max-w-full object-contain" />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
              Select 2 or more images to stitch them together or create a contact sheet.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <label className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
              Upload Image to Split
              <input type="file" accept="image/*" onChange={handleSplitUpload} className="hidden" />
            </label>
            <label className="text-xs text-zinc-400">
              Rows:
              <input type="number" min={1} max={6} value={rows} onChange={(e) => setRows(Math.min(6, Math.max(1, Number(e.target.value) || 2)))} className="ml-1.5 w-14 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-white" />
            </label>
            <label className="text-xs text-zinc-400">
              Columns:
              <input type="number" min={1} max={6} value={splitCols} onChange={(e) => setSplitCols(Math.min(6, Math.max(1, Number(e.target.value) || 2)))} className="ml-1.5 w-14 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-white" />
            </label>
          </div>

          {splitImg && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="flex justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-7">
                <canvas ref={splitCanvasRef} className="max-h-[28rem] max-w-full object-contain" />
              </div>
              <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 lg:col-span-5">
                <p className="text-xs font-semibold text-zinc-300">Click any tile to download ({rows * splitCols} tiles)</p>
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${splitCols}, minmax(0, 1fr))` }}>
                  {Array.from({ length: rows }).map((_, r) =>
                    Array.from({ length: splitCols }).map((__, c) => (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => downloadTile(r, c)}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 font-mono text-xs text-emerald-300 hover:border-indigo-500 hover:bg-zinc-800"
                      >
                        R{r + 1}C{c + 1}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}