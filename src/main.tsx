import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

function App() {
  const [health, setHealth] = useState('Checking API health…');

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json() as { status: string; records: number };
        setHealth(`API ${result.status} · ${result.records} raw records`);
      } catch {
        if (!controller.signal.aborted) setHealth('API health check failed.');
      }
    }

    void checkHealth();
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-3xl font-semibold">ColdStart</h1>
      <p role="status" className="mt-3 text-slate-600">{health}</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
