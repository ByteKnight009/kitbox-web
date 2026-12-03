import { useState, useMemo, type ChangeEvent } from 'react';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none">
  <rect width="240" height="240" rx="48" fill="#4F46E5"/>
  <path d="M68 126L104 162L174 84" stroke="#34D399" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export default function SvgPngRasterizer() {
  const [svgCode, setSvgCode] = useState(SAMPLE_SVG);
  const [scale, setScale] = useState<number>(2);
  const [backdrop, setBackdrop] = useState<'dark' | 'light' | 'grid'>('grid');
  const [copied, setCopied] = useState(false);

  const parsedInfo = useMemo(() => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgCode, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    const svgEl = doc.querySelector('svg');
    if (err || !svgEl) return { valid: false, width: 256, height: 256 };
    const vb = svgEl.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    const wAttr = parseFloat(svgEl.getAttribute('width') || '');
    const hAttr = parseFloat(svgEl.getAttribute('height') || '');
    const width = !Number.isNaN(wAttr) && wAttr > 0 ? wAttr : vb && vb.length === 4 && vb[2] > 0 ? vb[2] : 256;
    const height = !Number.isNaN(hAttr) && hAttr > 0 ? hAttr : vb && vb.length === 4 && vb[3] > 0 ? vb[3] : 256;
    return { valid: true, width: Math.round(width), height: Math.round(height) };
  }, [svgCode]);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSvgCode(reader.result);
    };
    reader.readAsText(file);
  };

  const exportPng = () => {
    if (!parsedInfo.valid) return;
    const ensured = svgCode.includes('xmlns=') ? svgCode : svgCode.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const svgBlob = new Blob([ensured], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = parsedInfo.width * scale;
      canvas.height = parsedInfo.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `svg-${scale}x.png`;
          a.click();
          URL.revokeObjectURL(pngUrl);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const previewDataUrl = useMemo(() => {
    if (!parsedInfo.valid) return null;
    const ensured = svgCode.includes('xmlns=') ? svgCode : svgCode.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return `data:image/svg+xml;utf8,${encodeURIComponent(ensured)}`;
  }, [svgCode, parsedInfo.valid]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">SVG to PNG Rasterizer &amp; Optimizer</h1>
          <p className="mt-1 text-sm text-zinc-400">Preview raw SVG icons, minify markup, and export crisp 1x–4x transparent PNG assets locally.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700">
            Upload .svg
            <input type="file" accept=".svg,image/svg+xml" onChange={handleUpload} className="hidden" />
          </label>
          <button type="button" onClick={() => setSvgCode((s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim())} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800">
            Minify SVG
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(svgCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            {copied ? 'Copied!' : 'Copy SVG'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            SVG Markup ({new Blob([svgCode]).size} bytes)
          </span>
          <textarea rows={14} value={svgCode} onChange={(e) => setSvgCode(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none" />
        </div>

        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Preview ({parsedInfo.width} &times; {parsedInfo.height}px)
            </span>
            <div className="flex gap-1.5 text-xs">
              {(['grid', 'dark', 'light'] as const).map((bg) => (
                <button key={bg} type="button" onClick={() => setBackdrop(bg)} className={`rounded px-2.5 py-1 capitalize ${backdrop === bg ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div className={`flex h-64 items-center justify-center rounded-xl border border-zinc-800 p-6 ${backdrop === 'light' ? 'bg-white' : backdrop === 'dark' ? 'bg-zinc-950' : 'bg-[radial-gradient(#3f3f46_1px,transparent_1px)] [background-size:16px_16px] bg-zinc-950'}`}>
            {previewDataUrl ? <img src={previewDataUrl} alt="SVG Preview" className="max-h-full max-w-full object-contain" /> : <p className="text-xs text-rose-400">Invalid SVG XML syntax</p>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-400">PNG Scale:</span>
              {[1, 2, 3, 4].map((s) => (
                <button key={s} type="button" onClick={() => setScale(s)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${scale === s ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
                  {s}x
                </button>
              ))}
            </div>
            <button type="button" disabled={!parsedInfo.valid} onClick={exportPng} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40">
              Export PNG ({parsedInfo.width * scale} &times; {parsedInfo.height * scale}px)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}