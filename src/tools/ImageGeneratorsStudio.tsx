import { useState, useRef, useEffect, useMemo, type ChangeEvent } from 'react';

type SubTab = 'ascii' | 'base64' | 'placeholder' | 'backgrounds' | 'webcam';

const RAMPS = {
  standard: ' .:-=+*#%@',
  blocks: ' ░▒▓█',
  dense: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
};

export default function ImageGeneratorsStudio() {
  const [tab, setTab] = useState<SubTab>('ascii');
  const [copied, setCopied] = useState<string | null>(null);

  // ASCII state
  const [asciiImg, setAsciiImg] = useState<HTMLImageElement | null>(null);
  const [asciiCols, setAsciiCols] = useState(90);
  const [asciiRamp, setAsciiRamp] = useState<'standard' | 'blocks' | 'dense'>('standard');
  const [asciiInvert, setAsciiInvert] = useState(false);

  // Base64 state
  const [b64Uri, setB64Uri] = useState('');
  const [b64Meta, setB64Meta] = useState('');

  // Placeholder state
  const [phW, setPhW] = useState(800);
  const [phH, setPhH] = useState(450);
  const [phBg, setPhBg] = useState('#18181B');
  const [phFg, setPhFg] = useState('#E4E4E7');
  const [phLabel, setPhLabel] = useState('');

  // Backgrounds & CSS Patterns state
  const [bgType, setBgType] = useState<'mesh' | 'dots' | 'grid' | 'stripes' | 'noise'>('mesh');
  const [c1, setC1] = useState('#4F46E5');
  const [c2, setC2] = useState('#10B981');
  const [c3, setC3] = useState('#09090B');
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Webcam state
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [snaps, setSnaps] = useState<string[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const copyText = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  // ASCII computation
  const asciiText = useMemo(() => {
    if (!asciiImg) return '';
    const rows = Math.max(10, Math.round((asciiImg.naturalHeight / asciiImg.naturalWidth) * asciiCols * 0.5));
    const c = document.createElement('canvas');
    c.width = asciiCols;
    c.height = rows;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(asciiImg, 0, 0, asciiCols, rows);
    const data = ctx.getImageData(0, 0, asciiCols, rows).data;
    const chars = asciiInvert ? RAMPS[asciiRamp].split('').reverse().join('') : RAMPS[asciiRamp];

    let out = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < asciiCols; x++) {
        const i = (y * asciiCols + x) * 4;
        const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        out += chars[Math.min(chars.length - 1, Math.floor(lum * chars.length))];
      }
      out += '\n';
    }
    return out;
  }, [asciiImg, asciiCols, asciiRamp, asciiInvert]);

  // Background Canvas Renderer
  useEffect(() => {
    if (tab !== 'backgrounds' || !bgCanvasRef.current) return;
    const c = bgCanvasRef.current;
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = c3;
    ctx.fillRect(0, 0, c.width, c.height);

    if (bgType === 'mesh') {
      const blobs = [
        { x: 220, y: 160, r: 360, col: c1 },
        { x: 740, y: 380, r: 380, col: c2 },
        { x: 650, y: 120, r: 280, col: c1 },
      ];
      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
        g.addColorStop(0, b.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
      }
    } else if (bgType === 'dots') {
      ctx.fillStyle = c1;
      for (let y = 16; y < c.height; y += 28) {
        for (let x = 16; x < c.width; x += 28) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (bgType === 'grid') {
      ctx.strokeStyle = c1;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      for (let x = 0; x < c.width; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, c.height);
        ctx.stroke();
      }
      for (let y = 0; y < c.height; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(c.width, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (bgType === 'stripes') {
      ctx.strokeStyle = c1;
      ctx.lineWidth = 10;
      for (let i = -c.height; i < c.width + c.height; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + c.height, c.height);
        ctx.stroke();
      }
    } else if (bgType === 'noise') {
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(Math.random() * 65);
        d[i] = Math.min(255, d[i] + v);
        d[i + 1] = Math.min(255, d[i + 1] + v);
        d[i + 2] = Math.min(255, d[i + 2] + v);
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }, [tab, bgType, c1, c2, c3]);

  const cssPatternCode = useMemo(() => {
    if (bgType === 'dots') {
      return `background-color: ${c3};\nbackground-image: radial-gradient(${c1} 1.5px, transparent 1.5px);\nbackground-size: 24px 24px;`;
    }
    if (bgType === 'grid') {
      return `background-color: ${c3};\nbackground-image: linear-gradient(to right, ${c1}44 1px, transparent 1px), linear-gradient(to bottom, ${c1}44 1px, transparent 1px);\nbackground-size: 32px 32px;`;
    }
    if (bgType === 'stripes') {
      return `background-color: ${c3};\nbackground-image: repeating-linear-gradient(45deg, ${c1}33 0, ${c1}33 10px, transparent 10px, transparent 24px);`;
    }
    return `background-color: ${c3};\nbackground-image: radial-gradient(at 20% 25%, ${c1} 0px, transparent 55%), radial-gradient(at 80% 75%, ${c2} 0px, transparent 55%);`;
  }, [bgType, c1, c2, c3]);

  // Stop webcam on unmount or tab switch
  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamActive(false);
  };

  useEffect(() => {
    if (tab !== 'webcam') stopCamera();
    return () => stopCamera();
  }, [tab]);

  const startCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      });
    } catch {
      setCamError('Camera permission denied or no webcam available.');
    }
  };

  const capturePhoto = (delaySec: number) => {
    const snapNow = () => {
      const vid = videoRef.current;
      if (!vid) return;
      const c = document.createElement('canvas');
      c.width = vid.videoWidth || 640;
      c.height = vid.videoHeight || 480;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      if (mirrorCam) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(vid, 0, 0, c.width, c.height);
      setSnaps((prev) => [c.toDataURL('image/png'), ...prev]);
    };

    if (delaySec === 0) {
      snapNow();
      return;
    }
    setCountdown(delaySec);
    let left = delaySec;
    const id = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        snapNow();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const downloadPlaceholder = (ext: 'png' | 'svg') => {
    const text = phLabel.trim() || `${phW} x ${phH}`;
    if (ext === 'svg') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${phW}" height="${phH}"><rect width="100%" height="100%" fill="${phBg}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="${phFg}" font-family="system-ui,sans-serif" font-size="${Math.max(16, Math.round(Math.min(phW, phH) * 0.1))}">${text}</text></svg>`;
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = `placeholder-${phW}x${phH}.svg`;
      a.click();
      URL.revokeObjectURL(u);
      return;
    }
    const c = document.createElement('canvas');
    c.width = phW;
    c.height = phH;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = phBg;
    ctx.fillRect(0, 0, phW, phH);
    ctx.fillStyle = phFg;
    ctx.font = `600 ${Math.max(16, Math.round(Math.min(phW, phH) * 0.1))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, phW / 2, phH / 2);
    c.toBlob((blob) => {
      if (!blob) return;
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = `placeholder-${phW}x${phH}.png`;
      a.click();
      URL.revokeObjectURL(u);
    }, 'image/png');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">ASCII Art, Image-to-Base64, Placeholders, Patterns &amp; Webcam</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Five local creative utilities in one hub: ASCII conversion, Base64 URIs, dummy placeholders, mesh/CSS backgrounds, and webcam capture.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5 w-fit">
        {(
          [
            ['ascii', 'Image to ASCII'],
            ['base64', 'Image to Base64'],
            ['placeholder', 'Placeholder Gen'],
            ['backgrounds', 'Mesh / Noise / CSS'],
            ['webcam', 'Webcam Photo'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === id ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'ascii' && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white">
              Upload Image
              <input
                type="file"
                accept="image/*"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const img = new Image();
                  img.onload = () => setAsciiImg(img);
                  img.src = URL.createObjectURL(f);
                }}
                className="hidden"
              />
            </label>
            <select value={asciiRamp} onChange={(e) => setAsciiRamp(e.target.value as 'standard' | 'blocks' | 'dense')} className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white">
              <option value="standard">Standard ASCII</option>
              <option value="blocks">Unicode Blocks (░▒▓█)</option>
              <option value="dense">High-Detail ASCII</option>
            </select>
            <label className="text-xs text-zinc-400">
              Width ({asciiCols}):
              <input type="range" min={40} max={150} value={asciiCols} onChange={(e) => setAsciiCols(Number(e.target.value))} className="ml-2 accent-indigo-500" />
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
              <input type="checkbox" checked={asciiInvert} onChange={(e) => setAsciiInvert(e.target.checked)} />
              Invert
            </label>
            {asciiText && (
              <button type="button" onClick={() => copyText('ascii', asciiText)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                {copied === 'ascii' ? 'Copied!' : 'Copy ASCII'}
              </button>
            )}
          </div>
          <pre className="max-h-[28rem] overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[8px] leading-[9px] text-emerald-300">
            {asciiText || 'Upload an image to render ASCII art here.'}
          </pre>
        </div>
      )}

      {tab === 'base64' && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <label className="inline-block cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
            Select Image to Encode
            <input
              type="file"
              accept="image/*"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => {
                  if (typeof r.result === 'string') {
                    setB64Uri(r.result);
                    setB64Meta(`${f.name} — ${(f.size / 1024).toFixed(1)} KB -> ${(r.result.length / 1024).toFixed(1)} KB Base64`);
                  }
                };
                r.readAsDataURL(f);
              }}
              className="hidden"
            />
          </label>
          {b64Uri && (
            <>
              <p className="text-xs text-zinc-400">{b64Meta}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copyText('uri', b64Uri)} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700">
                  {copied === 'uri' ? 'Copied!' : 'Copy Data URI'}
                </button>
                <button type="button" onClick={() => copyText('img', `<img src="${b64Uri}" alt="" />`)} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700">
                  {copied === 'img' ? 'Copied!' : 'Copy HTML <img>'}
                </button>
                <button type="button" onClick={() => copyText('cssb64', `background-image: url("${b64Uri}");`)} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700">
                  {copied === 'cssb64' ? 'Copied!' : 'Copy CSS url()'}
                </button>
              </div>
              <textarea readOnly rows={8} value={b64Uri} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-300" />
            </>
          )}
        </div>
      )}

      {tab === 'placeholder' && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Width (px)</label>
              <input type="number" min={16} max={4000} value={phW} onChange={(e) => setPhW(Number(e.target.value) || 800)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Height (px)</label>
              <input type="number" min={16} max={4000} value={phH} onChange={(e) => setPhH(Number(e.target.value) || 450)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Background</label>
              <input type="color" value={phBg} onChange={(e) => setPhBg(e.target.value)} className="h-8 w-full rounded border border-zinc-700 bg-zinc-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Text Color</label>
              <input type="color" value={phFg} onChange={(e) => setPhFg(e.target.value)} className="h-8 w-full rounded border border-zinc-700 bg-zinc-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Custom Text</label>
              <input type="text" placeholder={`${phW} x ${phH}`} value={phLabel} onChange={(e) => setPhLabel(e.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white" />
            </div>
          </div>
          <div
            className="flex h-48 items-center justify-center rounded-xl border border-zinc-800 text-xl font-bold"
            style={{ backgroundColor: phBg, color: phFg }}
          >
            {phLabel.trim() || `${phW} x ${phH}`}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => downloadPlaceholder('png')} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
              Download PNG
            </button>
            <button type="button" onClick={() => downloadPlaceholder('svg')} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
              Download SVG
            </button>
          </div>
        </div>
      )}

      {tab === 'backgrounds' && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex flex-wrap items-center gap-3">
            {(['mesh', 'dots', 'grid', 'stripes', 'noise'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setBgType(t)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${bgType === t ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
                {t}
              </button>
            ))}
            <input type="color" value={c1} onChange={(e) => setC1(e.target.value)} className="h-8 w-8 rounded border border-zinc-700 bg-zinc-950" />
            <input type="color" value={c2} onChange={(e) => setC2(e.target.value)} className="h-8 w-8 rounded border border-zinc-700 bg-zinc-950" />
            <input type="color" value={c3} onChange={(e) => setC3(e.target.value)} className="h-8 w-8 rounded border border-zinc-700 bg-zinc-950" />
            <button
              type="button"
              onClick={() => {
                bgCanvasRef.current?.toBlob((blob) => {
                  if (!blob) return;
                  const u = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = u;
                  a.download = `kitbox-${bgType}.png`;
                  a.click();
                  URL.revokeObjectURL(u);
                }, 'image/png');
              }}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Download PNG
            </button>
            <button type="button" onClick={() => copyText('patcss', cssPatternCode)} className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white">
              {copied === 'patcss' ? 'Copied CSS!' : 'Copy Pure CSS'}
            </button>
          </div>
          <canvas ref={bgCanvasRef} className="w-full rounded-xl border border-zinc-800" />
          <pre className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-300">{cssPatternCode}</pre>
        </div>
      )}

      {tab === 'webcam' && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex flex-wrap items-center gap-3">
            {!camActive ? (
              <button type="button" onClick={startCamera} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
                Start Webcam
              </button>
            ) : (
              <>
                <button type="button" onClick={() => capturePhoto(0)} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
                  Snap Now
                </button>
                <button type="button" onClick={() => capturePhoto(3)} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
                  3s Timer Snap
                </button>
                <button type="button" onClick={stopCamera} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300">
                  Stop Camera
                </button>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
                  <input type="checkbox" checked={mirrorCam} onChange={(e) => setMirrorCam(e.target.checked)} />
                  Mirror
                </label>
              </>
            )}
          </div>

          {camError && <p className="text-xs text-rose-400">{camError}</p>}

          {camActive && (
            <div className="relative mx-auto max-w-xl overflow-hidden rounded-xl border border-zinc-800 bg-black">
              <video ref={videoRef} playsInline muted className={`w-full ${mirrorCam ? '-scale-x-100' : ''}`} />
              {countdown !== null && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-6xl font-black text-white">
                  {countdown}
                </div>
              )}
            </div>
          )}

          {snaps.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {snaps.map((src, i) => (
                <div key={i} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2">
                  <img src={src} alt={`Snap ${i + 1}`} className="w-full rounded-lg" />
                  <a href={src} download={`webcam-${i + 1}.png`} className="block rounded-lg bg-zinc-800 py-1.5 text-center text-xs font-semibold text-white hover:bg-zinc-700">
                    Download PNG
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}