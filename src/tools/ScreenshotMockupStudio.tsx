import { useState, useRef, useEffect, type ChangeEvent } from 'react';

type FrameType = 'none' | 'macos' | 'windows' | 'browser' | 'phone' | 'laptop' | 'circle';

const BG_PRESETS = [
  { id: 'indigo', label: 'Indigo Glow', colors: ['#4F46E5', '#06B6D4'] },
  { id: 'sunset', label: 'Sunset', colors: ['#F43F5E', '#F59E0B'] },
  { id: 'emerald', label: 'Emerald', colors: ['#10B981', '#0F766E'] },
  { id: 'midnight', label: 'Midnight', colors: ['#18181B', '#3F3F46'] },
  { id: 'light', label: 'Clean Light', colors: ['#F4F4F5', '#E4E4E7'] },
  { id: 'transparent', label: 'Transparent', colors: [] as string[] },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export default function ScreenshotMockupStudio() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState('mockup');
  const [frame, setFrame] = useState<FrameType>('macos');
  const [bgId, setBgId] = useState('indigo');
  const [padding, setPadding] = useState(56);
  const [radius, setRadius] = useState(14);
  const [shadow, setShadow] = useState(32);
  const [barText, setBarText] = useState('kitbox.workers.dev');
  const [caption, setCaption] = useState('');
  const [captionPos, setCaptionPos] = useState<'bottom' | 'top'>('bottom');
  const [overlayText, setOverlayText] = useState('');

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
      setImgSrc(url);
    };
    img.src = url;
  };

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !imgSrc) return;

    const maxBase = 1400;
    const scale = Math.min(1, maxBase / Math.max(img.naturalWidth, img.naturalHeight));
    const iw = Math.round(img.naturalWidth * scale);
    const ih = Math.round(img.naturalHeight * scale);

    if (frame === 'circle') {
      const side = Math.min(iw, ih);
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, side, side);
      ctx.save();
      ctx.beginPath();
      ctx.arc(side / 2, side / 2, side / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const sx = (img.naturalWidth - Math.min(img.naturalWidth, img.naturalHeight)) / 2;
      const sy = (img.naturalHeight - Math.min(img.naturalWidth, img.naturalHeight)) / 2;
      const sSize = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, side, side);
      ctx.restore();
      return;
    }

    const headerH = frame === 'macos' || frame === 'windows' ? 38 : frame === 'browser' ? 46 : 0;
    const bezel = frame === 'phone' ? 18 : frame === 'laptop' ? 16 : 0;
    const laptopBaseH = frame === 'laptop' ? 28 : 0;
    const captionH = caption.trim() ? 52 : 0;

    const cardW = iw + bezel * 2;
    const cardH = ih + headerH + bezel * 2;
    const outW = cardW + padding * 2 + (frame === 'laptop' ? 80 : 0);
    const outH = cardH + padding * 2 + laptopBaseH + captionH;

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, outW, outH);

    // Background
    const bgPreset = BG_PRESETS.find((b) => b.id === bgId) || BG_PRESETS[0];
    if (bgPreset.colors.length === 2) {
      const grad = ctx.createLinearGradient(0, 0, outW, outH);
      grad.addColorStop(0, bgPreset.colors[0]);
      grad.addColorStop(1, bgPreset.colors[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    }

    // Caption bar
    if (captionH > 0) {
      const cy = captionPos === 'top' ? 0 : outH - captionH;
      ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
      ctx.fillRect(0, cy, outW, captionH);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption.trim(), outW / 2, cy + captionH / 2);
    }

    const cardX = Math.round((outW - cardW) / 2);
    const cardY = padding + (captionH > 0 && captionPos === 'top' ? captionH : 0);
    const effectiveRadius = frame === 'phone' ? 36 : radius;

    // Drop shadow container
    ctx.save();
    if (shadow > 0) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = shadow * 1.4;
      ctx.shadowOffsetY = Math.round(shadow * 0.45);
    }
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, effectiveRadius);
    ctx.fillStyle = frame === 'phone' || frame === 'laptop' ? '#18181b' : '#27272a';
    ctx.fill();
    ctx.restore();

    // Clip card body
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, effectiveRadius);
    ctx.clip();

    // Window / Browser Header
    if (headerH > 0) {
      ctx.fillStyle = '#1f1f23';
      ctx.fillRect(cardX, cardY, cardW, headerH);

      if (frame === 'macos' || frame === 'browser') {
        const dots = ['#ef4444', '#f59e0b', '#10b981'];
        dots.forEach((col, i) => {
          ctx.beginPath();
          ctx.arc(cardX + 20 + i * 18, cardY + headerH / 2, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
        });
      }

      if (frame === 'windows') {
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(barText || 'Application', cardX + 16, cardY + headerH / 2);
        ctx.textAlign = 'right';
        ctx.fillText('—   □   ✕', cardX + cardW - 16, cardY + headerH / 2);
      } else if (frame === 'browser') {
        const pillW = Math.min(360, cardW - 140);
        const pillX = cardX + (cardW - pillW) / 2;
        drawRoundedRect(ctx, pillX, cardY + 9, pillW, 28, 8);
        ctx.fillStyle = '#27272a';
        ctx.fill();
        ctx.fillStyle = '#d4d4d8';
        ctx.font = '500 13px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(barText || 'https://example.com', cardX + cardW / 2, cardY + 23);
      } else if (frame === 'macos' && barText.trim()) {
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '500 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(barText, cardX + cardW / 2, cardY + headerH / 2);
      }
    }

    // Draw Image
    const imgX = cardX + bezel;
    const imgY = cardY + headerH + bezel;
    if (frame === 'phone') {
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, iw, ih, 22);
      ctx.clip();
      ctx.drawImage(img, imgX, imgY, iw, ih);
      ctx.restore();
      // Dynamic notch
      drawRoundedRect(ctx, cardX + cardW / 2 - 44, cardY + bezel + 10, 88, 22, 11);
      ctx.fillStyle = '#09090b';
      ctx.fill();
    } else {
      ctx.drawImage(img, imgX, imgY, iw, ih);
    }

    // Optional text overlay on photo
    if (overlayText.trim()) {
      const fSize = Math.max(22, Math.round(iw * 0.045));
      ctx.font = `800 ${fSize}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(4, Math.round(fSize * 0.14));
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.fillStyle = '#ffffff';
      ctx.strokeText(overlayText.trim(), imgX + iw / 2, imgY + ih - 24);
      ctx.fillText(overlayText.trim(), imgX + iw / 2, imgY + ih - 24);
    }

    ctx.restore();

    // Laptop metallic base
    if (frame === 'laptop') {
      const baseW = cardW + 72;
      const baseX = Math.round((outW - baseW) / 2);
      const baseY = cardY + cardH - 2;
      drawRoundedRect(ctx, baseX, baseY, baseW, 18, 6);
      ctx.fillStyle = '#52525b';
      ctx.fill();
      drawRoundedRect(ctx, baseX + baseW / 2 - 45, baseY, 90, 6, 3);
      ctx.fillStyle = '#27272a';
      ctx.fill();
    }
  }, [imgSrc, frame, bgId, padding, radius, shadow, barText, caption, captionPos, overlayText]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}-${frame}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Screenshot Studio, Mockups &amp; Frames</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Wrap screenshots in macOS, Windows, Browser, Phone, or Laptop mockups, round corners, circle-crop avatars, or add captions.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Upload Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!imgSrc ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Upload a screenshot or photo above to frame and style it locally.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 lg:col-span-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">Frame / Mockup Style</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['macos', 'macOS Window'],
                    ['windows', 'Windows Frame'],
                    ['browser', 'Browser Mockup'],
                    ['phone', 'Phone Mockup'],
                    ['laptop', 'Laptop Mockup'],
                    ['none', 'Border & Rounded'],
                    ['circle', 'Circle Avatar'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFrame(id)}
                    className={`rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                      frame === id ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {frame !== 'circle' && (
              <>
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-400">Backdrop</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BG_PRESETS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBgId(b.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs ${
                          bgId === b.id ? 'border-indigo-500 bg-indigo-600/20 text-white' : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Padding ({padding})</label>
                    <input type="range" min={0} max={140} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full accent-indigo-500" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Radius ({radius})</label>
                    <input type="range" min={0} max={48} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-indigo-500" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Shadow ({shadow})</label>
                    <input type="range" min={0} max={60} value={shadow} onChange={(e) => setShadow(Number(e.target.value))} className="w-full accent-indigo-500" />
                  </div>
                </div>

                {(frame === 'macos' || frame === 'windows' || frame === 'browser') && (
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Window Title / URL Bar</label>
                    <input type="text" value={barText} onChange={(e) => setBarText(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Caption Bar (optional)</label>
                  <div className="flex gap-2">
                    <input type="text" placeholder="Caption above or below..." value={caption} onChange={(e) => setCaption(e.target.value)} className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
                    <select value={captionPos} onChange={(e) => setCaptionPos(e.target.value as 'top' | 'bottom')} className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-xs text-white">
                      <option value="bottom">Bottom</option>
                      <option value="top">Top</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Outlined Text Overlay (optional)</label>
                  <input type="text" placeholder="Stamp bold text on image..." value={overlayText} onChange={(e) => setOverlayText(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
                </div>
              </>
            )}

            <button
              type="button"
              onClick={downloadPng}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Download PNG
            </button>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:16px_16px] bg-zinc-950 p-4 lg:col-span-8">
            <canvas ref={canvasRef} className="max-h-[30rem] max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}