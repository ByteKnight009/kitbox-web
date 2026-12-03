import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { TOOLS } from '../registry/tools';

export default function Home() {
  const [query, setQuery] = useState('');

  const filtered = TOOLS.filter((t) => {
    const q = query.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.keywords.some((k) => k.includes(q))
    );
  });

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Everyday utilities under one roof.
        </h1>
        <p className="text-zinc-400">Fast, private browser tools with zero signups or ads.</p>
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools (e.g., photo, pdf, qr, split)..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-2 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool) => (
          <Link
            key={tool.id}
            to={tool.path}
            className="group rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 transition hover:border-emerald-500/60 hover:bg-zinc-900"
          >
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-zinc-400">{tool.category}</span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
                {tool.mode}
              </span>
            </div>
            <h2 className="font-semibold text-white group-hover:text-emerald-400">{tool.name}</h2>
            <p className="mt-1.5 text-sm text-zinc-400">{tool.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}