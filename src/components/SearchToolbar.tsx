import {FormEvent, useState} from 'react';
import {Calendar, Moon, RefreshCw, Search, Sun} from 'lucide-react';

interface SearchToolbarProps {
  currentUsername: string;
  selectedYear: string;
  isLoading: boolean;
  isDark: boolean;
  recentUsernames: string[];
  onSearchUser: (username: string) => void;
  onChangeYear: (year: string) => void;
  onRefresh: () => void;
  onToggleTheme: () => void;
}

const SUGGESTED_PROFILES = ['midudev', 'gaearon', 'yyx990803', 'torvalds'];

export function SearchToolbar({
  currentUsername,
  selectedYear,
  isLoading,
  isDark,
  recentUsernames,
  onSearchUser,
  onChangeYear,
  onRefresh,
  onToggleTheme,
}: SearchToolbarProps) {
  const [inputValue, setInputValue] = useState(currentUsername);

  const currentYear = new Date().getFullYear();
  const yearOptions = [
    {value: 'last', label: 'Últimos 365 días'},
    {value: String(currentYear), label: String(currentYear)},
    {value: String(currentYear - 1), label: String(currentYear - 1)},
    {value: String(currentYear - 2), label: String(currentYear - 2)},
    {value: String(currentYear - 3), label: String(currentYear - 3)},
  ];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim().replace(/^@/, '');
    if (cleaned) {
      onSearchUser(cleaned);
    }
  };

  const quickList = Array.from(
    new Set([...recentUsernames.slice(0, 4), ...SUGGESTED_PROFILES])
  ).slice(0, 5);

  return (
    <section
      aria-label="Controles de perfil y período"
      className="bg-white dark:bg-[#08090B] border-b border-slate-200 dark:border-white/[0.08]"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Search Form + Quick Profiles */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Usuario de GitHub (ej. midudev)"
                aria-label="Nombre de usuario de GitHub"
                className="w-full h-10 pl-9 pr-3 text-sm rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="h-10 px-4 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Analizar
            </button>
          </form>

          {/* Clean unboxed inline text presets */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 overflow-x-auto custom-scrollbar py-1">
            <span className="shrink-0">Perfiles:</span>
            {quickList.map((user, idx) => (
              <span key={user} className="inline-flex items-center gap-2 shrink-0">
                {idx > 0 && <span aria-hidden="true" className="text-slate-300 dark:text-zinc-700">·</span>}
                <button
                  type="button"
                  onClick={() => {
                    setInputValue(user);
                    onSearchUser(user);
                  }}
                  className={`font-mono transition-colors cursor-pointer hover:text-slate-900 dark:hover:text-white ${
                    currentUsername.toLowerCase() === user.toLowerCase()
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold underline underline-offset-4'
                      : ''
                  }`}
                >
                  @{user}
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Period Selector, Refresh, Theme Toggle */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="relative flex items-center">
            <Calendar
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={selectedYear}
              onChange={(e) => onChangeYear(e.target.value)}
              aria-label="Período de contribuciones"
              className="h-10 pl-9 pr-8 text-sm font-medium rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {yearOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Actualizar estadísticas"
            aria-label="Actualizar estadísticas"
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#050507] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#14161A] disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="h-10 px-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#050507] text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-[#14161A] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>Negro</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
