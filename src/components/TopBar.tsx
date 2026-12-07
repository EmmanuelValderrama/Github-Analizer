import {Download} from 'lucide-react';
import {DashboardView} from '../types/github';

interface TopBarProps {
  activeView: DashboardView;
  onSelectView: (view: DashboardView) => void;
  onExportJSON: () => void;
  canExport: boolean;
}

const NAV_ITEMS: Array<{id: DashboardView; label: string}> = [
  {id: 'overview', label: 'Resumen'},
  {id: 'activity', label: 'Actividad'},
  {id: 'languages', label: 'Lenguajes'},
  {id: 'repositories', label: 'Repositorios'},
  {id: 'compare', label: 'Comparar'},
];

export function TopBar({activeView, onSelectView, onExportJSON, canExport}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#050507]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('overview')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
        >
          GitScope
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav aria-label="Vistas principales" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded ${
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-emerald-600 dark:bg-emerald-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={!canExport}
            onClick={onExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Exportar JSON</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden flex items-center gap-5 px-4 pb-2.5 overflow-x-auto custom-scrollbar border-t border-slate-100 dark:border-white/[0.06] pt-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 px-1 transition-colors ${
                isActive
                  ? 'text-emerald-700 dark:text-emerald-400 underline underline-offset-4 decoration-2'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
