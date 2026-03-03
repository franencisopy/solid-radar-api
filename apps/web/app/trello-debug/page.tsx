'use client';

import { useState, useEffect } from 'react';
import { RefreshCw, Copy, Check } from 'lucide-react';
import BottomNav from '../components/BottomNav';

export default function TrelloDebug() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  async function fetchData() {
    setLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/trello-test`, { cache: 'no-store' });
      const result = await response.json();
      setData(result);
    } catch (error) {
      setData({ error: String(error) });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-4 pb-20">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">🐛 Trello Debug</h1>
          <div className="flex gap-2">
            <button
              onClick={copyToClipboard}
              className="bg-blue-500/30 hover:bg-blue-500/50 border border-blue-400/50 rounded-lg px-4 py-2 transition-all flex items-center gap-2"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar
                </>
              )}
            </button>
            <button
              onClick={fetchData}
              disabled={loading}
              className="bg-purple-500/30 hover:bg-purple-500/50 border border-purple-400/50 rounded-lg px-4 py-2 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refrescar
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="text-xl animate-pulse">Cargando datos de Trello...</div>
          </div>
        ) : (
          <div className="bg-slate-800/50 backdrop-blur rounded-xl p-6 border border-slate-600/30">
            <pre className="text-xs overflow-x-auto whitespace-pre-wrap break-words">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}
