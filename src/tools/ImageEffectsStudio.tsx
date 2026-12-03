import { useState, useRef, useEffect, type ChangeEvent } from 'react';

type EffectId =
  | 'none' | 'grayscale' | 'sepia' | 'invert' | 'noir' | 'warm' | 'matte'
  | 'duotone' | 'posterize' | 'threshold' | 'emboss' | 'sobel' | 'sketch'
  | 'halftone' | 'pixelate' | 'colorize' | 'vignette' | 'grain' | 'blur'
  | 'sharpen' | 'gamma' | 'hueshift' | 'solarize'
  | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

const EFFECTS: { id: EffectId; label: string; group: string }[] = [
  { id: 'none', label: 'Original', group: 'Basic' },
  { id: 'noir', label: 'Film Noir', group: 'Film' },
  { id: 'warm', label: 'Warm Film', group: 'Film' },
  { id: 'matte', label: 'Matte Fade', group: 'Film' },
  { id: 'grayscale', label: 'Grayscale', group: 'Tone' },
  { id: 'sepia', label: 'Sepia', group: 'Tone' },
  { id: 'invert', label: 'Invert', group: 'Tone' },
  { id: 'duotone', label: 'Duotone', group: 'Artistic' },
  { id: 'posterize', label: 'Posterize', group: 'Artistic' },
  { id: 'threshold', label: 'B&W Threshold', group: 'Artistic' },
  { id: 'emboss', label: 'Emboss', group: 'Kernel' },
  { id: 'sobel', label: 'Sobel Edges', group: 'Kernel' },
  { id: 'sketch', label: 'Pencil Sketch', group: 'Kernel' },
  { id: 'halftone', label: 'Halftone Dots', group: 'Artistic' },
  { id: 'pixelate', label: 'Pixelate', group: 'Artistic' },
  { id: 'colorize', label: 'Colorize Tint', group: 'Tone' },
  { id: 'vignette', label: 'Vignette', group: 'Optics' },
  { id: 'grain', label: 'Film Grain', group: 'Optics' },
  { id: 'blur', label: 'Gaussian Blur', group: 'Optics' },
  { id: 'sharpen', label: 'Sharpen', group: 'Kernel' },
  { id: 'gamma', label: 'Gamma Adjust', group: 'Tone' },
  { id: 'hueshift', label: 'Hue Shift', group: 'Tone' },
  { id: 'solarize', label: 'Solarize', group: 'Artistic' },
  { id: 'protanopia', label: 'CB: Protanopia', group: 'A11y' },
  { id: 'deuteranopia', label: 'CB: Deuteranopia', group: 'A11y' },
  { id: 'tritanopia', label: 'CB: Tritanopia', group: 'A11y' },
  { id: 'achromatopsia', label: 'CB: Achromatopsia', group: 'A11y' },
];

function hexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16) || 0,
    parseInt(c.slice(2, 4), 16) || 0,
    parseInt(c.slice(4, 6), 16) || 0,
  ];
}

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyKernel3x3(data: Uint8ClampedArray, w: number, h: number, kernel: number[], offset = 0) {
  const src = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let r = 0, g = 0, b = 0;
      let k = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * w + (x + kx)) * 4;
          const wt = kernel[k++];
          r += src[idx] * wt;
          g += src[idx + 1] * wt;
          b += src[idx + 2] * wt;
        }
      }
      const out = (y * w + x) * 4;
      data[out] = clamp(r + offset);
      data[out + 1] = clamp(g + offset);
      data[out + 2] = clamp(b + offset);
    }
  }
}

function applyColorMatrix(data: Uint8ClampedArray, m: number[]) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    data[i] = clamp(r * m[0] + g * m[1] + b * m[2]);
    data[i + 1] = clamp(r * m[3] + g * m[4] + b * m[5]);
    data[i + 2] = clamp(r * m[6] + g * m[7] + b * m[8]);
  }
}

