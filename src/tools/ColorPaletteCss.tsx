import { useState, useMemo } from 'react';

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function luminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export default function ColorPaletteCss() {
  const [hex, setHex] = useState('#4F46E5');
  const [gradEnd, setGradEnd] = useState('#10B981');
  const [angle, setAngle] = useState(135);
  const [copied, setCopied] = useState<string | null>(null);

  const info = useMemo(() => {
    const rgb = hexToRgb(hex) || { r: 79, g: 70, b: 229 };
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const lum = luminance(rgb.r, rgb.g, rgb.b);
    const whiteContrast = (1.05) / (lum + 0.05);
    const blackContrast = (lum + 0.05) / 0.05;
    const shades = [92, 82, 70, 58, 48, 38, 28, 18].map(
      (light) => `hsl(${hsl.h}, ${hsl.s}%, ${light}%)`
    );
    return { rgb, hsl, whiteContrast, blackContrast, shades };
  }, [hex]);

  const gradientCss = `background: linear-gradient(${angle}deg, ${hex}, ${gradEnd});`;

  const copyText = async (label: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">Color Converter, WCAG Contrast &amp; Gradient Studio</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Inspect HEX/RGB/HSL values, check WCAG accessibility contrast ratios, and generate CSS gradients.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Color &amp; Contrast Inspector</h2>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={hex.length === 7 ? hex : '#4F46E5'}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              aria-label="Pick primary color"
              className="h-11 w-14 cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950"
            />
            <input
              type="text"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              aria-label="HEX color code"
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            {[
              ['HEX', hex.toUpperCase()],
              ['RGB', `rgb(${info.rgb.r}, ${info.rgb.g}, ${info.rgb.b})`],
              ['HSL', `hsl(${info.hsl.h}, ${info.hsl.s}%, ${info.hsl.l}%)`],
            ].map(([label, val]) => (
              <button
                key={label}
                type="button"
                onClick={() => copyText(label, val)}
                className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left hover:border-zinc-700"
              >
                <span className="block text-[10px] text-zinc-500">{copied === label ? 'COPIED!' : label}</span>
                <span className="mt-1 block truncate text-zinc-200">{val}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl p-3.5 font-semibold text-white" style={{ backgroundColor: hex }}>
              White Text: {info.whiteContrast.toFixed(2)}:1 ({info.whiteContrast >= 4.5 ? 'AA Pass' : 'Low'})
            </div>
            <div className="rounded-xl p-3.5 font-semibold text-black" style={{ backgroundColor: hex }}>
              Black Text: {info.blackContrast.toFixed(2)}:1 ({info.blackContrast >= 4.5 ? 'AA Pass' : 'Low'})
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs text-zinc-400">Generated Tints &amp; Shades (click to copy)</span>
            <div className="grid grid-cols-8 gap-1.5">
              {info.shades.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  title={s}
                  onClick={() => copyText(`shade-${idx}`, s)}
                  className="h-10 rounded-lg border border-zinc-700/50 transition hover:scale-105"
                  style={{ backgroundColor: s }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">CSS Linear Gradient Builder</h2>
          <div
            className="h-36 w-full rounded-xl border border-zinc-700"
            style={{ background: `linear-gradient(${angle}deg, ${hex}, ${gradEnd})` }}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">End Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={gradEnd}
                  onChange={(e) => setGradEnd(e.target.value.toUpperCase())}
                  className="h-9 w-12 rounded border border-zinc-700 bg-zinc-950"
                />
                <input
                  type="text"
                  value={gradEnd}
                  onChange={(e) => setGradEnd(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Angle ({angle}°)</label>
              <input
                type="range"
                min={0}
                max={360}
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-500"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <code className="truncate font-mono text-xs text-emerald-300">{gradientCss}</code>
            <button
              type="button"
              onClick={() => copyText('grad', gradientCss)}
              className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {copied === 'grad' ? 'Copied!' : 'Copy CSS'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}