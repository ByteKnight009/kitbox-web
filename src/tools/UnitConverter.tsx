import { useState, useMemo } from 'react';

interface UnitDef {
  id: string;
  label: string;
  factor: number; // relative to base unit
}

const CATEGORIES: Record<string, { name: string; units: UnitDef[] }> = {
  data: {
    name: 'Data Storage',
    units: [
      { id: 'B', label: 'Bytes (B)', factor: 1 },
      { id: 'KB', label: 'Kilobytes (KB - 10^3)', factor: 1e3 },
      { id: 'KiB', label: 'Kibibytes (KiB - 2^10)', factor: 1024 },
      { id: 'MB', label: 'Megabytes (MB - 10^6)', factor: 1e6 },
      { id: 'MiB', label: 'Mebibytes (MiB - 2^20)', factor: 1048576 },
      { id: 'GB', label: 'Gigabytes (GB - 10^9)', factor: 1e9 },
      { id: 'GiB', label: 'Gibibytes (GiB - 2^30)', factor: 1073741824 },
      { id: 'TB', label: 'Terabytes (TB)', factor: 1e12 },
    ],
  },
  pressure: {
    name: 'Pressure (Engineering)',
    units: [
      { id: 'Pa', label: 'Pascal (Pa)', factor: 1 },
      { id: 'kPa', label: 'Kilopascal (kPa)', factor: 1000 },
      { id: 'bar', label: 'Bar', factor: 100000 },
      { id: 'atm', label: 'Atmosphere (atm)', factor: 101325 },
      { id: 'psi', label: 'PSI (lbf/in²)', factor: 6894.757 },
      { id: 'mmHg', label: 'mmHg (Torr)', factor: 133.322 },
    ],
  },
  length: {
    name: 'Length',
    units: [
      { id: 'mm', label: 'Millimeters (mm)', factor: 0.001 },
      { id: 'cm', label: 'Centimeters (cm)', factor: 0.01 },
      { id: 'm', label: 'Meters (m)', factor: 1 },
      { id: 'km', label: 'Kilometers (km)', factor: 1000 },
      { id: 'in', label: 'Inches (in)', factor: 0.0254 },
      { id: 'ft', label: 'Feet (ft)', factor: 0.3048 },
      { id: 'mi', label: 'Miles (mi)', factor: 1609.344 },
    ],
  },
  mass: {
    name: 'Mass & Weight',
    units: [
      { id: 'mg', label: 'Milligrams (mg)', factor: 1e-6 },
      { id: 'g', label: 'Grams (g)', factor: 0.001 },
      { id: 'kg', label: 'Kilograms (kg)', factor: 1 },
      { id: 't', label: 'Metric Tonne (t)', factor: 1000 },
      { id: 'lb', label: 'Pounds (lb)', factor: 0.45359237 },
      { id: 'oz', label: 'Ounces (oz)', factor: 0.02834952 },
    ],
  },
  energy: {
    name: 'Energy',
    units: [
      { id: 'J', label: 'Joules (J)', factor: 1 },
      { id: 'kJ', label: 'Kilojoules (kJ)', factor: 1000 },
      { id: 'cal', label: 'Calories (cal)', factor: 4.184 },
      { id: 'kcal', label: 'Kilocalories (kcal)', factor: 4184 },
      { id: 'Wh', label: 'Watt-hours (Wh)', factor: 3600 },
      { id: 'kWh', label: 'Kilowatt-hours (kWh)', factor: 3600000 },
    ],
  },
};

