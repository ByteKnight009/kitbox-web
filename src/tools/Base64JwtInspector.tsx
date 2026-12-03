import { useState, useMemo } from 'react';

function decodeBase64UrlUtf8(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64Utf8(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJieXRla25pZ2h0MDA5IiwibmFtZSI6IkFkYXJzaCIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTczMzI0MDAwMCwiZXhwIjoxODkzNDU2MDAwfQ.signature_not_verified_locally';

export default function Base64JwtInspector() {
  const [tab, setTab] = useState<'jwt' | 'base64'>('jwt');
  const [jwtInput, setJwtInput] = useState(SAMPLE_JWT);

  const [b64Plain, setB64Plain] = useState('KitBox runs 100% locally in your browser!');
  const [b64Encoded, setB64Encoded] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);
  const [b64Error, setB64Error] = useState<string | null>(null);

  const jwtParsed = useMemo(() => {
    const parts = jwtInput.trim().split('.');
    if (parts.length < 2) {
      return { valid: false, error: 'JWT must contain at least Header.Payload segments.' };
    }
    try {
      const header = JSON.parse(decodeBase64UrlUtf8(parts[0]));
      const payload = JSON.parse(decodeBase64UrlUtf8(parts[1]));
      const exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
      const iat = typeof payload.iat === 'number' ? new Date(payload.iat * 1000) : null;
      const isExpired = exp ? exp.getTime() < Date.now() : false;
      return {
        valid: true,
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        exp,
        iat,
        isExpired,
      };
    } catch {
      return { valid: false, error: 'Malformed Base64URL or JSON inside token.' };
    }
  }, [jwtInput]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">JWT Inspector &amp; UTF-8 Base64 Tool</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Decode JWT claims and expiration timestamps completely offline without leaking tokens to external servers.
        </p>
      </div>

      <div className="flex w-fit gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
        <button
          type="button"
          onClick={() => setTab('jwt')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'jwt' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          JWT Decoder
        </button>
        <button
          type="button"
          onClick={() => setTab('base64')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === 'base64' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          Base64 Encode / Decode
        </button>
      </div>

      {tab === 'jwt' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <label htmlFor="jwt-raw" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Encoded JWT Token
            </label>
            <textarea
              id="jwt-raw"
              rows={4}
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs break-all text-amber-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {!jwtParsed.valid ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
              {jwtParsed.error}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-3 text-xs">
                {jwtParsed.exp && (
                  <span
                    className={`rounded-lg px-3 py-1.5 font-medium ${
                      jwtParsed.isExpired ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {jwtParsed.isExpired ? 'Expired' : 'Valid'} (exp: {jwtParsed.exp.toLocaleString()})
                  </span>
                )}
                {jwtParsed.iat && (
                  <span className="rounded-lg bg-zinc-800 px-3 py-1.5 text-zinc-300">
                    Issued: {jwtParsed.iat.toLocaleString()}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">Header</span>
                  <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-rose-300">
                    {jwtParsed.header}
                  </pre>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">Payload Claims</span>
                  <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-300">
                    {jwtParsed.payload}
                  </pre>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setB64Error(null);
                setB64Encoded(encodeBase64Utf8(b64Plain, urlSafe));
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Encode to Base64
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  setB64Error(null);
                  setB64Plain(decodeBase64UrlUtf8(b64Encoded));
                } catch {
                  setB64Error('Invalid Base64 input string.');
                }
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              Decode to Plain Text
            </button>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />
              URL-Safe Base64 (- and _)
            </label>
          </div>

          {b64Error && <p className="text-xs text-rose-400">{b64Error}</p>}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label htmlFor="b64-plain" className="mb-1.5 block text-xs font-medium text-zinc-400">Plain UTF-8 Text</label>
              <textarea
                id="b64-plain"
                rows={7}
                value={b64Plain}
                onChange={(e) => setB64Plain(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="b64-enc" className="mb-1.5 block text-xs font-medium text-zinc-400">Base64 String</label>
              <textarea
                id="b64-enc"
                rows={7}
                value={b64Encoded}
                onChange={(e) => setB64Encoded(e.target.value)}
                placeholder="Click Encode or paste Base64 here to decode..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-300"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}