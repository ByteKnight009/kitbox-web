import { useState, type FormEvent } from 'react';

type QualityOption = 'best_mp4' | '1080p' | '720p' | 'audio_mp3';

interface DiagnosticError {
  code: string;
  title: string;
  reason: string;
  hint?: string;
}

interface VideoMetadata {
  id: string;
  title: string;
  author: string;
  thumbnail: string;
  canonicalUrl: string;
}

interface BackendFormat {
  id: string;
  label: string;
  ext: string;
  filesizeMb: number | null;
  directUrl?: string;
}

interface BackendResponse {
  ok: boolean;
  code?: string;
  title?: string;
  reason?: string;
  hint?: string;
  durationSec?: number;
  formats?: BackendFormat[];
}

const API_STORAGE_KEY = 'kitbox_yt_extractor_api_v1';

function parseYouTubeInput(raw: string): { id: string | null; error: DiagnosticError | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      id: null,
      error: {
        code: 'EMPTY_URL',
        title: 'No link provided',
        reason: 'Paste a YouTube video, Shorts, or youtu.be link first.',
      },
    };
  }

  let url: URL;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      id: null,
      error: {
        code: 'INVALID_URL',
        title: 'Invalid URL format',
        reason: 'The text entered is not a valid web address.',
        hint: 'Expected a link like https://www.youtube.com/watch?v=... or https://youtu.be/...',
      },
    };
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const validHosts = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com'];
  if (!validHosts.includes(host)) {
    return {
      id: null,
      error: {
        code: 'UNSUPPORTED_DOMAIN',
        title: 'Not a YouTube link',
        reason: `The domain "${host}" is not a YouTube URL.`,
        hint: 'Paste a link from youtube.com, youtu.be, or music.youtube.com.',
      },
    };
  }

  const pathParts = url.pathname.split('/').filter(Boolean);

  if (pathParts[0] === 'playlist' && !url.searchParams.get('v')) {
    return {
      id: null,
      error: {
        code: 'PLAYLIST_ONLY',
        title: 'Playlist link cannot be downloaded as one file',
        reason: 'You pasted a playlist page URL instead of a specific video link.',
        hint: 'Open an individual video from the playlist and copy its link, or use the yt-dlp CLI for bulk playlists.',
      },
    };
  }

  if (pathParts[0]?.startsWith('@') || ['channel', 'c', 'user'].includes(pathParts[0] || '')) {
    return {
      id: null,
      error: {
        code: 'CHANNEL_URL',
        title: 'Channel page cannot be downloaded',
        reason: 'This link points to a YouTube channel rather than a single video.',
        hint: 'Open a specific video on that channel and paste its URL here.',
      },
    };
  }

  let candidate: string | null = null;
  if (host === 'youtu.be') {
    candidate = pathParts[0] || null;
  } else if (url.searchParams.get('v')) {
    candidate = url.searchParams.get('v');
  } else if (['shorts', 'embed', 'live', 'v'].includes(pathParts[0] || '')) {
    candidate = pathParts[1] || null;
  }

  if (!candidate || !/^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
    return {
      id: null,
      error: {
        code: 'MISSING_VIDEO_ID',
        title: 'Could not find a valid YouTube Video ID',
        reason: 'YouTube video IDs are 11 characters long, and none was found in this link.',
        hint: 'Make sure the full link was copied without getting cut off.',
      },
    };
  }

  return { id: candidate, error: null };
}

function buildYtDlpCommand(url: string, quality: QualityOption): string {
  switch (quality) {
    case '1080p':
      return `yt-dlp -f "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080]" --merge-output-format mp4 "${url}"`;
    case '720p':
      return `yt-dlp -f "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]" --merge-output-format mp4 "${url}"`;
    case 'audio_mp3':
      return `yt-dlp -x --audio-format mp3 --audio-quality 0 "${url}"`;
    default:
      return `yt-dlp -f "bv*+ba/b" --merge-output-format mp4 "${url}"`;
  }
}