export default function UnitConverter() {
  const [catKey, setCatKey] = useState('data');
  const [inputValue, setInputValue] = useState('1');
  const [fromUnit, setFromUnit] = useState('GiB');

  const [tempInput, setTempInput] = useState('25');
  const [tempScale, setTempScale] = useState<'C' | 'F' | 'K'>('C');

  const [decValue, setDecValue] = useState('255');

  const category = CATEGORIES[catKey];

  const handleCategoryChange = (next: string) => {
    setCatKey(next);
    setFromUnit(CATEGORIES[next].units[0].id);
  };

  const convertedUnits = useMemo(() => {
    const val = parseFloat(inputValue);
    if (Number.isNaN(val)) return [];
    const source = category.units.find((u) => u.id === fromUnit) || category.units[0];
    const baseVal = val * source.factor;
    return category.units.map((u) => ({
      ...u,
      value: baseVal / u.factor,
    }));
  }, [category, inputValue, fromUnit]);

  const temps = useMemo(() => {
    const v = parseFloat(tempInput);
    if (Number.isNaN(v)) return { C: 0, F: 32, K: 273.15 };
    const c = tempScale === 'C' ? v : tempScale === 'F' ? ((v - 32) * 5) / 9 : v - 273.15;
    return { C: c, F: (c * 9) / 5 + 32, K: c + 273.15 };
  }, [tempInput, tempScale]);

  const parsedInt = useMemo(() => {
    const n = parseInt(decValue, 10);
    if (Number.isNaN(n) || n < 0) return null;
    return {
      dec: n.toString(10),
      hex: n.toString(16).toUpperCase(),
      bin: n.toString(2),
      oct: n.toString(8),
    };
  }, [decValue]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
        <h1 className="text-2xl font-bold text-white">Engineering, Unit &amp; Number Base Converter</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Convert once and view every equivalent unit simultaneously, plus Temperature and Dec/Hex/Bin bases.
        </p>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(CATEGORIES).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleCategoryChange(key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              catKey === key ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {cfg.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:grid-cols-2">
        <div>
          <label htmlFor="unit-val" className="mb-1.5 block text-xs font-medium text-zinc-400">Value</label>
          <input
            id="unit-val"
            type="number"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="unit-from" className="mb-1.5 block text-xs font-medium text-zinc-400">Source Unit</label>
          <select
            id="unit-from"
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          >
            {category.units.map((u) => (
              <option key={u.id} value={u.id}>{u.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {convertedUnits.map((u) => (
          <div key={u.id} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <p className="text-xs text-zinc-400">{u.label}</p>
            <p className="mt-1 break-all font-mono text-base font-bold text-emerald-400">
              {Number.isInteger(u.value) ? u.value.toLocaleString() : u.value.toPrecision(6).replace(/\.?0+$/, '')}
            </p>
          </div>
        ))}
      </div>

      {/* Temperature & Programmer Base Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Temperature Converter</h2>
          <div className="flex gap-2">
            <input
              type="number"
              value={tempInput}
              onChange={(e) => setTempInput(e.target.value)}
              aria-label="Temperature value"
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
            />
            <select
              value={tempScale}
              onChange={(e) => setTempScale(e.target.value as 'C' | 'F' | 'K')}
              aria-label="Temperature scale"
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
            >
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
              <option value="K">Kelvin (K)</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="rounded-lg bg-zinc-950 p-2.5 text-zinc-200">{temps.C.toFixed(2)} °C</div>
            <div className="rounded-lg bg-zinc-950 p-2.5 text-zinc-200">{temps.F.toFixed(2)} °F</div>
            <div className="rounded-lg bg-zinc-950 p-2.5 text-zinc-200">{temps.K.toFixed(2)} K</div>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Decimal to Hex / Binary / Octal</h2>
          <input
            type="number"
            min={0}
            value={decValue}
            onChange={(e) => setDecValue(e.target.value)}
            placeholder="Non-negative integer"
            aria-label="Decimal integer"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
          />
          {parsedInt && (
            <div className="grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="rounded-lg bg-zinc-950 p-2.5">
                <span className="block text-[10px] text-zinc-500">HEX</span>
                <span className="text-indigo-300">0x{parsedInt.hex}</span>
              </div>
              <div className="rounded-lg bg-zinc-950 p-2.5">
                <span className="block text-[10px] text-zinc-500">OCT</span>
                <span className="text-emerald-300">0o{parsedInt.oct}</span>
              </div>
              <div className="rounded-lg bg-zinc-950 p-2.5">
                <span className="block text-[10px] text-zinc-500">BIN</span>
                <span className="break-all text-amber-300">{parsedInt.bin}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}