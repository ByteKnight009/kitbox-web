import { useState, useRef, useEffect, type ChangeEvent } from 'react';

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

// Losslessly strip JPEG APP1-APP15 (except JFIF APP0) and COM metadata markers without re-encoding
function stripJpegMetadataLossless(buf: ArrayBuffer): Uint8Array | null {
  const bytes = new Uint8Array(buf);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

  const chunks: Uint8Array[] = [bytes.slice(0, 2)];
  let pos = 2;

  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) break;
    const marker = bytes[pos + 1];
    if (marker === 0xda) {
      // Start of Scan: copy remaining entropy-coded image data verbatim
      chunks.push(bytes.slice(pos));
      break;
    }
    if (marker === 0xd9) {
      chunks.push(bytes.slice(pos, pos + 2));
      break;
    }
    if (pos + 3 >= bytes.length) break;
    const segLen = (bytes[pos + 2] << 8) | bytes[pos + 3];
    const totalLen = segLen + 2;
    const isMetadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadata) {
      chunks.push(bytes.slice(pos, pos + totalLen));
    }
    pos += totalLen;
  }

  const outLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(outLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function scanMetadataHints(buf: ArrayBuffer): { hasExif: boolean; hasGps: boolean; strings: string[] } {
  const bytes = new Uint8Array(buf.slice(0, Math.min(buf.byteLength, 65536)));
  const ascii = new TextDecoder('latin1').decode(bytes);
  const hasExif = ascii.includes('Exif\0\0');
  const hasGps = ascii.includes('GPS') || ascii.includes('WGS-84');
  const dates = Array.from(new Set(ascii.match(/\b20\d{2}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}\b/g) || []));
  const cameras = Array.from(
    new Set(ascii.match(/\b(Apple|iPhone|Samsung|Google|Pixel|Canon|Nikon|SONY|OnePlus|Xiaomi|realme|Adobe Photoshop|GIMP)[^\0\r\n]{0,30}/gi) || [])
  ).slice(0, 6);
  return { hasExif, hasGps, strings: [...cameras, ...dates] };
}

function extractPalette(img: HTMLImageElement): string[] {
  const canvas = document.createElement('canvas');
  canvas.width = 80;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, 80, 80);
  const data = ctx.getImageData(0, 0, 80, 80).data;

  const counts = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const rq = Math.round(data[i] / 24) * 24;
    const gq = Math.round(data[i + 1] / 24) * 24;
    const bq = Math.round(data[i + 2] / 24) * 24;
    const key = `${rq},${gq},${bq}`;
    const prev = counts.get(key);
    if (prev) prev.count++;
    else counts.set(key, { r: Math.min(255, rq), g: Math.min(255, gq), b: Math.min(255, bq), count: 1 });
  }

  const sorted = Array.from(counts.values()).sort((a, b) => b.count - a.count);
  const picked: { r: number; g: number; b: number }[] = [];
  for (const cand of sorted) {
    const distinct = picked.every(
      (p) => Math.hypot(p.r - cand.r, p.g - cand.g, p.b - cand.b) > 48
    );
    if (distinct) picked.push(cand);
    if (picked.length >= 8) break;
  }

  return picked.map(
    (c) =>
      '#' +
      [c.r, c.g, c.b]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
  );
}

