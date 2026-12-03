import { useState, useMemo } from 'react';

const WORDS = [
  'anchor','atlas','aurora','beacon','binary','breeze','canyon','carbon','cedar','cipher',
  'cobalt','comet','compass','copper','coral','cosmos','crimson','crystal','delta','dynamo',
  'eclipse','ember','emerald','equinox','falcon','fjord','flint','forest','forge','fossil',
  'galaxy','garnet','glacier','granite','harbor','helium','horizon','indigo','island','jasper',
  'kernel','kinetic','lagoon','lantern','lattice','legend','lotus','lunar','magnet','maple',
  'marble','matrix','meadow','mercury','meteor','mirage','monarch','nebula','nectar','neutron',
  'nomad','oasis','obsidian','octave','odyssey','onyx','opal','orbit','origami','oxygen',
  'panther','paradox','pebble','pendulum','phantom','phoenix','photon','pioneer','pixel','planet',
  'plasma','platinum','prism','pulsar','quantum','quartz','quasar','radium','raptor','raven',
  'redwood','relic','ripple','saffron','sapphire','saturn','sequoia','shadow','sierra','silver',
  'solstice','sonar','spectrum','sphinx','spiral','summit','timber','titanium','topaz','torrent',
  'trident','tundra','vector','velvet','vertex','voyager','walnut','whisper','zenith','zephyr'
];

function secureRandomInt(max: number): number {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let val = 0;
  do {
    crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return val % max;
}

export default function PasswordGenerator() {
  const [mode, setMode] = useState<'password' | 'passphrase'>('password');
  const [length, setLength] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [noAmbiguous, setNoAmbiguous] = useState(false);

  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [addNumber, setAddNumber] = useState(true);

  const [seed, setSeed] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const result = useMemo(() => {
    void seed;
    if (mode === 'password') {
      let pool = '';
      if (upper) pool += noAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      if (lower) pool += noAmbiguous ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
      if (digits) pool += noAmbiguous ? '23456789' : '0123456789';
      if (symbols) pool += '!@#$%^&*()-_=+[]{}|;:,.<>?';
      if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz';

      const list = Array.from({ length: 4 }, () =>
        Array.from({ length }, () => pool[secureRandomInt(pool.length)]).join('')
      );
      const entropy = Math.round(length * Math.log2(pool.length));
      return { list, entropy };
    } else {
      const list = Array.from({ length: 4 }, () => {
        const picked = Array.from({ length: wordCount }, () => {
          const w = WORDS[secureRandomInt(WORDS.length)];
          return capitalize ? w[0].toUpperCase() + w.slice(1) : w;
        });
        const base = picked.join(separator);
        return addNumber ? `${base}${separator}${secureRandomInt(90) + 10}` : base;
      });
      const entropy = Math.round(wordCount * Math.log2(WORDS.length) + (addNumber ? 6.5 : 0));
      return { list, entropy };
    }
  }, [mode, length, upper, lower, digits, symbols, noAmbiguous, wordCount, separator, capitalize, addNumber, seed]);

  const strengthLabel =
    result.entropy >= 90 ? 'Very Strong' : result.entropy >= 65 ? 'Strong' : result.entropy >= 45 ? 'Moderate' : 'Weak';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Cryptographic Password Generator</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Generated locally using Web Crypto CSPRNG (<code className="text-zinc-300">crypto.getRandomValues</code>). Nothing leaves your device.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Regenerate
        </button>
      </div>

      <div className="flex w-fit gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
        <button
          type="button"
          onClick={() => setMode('password')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${mode === 'password' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          Random Characters
        </button>
        <button
          type="button"
          onClick={() => setMode('passphrase')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${mode === 'passphrase' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
        >
          Memorable Passphrase
        </button>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        {mode === 'password' ? (
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs text-zinc-400">
                <span>Password Length</span>
                <span className="font-semibold text-white">{length} characters</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
              {[
                ['Uppercase (A-Z)', upper, setUpper],
                ['Lowercase (a-z)', lower, setLower],
                ['Numbers (0-9)', digits, setDigits],
                ['Symbols (!@#$)', symbols, setSymbols],
                ['Exclude Ambiguous (0/O, 1/l/I)', noAmbiguous, setNoAmbiguous],
              ].map(([label, val, setter]) => (
                <label key={label as string} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={val as boolean}
                    onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900 text-indigo-600"
                  />
                  {label as string}
                </label>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Word Count ({wordCount})</label>
              <input
                type="range"
                min={3}
                max={8}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Separator</label>
              <select
                value={separator}
                onChange={(e) => setSeparator(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white"
              >
                <option value="-">Hyphen (-)</option>
                <option value="_">Underscore (_)</option>
                <option value=".">Dot (.)</option>
                <option value=" ">Space ( )</option>
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-zinc-300">
              <input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} />
              Capitalize Words
            </label>
            <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-zinc-300">
              <input type="checkbox" checked={addNumber} onChange={(e) => setAddNumber(e.target.checked)} />
              Append Number
            </label>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400">
            Estimated Entropy: <strong className="text-white">{result.entropy} bits</strong>
          </span>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-400">
            {strengthLabel}
          </span>
        </div>

        {result.list.map((pwd, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
            <code className="break-all font-mono text-sm text-emerald-300">{pwd}</code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(pwd);
                setCopiedIdx(idx);
                setTimeout(() => setCopiedIdx(null), 1500);
              }}
              className="shrink-0 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              {copiedIdx === idx ? 'Copied!' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}