function renderEffect(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  effect: EffectId,
  strength: number,
  colorA: string,
  colorB: string,
  maxDim: number | null
) {
  const scale = maxDim ? Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  if (effect === 'blur') {
    ctx.filter = `blur(${Math.max(1, Math.round((strength / 100) * 20))}px)`;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    return;
  }

  if (effect === 'hueshift') {
    ctx.filter = `hue-rotate(${Math.round((strength / 100) * 360)}deg)`;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    return;
  }

  if (effect === 'pixelate') {
    const block = Math.max(4, Math.round((strength / 100) * 40));
    const sw = Math.max(1, Math.floor(w / block));
    const sh = Math.max(1, Math.floor(h / block));
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      tctx.drawImage(img, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
    }
    return;
  }

  ctx.drawImage(img, 0, 0, w, h);
  if (effect === 'none') return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (effect === 'halftone') {
    const step = Math.max(5, Math.round(6 + (strength / 100) * 14));
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#09090b';
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4;
        const lum = (0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2]) / 255;
        const rad = ((1 - lum) * step) * 0.56;
        if (rad > 0.6) {
          ctx.beginPath();
          ctx.arc(x + step / 2, y + step / 2, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return;
  }

  if (effect === 'grayscale' || effect === 'achromatopsia') {
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = y;
    }
  } else if (effect === 'noir') {
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const contrasted = clamp((y - 128) * 1.45 + 118);
      d[i] = d[i + 1] = d[i + 2] = contrasted;
    }
  } else if (effect === 'warm') {
    for (let i = 0; i < d.length; i += 4) {
      d[i] = clamp(d[i] * 1.12 + 10);
      d[i + 1] = clamp(d[i + 1] * 1.03);
      d[i + 2] = clamp(d[i + 2] * 0.86);
    }
  } else if (effect === 'matte') {
    for (let i = 0; i < d.length; i += 4) {
      d[i] = clamp(d[i] * 0.85 + 26);
      d[i + 1] = clamp(d[i + 1] * 0.85 + 24);
      d[i + 2] = clamp(d[i + 2] * 0.88 + 28);
    }
  } else if (effect === 'sepia') {
    applyColorMatrix(d, [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131]);
  } else if (effect === 'invert') {
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
  } else if (effect === 'duotone') {
    const [r1, g1, b1] = hexRgb(colorA);
    const [r2, g2, b2] = hexRgb(colorB);
    for (let i = 0; i < d.length; i += 4) {
      const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      d[i] = r1 + (r2 - r1) * t;
      d[i + 1] = g1 + (g2 - g1) * t;
      d[i + 2] = b1 + (b2 - b1) * t;
    }
  } else if (effect === 'colorize') {
    const [rt, gt, bt] = hexRgb(colorA);
    const mix = strength / 100;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      d[i] = d[i] * (1 - mix) + rt * lum * mix;
      d[i + 1] = d[i + 1] * (1 - mix) + gt * lum * mix;
      d[i + 2] = d[i + 2] * (1 - mix) + bt * lum * mix;
    }
  } else if (effect === 'posterize') {
    const levels = Math.max(2, Math.round(2 + (strength / 100) * 10));
    const step = 255 / (levels - 1);
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.round(d[i] / step) * step;
      d[i + 1] = Math.round(d[i + 1] / step) * step;
      d[i + 2] = Math.round(d[i + 2] / step) * step;
    }
  } else if (effect === 'threshold') {
    const cut = Math.round((strength / 100) * 255);
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = y >= cut ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  } else if (effect === 'solarize') {
    const cut = Math.round((strength / 100) * 255);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > cut) d[i] = 255 - d[i];
      if (d[i + 1] > cut) d[i + 1] = 255 - d[i + 1];
      if (d[i + 2] > cut) d[i + 2] = 255 - d[i + 2];
    }
  } else if (effect === 'gamma') {
    const gammaVal = 0.25 + (strength / 100) * 2.75;
    const inv = 1 / gammaVal;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.pow(d[i] / 255, inv) * 255;
      d[i + 1] = Math.pow(d[i + 1] / 255, inv) * 255;
      d[i + 2] = Math.pow(d[i + 2] / 255, inv) * 255;
    }
  } else if (effect === 'grain') {
    const amp = (strength / 100) * 85;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amp;
      d[i] = clamp(d[i] + n);
      d[i + 1] = clamp(d[i + 1] + n);
      d[i + 2] = clamp(d[i + 2] + n);
    }
  } else if (effect === 'emboss') {
    applyKernel3x3(d, w, h, [-2, -1, 0, -1, 1, 1, 0, 1, 2], 128);
  } else if (effect === 'sharpen') {
    const amt = 0.5 + (strength / 100) * 2;
    applyKernel3x3(d, w, h, [0, -amt, 0, -amt, 1 + 4 * amt, -amt, 0, -amt, 0]);
  } else if (effect === 'sobel' || effect === 'sketch') {
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    }
    const gain = 0.6 + (strength / 100) * 1.8;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const gx =
          -gray[(y - 1) * w + (x - 1)] + gray[(y - 1) * w + (x + 1)]
          - 2 * gray[y * w + (x - 1)] + 2 * gray[y * w + (x + 1)]
          - gray[(y + 1) * w + (x - 1)] + gray[(y + 1) * w + (x + 1)];
        const gy =
          -gray[(y - 1) * w + (x - 1)] - 2 * gray[(y - 1) * w + x] - gray[(y - 1) * w + (x + 1)]
          + gray[(y + 1) * w + (x - 1)] + 2 * gray[(y + 1) * w + x] + gray[(y + 1) * w + (x + 1)];
        const mag = clamp(Math.sqrt(gx * gx + gy * gy) * gain);
        const val = effect === 'sketch' ? 255 - mag : mag;
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = val;
      }
    }
  } else if (effect === 'protanopia') {
    applyColorMatrix(d, [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758]);
  } else if (effect === 'deuteranopia') {
    applyColorMatrix(d, [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7]);
  } else if (effect === 'tritanopia') {
    applyColorMatrix(d, [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525]);
  }

  ctx.putImageData(imgData, 0, 0);

  if (effect === 'vignette') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${(strength / 100) * 0.9})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}