export default function ImageInspectorCompare() {
  const [tab, setTab] = useState<'inspect' | 'compare'>('inspect');

  // Inspector & Palette state
  const [metaFile, setMetaFile] = useState<File | null>(null);
  const [metaBuf, setMetaBuf] = useState<ArrayBuffer | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [exifInfo, setExifInfo] = useState<{ hasExif: boolean; hasGps: boolean; strings: string[] } | null>(null);
  const [palette, setPalette] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Compare state
  const [imgA, setImgA] = useState<{ url: string; el: HTMLImageElement } | null>(null);
  const [imgB, setImgB] = useState<{ url: string; el: HTMLImageElement } | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [compareMode, setCompareMode] = useState<'slider' | 'diff'>('slider');
  const [diffScore, setDiffScore] = useState<number | null>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleInspectUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    setMetaFile(file);
    setMetaBuf(buf);
    setExifInfo(scanMetadataHints(buf));
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
      setPalette(extractPalette(img));
    };
    img.src = url;
  };

  const downloadStripped = () => {
    if (!metaFile || !metaBuf) return;
    const lossless = stripJpegMetadataLossless(metaBuf);
    if (lossless) {
      const cleanCopy = new Uint8Array(lossless.byteLength);
      cleanCopy.set(lossless);
      const blob = new Blob([cleanCopy.buffer], { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clean-${metaFile.name}`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (!previewUrl || !dims) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = dims.w;
      c.height = dims.h;
      c.getContext('2d')?.drawImage(img, 0, 0);
      c.toBlob((blob) => {
        if (!blob) return;
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u;
        a.download = `clean-${metaFile.name.replace(/\.[^.]+$/, '')}.png`;
        a.click();
        URL.revokeObjectURL(u);
      }, 'image/png');
    };
    img.src = previewUrl;
  };

  const loadCompareSide = (side: 'A' | 'B', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (side === 'A') setImgA({ url, el: img });
      else setImgB({ url, el: img });
    };
    img.src = url;
  };

  useEffect(() => {
    if (compareMode !== 'diff' || !imgA || !imgB || !diffCanvasRef.current) return;
    const w = Math.min(1000, imgA.el.naturalWidth);
    const h = Math.round((imgA.el.naturalHeight / imgA.el.naturalWidth) * w);
    const c = diffCanvasRef.current;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const c1 = document.createElement('canvas');
    const c2 = document.createElement('canvas');
    c1.width = c2.width = w;
    c1.height = c2.height = h;
    const ctx1 = c1.getContext('2d');
    const ctx2 = c2.getContext('2d');
    if (!ctx1 || !ctx2) return;

    ctx1.drawImage(imgA.el, 0, 0, w, h);
    ctx2.drawImage(imgB.el, 0, 0, w, h);
    const d1 = ctx1.getImageData(0, 0, w, h).data;
    const d2 = ctx2.getImageData(0, 0, w, h).data;
    const out = ctx.createImageData(w, h);
    let totalDiff = 0;

    for (let i = 0; i < d1.length; i += 4) {
      const dr = Math.abs(d1[i] - d2[i]);
      const dg = Math.abs(d1[i + 1] - d2[i + 1]);
      const db = Math.abs(d1[i + 2] - d2[i + 2]);
      const delta = (dr + dg + db) / 3;
      totalDiff += delta / 255;
      out.data[i] = delta > 8 ? 244 : dr * 2;
      out.data[i + 1] = delta > 8 ? 63 : dg * 2;
      out.data[i + 2] = delta > 8 ? 94 : db * 2;
      out.data[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    setDiffScore((totalDiff / (w * h)) * 100);
  }, [compareMode, imgA, imgB]);

  const ratioStr = dims ? `${dims.w / gcd(dims.w, dims.h)}:${dims.h / gcd(dims.w, dims.h)}` : '';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">Image Inspector, EXIF Stripper, Palette &amp; Compare</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Inspect dimensions and EXIF tags, strip GPS/camera metadata losslessly, extract CSS color palettes, or compare two images.
        </p>
      </div>

      <div className="flex w-fit gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
        <button type="button" onClick={() => setTab('inspect')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'inspect' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
          EXIF, Dimensions &amp; Palette
        </button>
        <button type="button" onClick={() => setTab('compare')} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'compare' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
          Image Compare (Slider / Diff)
        </button>
      </div>

      {tab === 'inspect' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
              Inspect Image File
              <input type="file" accept="image/*" onChange={handleInspectUpload} className="hidden" />
            </label>
            {metaFile && (
              <button
                type="button"
                onClick={downloadStripped}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Strip EXIF &amp; GPS Metadata (Download Clean)
              </button>
            )}
          </div>

          {metaFile && dims && exifInfo && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <p className="text-[11px] text-zinc-400">Dimensions</p>
                    <p className="mt-1 font-mono text-base font-bold text-white">{dims.w} &times; {dims.h}px</p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <p className="text-[11px] text-zinc-400">Aspect Ratio &amp; MP</p>
                    <p className="mt-1 font-mono text-base font-bold text-emerald-400">
                      {ratioStr} ({((dims.w * dims.h) / 1e6).toFixed(2)} MP)
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <p className="text-[11px] text-zinc-400">File Size / Type</p>
                    <p className="mt-1 font-mono text-xs text-zinc-200">{(metaFile.size / 1024).toFixed(1)} KB ({metaFile.type})</p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                    <p className="text-[11px] text-zinc-400">EXIF / GPS Check</p>
                    <p className={`mt-1 text-xs font-semibold ${exifInfo.hasExif ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {exifInfo.hasExif ? (exifInfo.hasGps ? 'EXIF + GPS Found' : 'EXIF Header Found') : 'No EXIF Detected'}
                    </p>
                  </div>
                </div>

                {exifInfo.strings.length > 0 && (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <p className="mb-2 text-xs font-semibold text-zinc-300">Detected Metadata Tags</p>
                    <div className="flex flex-wrap gap-1.5">
                      {exifInfo.strings.map((s, i) => (
                        <span key={i} className="rounded bg-zinc-950 px-2 py-1 font-mono text-[11px] text-amber-300">{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-zinc-300">Extracted Dominant Palette</p>
                    <button
                      type="button"
                      onClick={async () => {
                        const css = `:root {\n${palette.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`;
                        await navigator.clipboard.writeText(css);
                        setCopied('css');
                        setTimeout(() => setCopied(null), 1600);
                      }}
                      className="text-xs text-indigo-400 hover:underline"
                    >
                      {copied === 'css' ? 'Copied CSS!' : 'Copy CSS Variables'}
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {palette.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(hex);
                          setCopied(hex);
                          setTimeout(() => setCopied(null), 1200);
                        }}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 p-1.5 text-center"
                      >
                        <div className="h-9 w-full rounded" style={{ backgroundColor: hex }} />
                        <span className="mt-1 block font-mono text-[10px] text-zinc-300">
                          {copied === hex ? 'Copied' : hex}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-7">
                {previewUrl && <img src={previewUrl} alt="Inspected preview" className="max-h-[28rem] max-w-full rounded-lg object-contain" />}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white">
                Upload Image A (Before)
                <input type="file" accept="image/*" onChange={(e) => loadCompareSide('A', e)} className="hidden" />
              </label>
              <label className="cursor-pointer rounded-lg bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-700">
                Upload Image B (After)
                <input type="file" accept="image/*" onChange={(e) => loadCompareSide('B', e)} className="hidden" />
              </label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setCompareMode('slider')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${compareMode === 'slider' ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                Slider View
              </button>
              <button type="button" onClick={() => setCompareMode('diff')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${compareMode === 'diff' ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                Pixel Difference
              </button>
            </div>
          </div>

          {imgA && imgB ? (
            compareMode === 'slider' ? (
              <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                <input type="range" min={0} max={100} value={splitPct} onChange={(e) => setSplitPct(Number(e.target.value))} className="w-full accent-indigo-500" />
                <div className="relative mx-auto max-w-3xl overflow-hidden rounded-xl border border-zinc-800">
                  <img src={imgB.url} alt="After" className="block w-full" />
                  <img
                    src={imgA.url}
                    alt="Before"
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  />
                  <div className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-indigo-400" style={{ left: `${splitPct}%` }} />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-center">
                {diffScore !== null && (
                  <p className="text-xs text-zinc-300">
                    Mean Pixel Delta: <strong className="text-rose-400">{diffScore.toFixed(2)}%</strong> (changed pixels highlighted in red)
                  </p>
                )}
                <canvas ref={diffCanvasRef} className="mx-auto max-h-[30rem] max-w-full rounded-lg border border-zinc-800" />
              </div>
            )
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-500">
              Upload both Image A and Image B to compare them with an interactive slider or pixel-diff heatmap.
            </div>
          )}
        </div>
      )}
    </div>
  );
}