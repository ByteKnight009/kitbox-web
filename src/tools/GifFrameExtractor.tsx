import { useState, type ChangeEvent } from 'react';
import { buildZipBlob, type ZipEntry } from '../utils/zipBuilder';

interface DecodedFrame {
  index: number;
  url: string;
  bytes: Uint8Array;
}

interface ImageDecoderLike {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode: (opts: { frameIndex: number }) => Promise<{ image: CanvasImageSource & { displayWidth: number; displayHeight: number; close: () => void } }>;
  close: () => void;
}

type ImageDecoderCtor = new (init: { data: ArrayBuffer; type: string }) => ImageDecoderLike;

export default function GifFrameExtractor() {
  const [frames, setFrames] = useState<DecodedFrame[]>([]);
  const [fileName, setFileName] = useState('gif');
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFrames([]);
    setFileName(file.name.replace(/\.[^.]+$/, ''));

    const Ctor = (window as unknown as { ImageDecoder?: ImageDecoderCtor }).ImageDecoder;
    if (!Ctor) {
      setError('Your browser does not support WebCodecs ImageDecoder. Try Brave, Chrome, or Edge.');
      return;
    }

    try {
      setStatus('Decoding GIF frames locally...');
      const buf = await file.arrayBuffer();
      const decoder = new Ctor({ data: buf, type: 'image/gif' });
      await decoder.tracks.ready;
      const count = Math.min(120, decoder.tracks.selectedTrack?.frameCount || 0);
      if (count === 0) {
        setError('No frames found inside this GIF file.');
        decoder.close();
        return;
      }

      const extracted: DecodedFrame[] = [];
      for (let i = 0; i < count; i++) {
        const res = await decoder.decode({ frameIndex: i });
        const frame = res.image;
        const c = document.createElement('canvas');
        c.width = frame.displayWidth;
        c.height = frame.displayHeight;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(frame, 0, 0);
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
          if (blob) {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            extracted.push({ index: i + 1, url: URL.createObjectURL(blob), bytes });
          }
        }
        frame.close();
      }
      decoder.close();
      setFrames(extracted);
      setStatus(`Extracted ${extracted.length} frames.`);
    } catch {
      setError('Failed to decode GIF. Ensure the file is a valid animated GIF.');
      setStatus('');
    }
  };

  const downloadAllZip = () => {
    if (frames.length === 0) return;
    const entries: ZipEntry[] = frames.map((f) => ({
      name: `${fileName}-frame-${String(f.index).padStart(3, '0')}.png`,
      data: f.bytes,
    }));
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}-frames.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Animated GIF Frame Extractor</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Split any animated GIF into individual PNG frames completely locally and export them individually or as a ZIP.
          </p>
        </div>
        <div className="flex gap-2">
          <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
            Upload .gif
            <input type="file" accept="image/gif" onChange={handleUpload} className="hidden" />
          </label>
          {frames.length > 0 && (
            <button type="button" onClick={downloadAllZip} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500">
              Download All ZIP
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-xs text-rose-300">{error}</div>}
      {status && !error && <p className="text-xs text-zinc-400">{status}</p>}

      {frames.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {frames.map((f) => (
            <div key={f.index} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2">
              <img src={f.url} alt={`Frame ${f.index}`} className="h-28 w-full rounded bg-zinc-950 object-contain" />
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-zinc-400">#{f.index}</span>
                <a href={f.url} download={`${fileName}-frame-${f.index}.png`} className="font-semibold text-indigo-400 hover:underline">
                  PNG
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}