export default function ImageEffectsStudio() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState('photo');
  const [effect, setEffect] = useState<EffectId>('duotone');
  const [strength, setStrength] = useState(55);
  const [colorA, setColorA] = useState('#1E1B4B');
  const [colorB, setColorB] = useState('#34D399');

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
    if (!imgRef.current || !canvasRef.current || !imgSrc) return;
    renderEffect(imgRef.current, canvasRef.current, effect, strength, colorA, colorB, 1100);
  }, [imgSrc, effect, strength, colorA, colorB]);

  const downloadFullRes = () => {
    if (!imgRef.current) return;
    const off = document.createElement('canvas');
    renderEffect(imgRef.current, off, effect, strength, colorA, colorB, null);
    off.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}-${effect}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">25+ Image Filters, Pixel Effects &amp; Color Blindness Lab</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Apply Duotone, Sobel Edges, Pencil Sketch, Halftone, Emboss, Film Looks, and Color Blindness matrices locally.
          </p>
        </div>
        <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Upload Image
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {!imgSrc ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
          Upload any photo or UI screenshot to preview all 25+ filters and pixel shaders live.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 lg:col-span-5">
            <div className="max-h-72 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => setEffect(ef.id)}
                    className={`rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      effect === ef.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-zinc-800 pt-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-400">
                  <span>Effect Intensity / Parameter</span>
                  <span className="font-mono text-white">{strength}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={strength}
                  onChange={(e) => setStrength(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              {(effect === 'duotone' || effect === 'colorize') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">
                      {effect === 'duotone' ? 'Shadow Color' : 'Tint Color'}
                    </label>
                    <input type="color" value={colorA} onChange={(e) => setColorA(e.target.value)} className="h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950" />
                  </div>
                  {effect === 'duotone' && (
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Highlight Color</label>
                      <input type="color" value={colorB} onChange={(e) => setColorB(e.target.value)} className="h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950" />
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={downloadFullRes}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Export Full-Resolution PNG
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-7">
            <canvas ref={canvasRef} className="max-h-[30rem] max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}