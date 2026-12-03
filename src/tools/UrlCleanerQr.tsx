import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Link2, Copy, Check, Download, Sparkles, QrCode as QrIcon } from 'lucide-react';

type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';

const TRACKING_PATTERNS: RegExp[] = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^dclid$/i,
  /^msclkid$/i,
  /^igshid$/i,
  /^igsh$/i,
  /^si$/i,
  /^ref$/i,
  /^ref_/i,
  /^tag$/i,
  /^linkCode$/i,
  /^pd_rd_/i,
  /^pf_rd_/i,
  /^sp_csd$/i,
  /^qid$/i,
  /^sr$/i,
  /^_hsenc$/i,
  /^_hsmi$/i,
  /^mc_cid$/i,
  /^mc_eid$/i,
  /^yclid$/i,
  /^trk$/i,
  /^trackingId$/i,
];

const SAMPLE_MESSY_URL =
  'https://www.amazon.in/Apple-AirPods-Pro-2nd-Generation/dp/B0BDHX8Z63/ref=sr_1_3?crid=2X9A&utm_source=instagram&utm_medium=social&fbclid=IwAR3x9k2&pd_rd_w=abc123&tag=promo-21';

function cleanUrl(raw: string): { cleaned: string; removed: string[]; isUrl: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { cleaned: '', removed: [], isUrl: false };

  try {
    const parsed = new URL(trimmed);
    const removed: string[] = [];

    // Strip tracking query parameters
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PATTERNS.some((rx) => rx.test(key))) {
        removed.push(key);
        parsed.searchParams.delete(key);
      }
    }

    // Shorten Amazon product URLs to /dp/ASIN
    if (/amazon\./i.test(parsed.hostname)) {
      const asinMatch = parsed.pathname.match(/\/dp\/([A-Z0-9]{10})/i);
      if (asinMatch) {
        parsed.pathname = `/dp/${asinMatch[1]}`;
        parsed.search = '';
        removed.push('amazon-slug');
      }
    }

    return { cleaned: parsed.toString(), removed, isUrl: true };
  } catch {
    // Not a valid URL (e.g. plain text or Wi-Fi string) — still allow QR generation
    return { cleaned: trimmed, removed: [], isUrl: false };
  }
}

export default function UrlCleanerQr() {
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);

  // QR customization state
  const [size, setSize] = useState<number>(1024);
  const [ecLevel, setEcLevel] = useState<ErrorCorrection>('M');
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');

  const [pngDataUrl, setPngDataUrl] = useState('');
  const [svgString, setSvgString] = useState('');

  const { cleaned, removed, isUrl } = cleanUrl(input);

  // Regenerate PNG + SVG whenever cleaned text or QR settings change
  useEffect(() => {
    if (!cleaned) {
      setPngDataUrl('');
      setSvgString('');
      return;
    }

    let cancelled = false;
    const opts = {
      width: size,
      margin: 2,
      errorCorrectionLevel: ecLevel,
      color: { dark: fgColor, light: bgColor },
    };

    Promise.all([
      QRCode.toDataURL(cleaned, opts),
      QRCode.toString(cleaned, { ...opts, type: 'svg' }),
    ])
      .then(([png, svg]) => {
        if (!cancelled) {
          setPngDataUrl(png);
          setSvgString(svg);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPngDataUrl('');
          setSvgString('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cleaned, size, ecLevel, fgColor, bgColor]);

  const handleCopy = () => {
    if (!cleaned) return;
    navigator.clipboard.writeText(cleaned);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadSvg = () => {
    if (!svgString) return;
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kitbox_qr.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Clean URL Stripper & High-Res QR</h1>
          <p className="text-sm text-zinc-400">
            Remove tracking parameters from links and export crisp PNG or vector SVG QR codes locally.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInput(SAMPLE_MESSY_URL)}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500 hover:text-white"
        >
          <Sparkles className="h-4 w-4 text-emerald-400" />
          Load Messy URL
        </button>
      </div>

      {/* Input Box */}
      <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <Link2 className="h-4 w-4 text-emerald-400" />
          Paste URL or Any Text
        </label>
        <textarea
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="https://example.com/page?utm_source=... or any text for QR"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Cleaned URL Output */}
      {cleaned && (
        <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-zinc-900 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {isUrl ? 'Cleaned URL' : 'QR Content (Plain Text)'}
            </span>
            {removed.length > 0 && (
              <span className="text-xs text-zinc-400">
                Stripped <strong className="text-white">{removed.length}</strong> trackers (
                {input.trim().length} → {cleaned.length} chars)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={cleaned}
              className="flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-emerald-300"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          {removed.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {removed.map((param, idx) => (
                <span
                  key={`${param}-${idx}`}
                  className="rounded bg-red-500/10 px-2 py-0.5 text-[11px] text-red-300"
                >
                  -{param}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* QR Customization & Preview */}
      {pngDataUrl && (
        <div className="grid gap-6 rounded-xl border border-zinc-800 bg-zinc-900 p-5 sm:grid-cols-2">
          {/* Controls */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <QrIcon className="h-4 w-4 text-emerald-400" />
              QR Settings
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-zinc-400">
                PNG Resolution
                <select
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                >
                  <option value={512}>512 × 512 px</option>
                  <option value={1024}>1024 × 1024 px</option>
                  <option value={2048}>2048 × 2048 px</option>
                </select>
              </label>

              <label className="space-y-1 text-xs text-zinc-400">
                Error Correction
                <select
                  value={ecLevel}
                  onChange={(e) => setEcLevel(e.target.value as ErrorCorrection)}
                  className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                >
                  <option value="L">Low (7%)</option>
                  <option value="M">Medium (15%)</option>
                  <option value="Q">Quartile (25%)</option>
                  <option value="H">High (30%)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                Foreground
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                Background
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href={pngDataUrl}
                download={`kitbox_qr_${size}px.png`}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Download className="h-4 w-4" />
                Download PNG ({size}px)
              </a>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:border-emerald-500"
              >
                <Download className="h-4 w-4" />
                Download SVG
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <img
              src={pngDataUrl}
              alt="Generated QR Code"
              className="h-52 w-52 rounded-lg border border-zinc-800 object-contain"
            />
            <p className="mt-2 text-[11px] text-zinc-500">
              Live preview · {size}×{size}px · EC {ecLevel}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}