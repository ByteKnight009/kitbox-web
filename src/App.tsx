import { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { TOOLS } from './registry/tools';
import Home from './pages/Home';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <header className="border-b border-zinc-800 px-6 py-4">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <Link to="/" className="text-lg font-semibold tracking-tight text-white">
              KitBox <span className="text-xs font-normal text-emerald-400">local-first</span>
            </Link>
            <span className="text-xs text-zinc-400">Zero ads &middot; Runs in your browser</span>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-6 py-8">
          <Suspense fallback={<div className="py-16 text-center text-sm text-zinc-400">Loading tool...</div>}>
            <Routes>
              <Route path="/" element={<Home />} />
              {TOOLS.map((tool) => {
                const ToolComponent = tool.component;
                return <Route key={tool.id} path={tool.path} element={<ToolComponent />} />;
              })}
            </Routes>
          </Suspense>
        </main>
      </div>
    </BrowserRouter>
  );
}