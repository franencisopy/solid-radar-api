'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Tv, Bug } from 'lucide-react';

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 border-t border-blue-800/30 pb-[env(safe-area-inset-bottom)] z-50 shadow-lg">
      <div className="flex justify-around items-center h-16">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === '/' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Home className={`w-6 h-6 ${pathname === '/' ? 'fill-blue-400' : ''}`} />
          <span className="text-xs mt-1 font-medium">Inicio</span>
        </Link>
        
        <Link
          href="/tv-mode-general"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === '/tv-mode-general' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Tv className={`w-6 h-6 ${pathname === '/tv-mode-general' ? 'fill-blue-400' : ''}`} />
          <span className="text-xs mt-1 font-medium">Modo TV</span>
        </Link>

        <Link
          href="/trello-debug"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === '/trello-debug' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Bug className={`w-6 h-6 ${pathname === '/trello-debug' ? 'fill-blue-400' : ''}`} />
          <span className="text-xs mt-1 font-medium">Debug</span>
        </Link>
      </div>
    </nav>
  );
}