export default function YouTubeDownloader() {
  const [urlInput, setUrlInput] = useState('');
  const [quality, setQuality] = useState<QualityOption>('best_mp4');
  const [apiBase, setApiBase] = useState<string>(() => localStorage.getItem(API_STORAGE_KEY) || '');
  const [showApiConfig, setShowApiConfig] = useState(false);

  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [formats, setFormats] = useState<BackendFormat[]>([]);
  const [diagnostic, setDiagnostic] = useState<DiagnosticError | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const saveApiBase = (val: string) => {
    const clean = val.trim().replace(/\/+$/, '');
    setApiBase(clean);
    if (clean) localStorage.setItem(API_STORAGE_KEY, clean);
    else localStorage.removeItem(API_STORAGE_KEY);
  };

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setDiagnostic(null);
    setMetadata(null);
    setFormats([]);

    const { id, error } = parseYouTubeInput(urlInput);
    if (error || !id) {
      setDiagnostic(error);
      return;
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${id}`;
    setLoading(true);

    // 1. Check public availability & metadata via CORS-friendly noembed endpoint
    let meta: VideoMetadata | null = null;
    try {
      const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`);
      if (res.ok) {
        const data = (await res.json()) as { title?: string; author_name?: string; error?: string };
        if (data.error) {
          setDiagnostic({
            code: 'VIDEO_UNAVAILABLE',
            title: 'Video cannot be downloaded (Unavailable, Private, or Deleted)',
            reason: `YouTube reported: "${data.error}". Private, deleted, members-only, or unlisted-restricted videos cannot be fetched publicly.`,
            hint: 'Verify the video opens in an incognito browser window without signing in.',
          });
          setLoading(false);
          return;
        }
        meta = {
          id,
          title: data.title || 'YouTube Video',
          author: data.author_name || 'Unknown Channel',
          thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          canonicalUrl,
        };
        setMetadata(meta);
      }
    } catch {
      meta = {
        id,
        title: `YouTube Video (${id})`,
        author: 'Metadata check unavailable',
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        canonicalUrl,
      };
      setMetadata(meta);
    }

    // 2. If no extractor backend is configured, explain why browser-only download is blocked
    if (!apiBase) {
      setDiagnostic({
        code: 'BACKEND_REQUIRED',
        title: 'Direct browser download blocked by YouTube CORS & stream restrictions',
        reason:
          'Browsers cannot download directly from YouTube (googlevideo.com) because YouTube blocks cross-origin requests, enforces signature/PO-token checks, and splits HD video and audio into separate DASH streams.',
        hint: 'Connect your local or hosted KitBox yt-dlp API URL in "Extractor Backend Settings" above, or copy the ready-to-run yt-dlp command below.',
      });
      setLoading(false);
      return;
    }

    // 3. Query connected extractor backend for downloadable streams or exact failure reason
    try {
      const resp = await fetch(`${apiBase}/api/inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: canonicalUrl, quality }),
      });

      const payload = (await resp.json()) as BackendResponse;
      if (!resp.ok || !payload.ok) {
        setDiagnostic({
          code: payload.code || `HTTP_${resp.status}`,
          title: payload.title || 'This video cannot be downloaded',
          reason: payload.reason || 'The extractor server could not retrieve a playable media stream from YouTube.',
          hint: payload.hint || 'Check if the video is DRM-protected, age-restricted, live, or triggering YouTube bot checks.',
        });
      } else {
        setFormats(payload.formats || []);
        if (!payload.formats || payload.formats.length === 0) {
          setDiagnostic({
            code: 'NO_FORMATS',
            title: 'No downloadable formats returned',
            reason: 'YouTube did not expose any non-DRM downloadable streams for the requested quality.',
          });
        }
      }
    } catch {
      setDiagnostic({
        code: 'BACKEND_UNREACHABLE',
        title: 'Cannot reach the Extractor Backend',
        reason: `Failed to connect to "${apiBase}". The server may be offline, blocked by CORS, or using HTTP while KitBox runs on HTTPS.`,
        hint: 'Start your local server (for localhost testing) or deploy it over HTTPS (e.g., Hugging Face Spaces / Render).',
      });
    } finally {
      setLoading(false);
    }
  };

  const activeCanonical = metadata?.canonicalUrl || (urlInput.trim() || 'https://www.youtube.com/watch?v=VIDEO_ID');
  const cliCommand = buildYtDlpCommand(activeCanonical, quality);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            YouTube Video Downloader &amp; Inspector
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Paste a YouTube link to fetch streams via your extractor API, or see the exact reason if a video cannot be downloaded.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowApiConfig((v) => !v)}
          className="shrink-0 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
        >
          {apiBase ? 'Backend: Connected' : 'Configure Backend API'}
        </button>
      </div>

      {/* Collapsible Backend API Config */}
      {showApiConfig && (
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between">
            <label htmlFor="yt-api-url" className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Extractor Backend URL (FastAPI + yt-dlp)
            </label>
            {apiBase && (
              <button type="button" onClick={() => saveApiBase('')} className="text-xs text-rose-400 hover:underline">
                Disconnect
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="yt-api-url"
              type="url"
              value={apiBase}
              onChange={(e) => saveApiBase(e.target.value)}
              placeholder="e.g., http://localhost:8000 or https://your-space.hf.space"
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => saveApiBase('http://localhost:8000')}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            >
              Use localhost:8000
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            Saved locally in your browser. Required for one-click web downloads because YouTube blocks direct browser CORS requests.
          </p>
        </div>
      )}

      {/* Link Input Form */}
      <form
        onSubmit={handleAnalyze}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label htmlFor="yt-url" className="mb-1.5 block text-xs font-medium text-zinc-400">
              YouTube Video Link
            </label>
            <input
              id="yt-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="yt-quality" className="mb-1.5 block text-xs font-medium text-zinc-400">
              Preferred Format
            </label>
            <select
              id="yt-quality"
              value={quality}
              onChange={(e) => setQuality(e.target.value as QualityOption)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="best_mp4">Best Quality (MP4)</option>
              <option value="1080p">1080p Full HD (MP4)</option>
              <option value="720p">720p HD (MP4)</option>
              <option value="audio_mp3">Audio Only (MP3)</option>
            </select>
          </div>

          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading ? 'Checking...' : 'Fetch Video'}
            </button>
          </div>
        </div>
      </form>

      {/* Diagnostic / Failure Reason Card */}
      {diagnostic && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-950/30 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-rose-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-300">
              {diagnostic.code}
            </span>
            <h2 className="text-sm font-semibold text-rose-200">{diagnostic.title}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-rose-100/90">{diagnostic.reason}</p>
          {diagnostic.hint && (
            <p className="mt-2 text-xs text-rose-300/80">
              <strong className="text-rose-200">How to resolve:</strong> {diagnostic.hint}
            </p>
          )}
        </div>
      )}

      {/* Video Metadata Preview & Download Options */}
      {metadata && (
        <div className="grid grid-cols-1 gap-5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 md:grid-cols-12">
          <div className="md:col-span-5">
            <img
              src={metadata.thumbnail}
              alt={metadata.title}
              className="aspect-video w-full rounded-xl border border-zinc-800 object-cover"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
              <span className="font-mono">ID: {metadata.id}</span>
              <a
                href={`https://i.ytimg.com/vi/${metadata.id}/maxresdefault.jpg`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 hover:underline"
              >
                Open HD Thumbnail
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-4 md:col-span-7">
            <div>
              <h2 className="text-lg font-bold text-white">{metadata.title}</h2>
              <p className="mt-1 text-xs text-zinc-400">Channel: {metadata.author}</p>
            </div>

            {/* Direct Downloads from Backend */}
            {formats.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Available Downloads
                </p>
                <div className="space-y-2">
                  {formats.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-white">{f.label}</span>
                        <span className="ml-2 uppercase text-zinc-400">.{f.ext}</span>
                        {f.filesizeMb && (
                          <span className="ml-2 font-mono text-zinc-500">~{f.filesizeMb.toFixed(1)} MB</span>
                        )}
                      </div>
                      <a
                        href={
                          f.directUrl ||
                          `${apiBase}/api/download?url=${encodeURIComponent(metadata.canonicalUrl)}&quality=${encodeURIComponent(f.id)}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                      >
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Local yt-dlp CLI Fallback */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Local CLI Fallback (yt-dlp + FFmpeg)
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(cliCommand);
                    setCopiedCmd(true);
                    setTimeout(() => setCopiedCmd(false), 1600);
                  }}
                  className="text-xs font-semibold text-indigo-400 hover:underline"
                >
                  {copiedCmd ? 'Copied!' : 'Copy Command'}
                </button>
              </div>
              <pre className="overflow-x-auto font-mono text-xs text-emerald-300">{cliCommand}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}