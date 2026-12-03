import { useState, useRef, useEffect, type ChangeEvent } from 'react';

type AspectKey = 'free' | '1:1' | '16:9' | '4:3' | '4:5' | 'passport';

const ASPECTS: Record<AspectKey, { label: string; ratio: number | null }> = {
  free: { label: 'Original / Full', ratio: null },
  '1:1': { label: '1:1 Square', ratio: 1 },
  '16:9': { label: '16:9 Widescreen', ratio: 16 / 9 },
  '4:3': { label: '4:3 Standard', ratio: 4 / 3 },
  '4:5': { label: '4:5 Portrait', ratio: 4 / 5 },
  passport: { label: '3.5 : 4.5 Passport', ratio: 3.5 / 4.5 },
};

export default function ImageCropperRotator() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState('edited-image');
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspect, setAspect] = useState<AspectKey>('free');
  const [zoomPct, setZoomPct] = useState(100);
  const [watermark, setWatermark] = useState('');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      imgRef.current = image;
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setZoomPct(100);
      setImgSrc(url);
    };
    image.src = url;
  };

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !imgSrc) return;

    const rad = (rotation * Math.PI) / 180;
    const swapped = rotation % 180 !== 0;
    const rotW = swapped ? img.naturalHeight : img.naturalWidth;
    const rotH = swapped ? img.naturalWidth : img.naturalHeight;

    const temp = document.createElement('canvas');
    temp.width = rotW;
    temp.height = rotH;
    const tctx = temp.getContext('2d');
    if (!tctx) return;

    tctx.translate(rotW / 2, rotH / 2);
    tctx.rotate(rad);
    tctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    tctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    const scaleFactor = 100 / Math.max(100, zoomPct);
    let cropW = rotW * scaleFactor;
    let cropH = rotH * scaleFactor;

    const targetRatio = ASPECTS[aspect].ratio;
    if (targetRatio !== null) {
      if (cropW / cropH > targetRatio) cropW = cropH * targetRatio;
      else cropH = cropW / targetRatio;
    }

    const outW = Math.max(1, Math.round(cropW));
    const outH = Math.max(1, Math.round(cropH));
    const sx = Math.round((rotW - outW) / 2);
    const sy = Math.round((rotH - outH) / 2);

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(temp, sx, sy, outW, outH, 0, 0, outW, outH);

    if (watermark.trim()) {
      const fontSize = Math.max(16, Math.round(outW * 0.032));
      ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.1));
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      const pad = Math.round(fontSize * 0.8);
      ctx.strokeText(watermark.trim(), outW - pad, outH - pad);
      ctx.fillText(watermark.trim(), outW - pad, outH - pad);
    }

    setDimensions({ w: outW, h: outH });
  }, [imgSrc, rotation, flipH, flipV, aspect, zoomPct, watermark, format]);

  const exportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName}-edited.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      format,
      0.92
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Image Cropper, Rotator, Flipper &amp; Watermark</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Rotate, mirror horizontally or vertically, crop to standard aspect ratios, and stamp text watermarks offline.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Select Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!imgSrc ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Upload a JPG, PNG, or WebP image above to crop, rotate, flip, or watermark.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 lg:col-span-4">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRotation((r) => (r + 270) % 360)} className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-700">
                Rotate -90°
              </button>
              <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-700">
                Rotate +90°
              </button>
              <button type="button" onClick={() => setFlipH((f) => !f)} className={`rounded-lg border px-3 py-2 text-xs font-medium ${flipH ? 'border-indigo-500 bg-indigo-600/20 text-indigo-300' : 'border-zinc-700 bg-zinc-800 text-white'}`}>
                Flip Horizontal
              </button>
              <button type="button" onClick={() => setFlipV((f) => !f)} className={`rounded-lg border px-3 py-2 text-xs font-medium ${flipV ? 'border-indigo-500 bg-indigo-600/20 text-indigo-300' : 'border-zinc-700 bg-zinc-800 text-white'}`}>
                Flip Vertical
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Crop Aspect Ratio</label>
              <select value={aspect} onChange={(e) => setAspect(e.target.value as AspectKey)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
                {Object.entries(ASPECTS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-zinc-400">
                <span>Crop Zoom</span>
                <span className="text-white">{zoomPct}%</span>
              </div>
              <input type="range" min={100} max={250} value={zoomPct} onChange={(e) => setZoomPct(Number(e.target.value))} className="w-full accent-indigo-500" />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Corner Watermark (optional)</label>
              <input type="text" placeholder="e.g., © KitBox" value={watermark} onChange={(e) => setWatermark(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white" />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">Output Format</label>
              <select value={format} onChange={(e) => setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
                <option value="image/png">PNG (Lossless)</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/webp">WebP</option>
              </select>
            </div>

            <button type="button" onClick={exportImage} className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500">
              Download ({dimensions.w} &times; {dimensions.h}px)
            </button>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-8">
            <canvas ref={canvasRef} className="max-h-[28rem] max-w-full rounded-lg border border-zinc-800 object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}