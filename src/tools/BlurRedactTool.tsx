import { useState, useRef, useEffect, type ChangeEvent, type MouseEvent } from 'react';

type RedactMode = 'blur' | 'pixelate' | 'blackout';

interface RedactBox {
  id: string;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  mode: RedactMode;
  strength: number;
}

function drawRedactions(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  boxes: RedactBox[]
) {
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  for (const box of boxes) {
    const rx = Math.round(box.x * w);
    const ry = Math.round(box.y * h);
    const rw = Math.max(1, Math.round(box.w * w));
    const rh = Math.max(1, Math.round(box.h * h));

    if (box.mode === 'blackout') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(rx, ry, rw, rh);
    } else if (box.mode === 'blur') {
      const tmp = document.createElement('canvas');
      tmp.width = rw;
      tmp.height = rh;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.filter = `blur(${Math.max(4, Math.round(box.strength * 0.35))}px)`;
        tctx.drawImage(img, box.x * img.naturalWidth, box.y * img.naturalHeight, box.w * img.naturalWidth, box.h * img.naturalHeight, 0, 0, rw, rh);
        ctx.drawImage(tmp, rx, ry, rw, rh);
      }
    } else {
      const block = Math.max(6, Math.round(box.strength * 0.4));
      const sw = Math.max(1, Math.floor(rw / block));
      const sh = Math.max(1, Math.floor(rh / block));
      const tmp = document.createElement('canvas');
      tmp.width = sw;
      tmp.height = sh;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(img, box.x * img.naturalWidth, box.y * img.naturalHeight, box.w * img.naturalWidth, box.h * img.naturalHeight, 0, 0, sw, sh);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, 0, 0, sw, sh, rx, ry, rw, rh);
        ctx.imageSmoothingEnabled = true;
      }
    }
  }
}

export default function BlurRedactTool() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState('redacted');
  const [mode, setMode] = useState<RedactMode>('pixelate');
  const [strength, setStrength] = useState(35);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragNow, setDragNow] = useState<{ x: number; y: number } | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setBoxes([]);
      setImgSrc(url);
    };
    img.src = url;
  };

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !imgSrc) return;

    const maxDim = 1100;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawRedactions(ctx, img, w, h, boxes);

    if (dragStart && dragNow) {
      const x = Math.min(dragStart.x, dragNow.x) * w;
      const y = Math.min(dragStart.y, dragNow.y) * h;
      const rw = Math.abs(dragNow.x - dragStart.x) * w;
      const rh = Math.abs(dragNow.y - dragStart.y) * h;
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x, y, rw, rh);
      ctx.setLineDash([]);
    }
  }, [imgSrc, boxes, dragStart, dragNow]);

  const getNormCoords = (e: MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
    const pt = getNormCoords(e);
    setDragStart(pt);
    setDragNow(pt);
  };

  const onMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!dragStart) return;
    setDragNow(getNormCoords(e));
  };

  const onMouseUp = () => {
    if (dragStart && dragNow) {
      const w = Math.abs(dragNow.x - dragStart.x);
      const h = Math.abs(dragNow.y - dragStart.y);
      if (w > 0.008 && h > 0.008) {
        setBoxes((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            x: Math.min(dragStart.x, dragNow.x),
            y: Math.min(dragStart.y, dragNow.y),
            w,
            h,
            mode,
            strength,
          },
        ]);
      }
    }
    setDragStart(null);
    setDragNow(null);
  };

  const exportFullRes = () => {
    const img = imgRef.current;
    if (!img) return;
    const off = document.createElement('canvas');
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    drawRedactions(ctx, img, off.width, off.height, boxes);
    off.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}-redacted.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Blur, Pixelate &amp; Redact Studio</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Click and drag over faces, phone numbers, or sensitive screenshots to censor them permanently offline.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Upload Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!imgSrc ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Upload an image, then click and drag rectangles over sensitive areas to blur, pixelate, or black out.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['pixelate', 'blur', 'blackout'] as RedactMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                    mode === m ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {m}
                </button>
              ))}
              {mode !== 'blackout' && (
                <div className="ml-2 flex items-center gap-2 text-xs text-zinc-400">
                  <span>Strength</span>
                  <input type="range" min={10} max={80} value={strength} onChange={(e) => setStrength(Number(e.target.value))} className="w-28 accent-indigo-500" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={boxes.length === 0}
                onClick={() => setBoxes((b) => b.slice(0, -1))}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40"
              >
                Undo ({boxes.length})
              </button>
              <button
                type="button"
                disabled={boxes.length === 0}
                onClick={() => setBoxes([])}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white disabled:opacity-40"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={exportFullRes}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Export Flattened PNG
              </button>
            </div>
          </div>

          <div className="flex justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <canvas
              ref={canvasRef}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseUp}
              className="max-h-[32rem] max-w-full cursor-crosshair rounded-lg border border-zinc-800"
            />
          </div>
        </>
      )}
    </div>
  );
}