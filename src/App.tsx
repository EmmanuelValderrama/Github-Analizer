import {useCallback, useEffect, useState} from 'react';
import {AlertCircle} from 'lucide-react';
import {motion} from 'motion/react';
import {ActivityCharts} from './components/ActivityCharts';
import {CompareView} from './components/CompareView';
import {LanguageCharts} from './components/LanguageCharts';
import {OverviewView} from './components/OverviewView';
import {RepoExplorer} from './components/RepoExplorer';
import {SearchToolbar} from './components/SearchToolbar';
import {TopBar} from './components/TopBar';
import {ContributionCalendar, DashboardView, GitHubAnalyticsPayload} from './types/github';
import {downloadJSONReport, formatDateES} from './utils/analytics';

const STORAGE_USER_KEY = 'gitscope_username';
const STORAGE_RECENT_KEY = 'gitscope_recent_users';
const STORAGE_THEME_KEY = 'gitscope_theme_v2';

export default function App() {
  const [username, setUsername] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_USER_KEY) || 'midudev';
    } catch {
      return 'midudev';
    }
  });

  const [recentUsernames, setRecentUsernames] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_RECENT_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [selectedYear, setSelectedYear] = useState<string>('last');
  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [data, setData] = useState<GitHubAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [isDark]);

  const fetchAnalytics = useCallback(async (targetUser: string, year: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/github/analytics/${encodeURIComponent(targetUser)}?year=${encodeURIComponent(year)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Error ${res.status} al consultar GitHub.`);
      }
      const payload = json as GitHubAnalyticsPayload;
      setData(payload);
      setUsername(payload.user.login);

      try {
        localStorage.setItem(STORAGE_USER_KEY, payload.user.login);
        setRecentUsernames((prev) => {
          const next = [
            payload.user.login,
            ...prev.filter((u) => u.toLowerCase() !== payload.user.login.toLowerCase()),
          ].slice(0, 6);
          localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
          return next;
        });
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron obtener las estadísticas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(username, selectedYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchUser = (newUser: string) => {
    setUsername(newUser);
    fetchAnalytics(newUser, selectedYear);
  };

  const handleChangeYear = async (newYear: string) => {
    setSelectedYear(newYear);
    if (!data) {
      fetchAnalytics(username, newYear);
      return;
    }

    try {
      const res = await fetch(
        `/api/github/contributions/${encodeURIComponent(data.user.login)}?year=${encodeURIComponent(newYear)}`
      );
      if (res.ok) {
        const calendar = (await res.json()) as ContributionCalendar;
        setData((prev) => (prev ? {...prev, contributions: calendar} : prev));
      }
    } catch {
      fetchAnalytics(data.user.login, newYear);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#050507] text-slate-900 dark:text-zinc-100 relative overflow-x-clip">
      {/* Subtle obsidian emerald ambient sheen at top */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] opacity-0 dark:opacity-100 bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(16,185,129,0.11),transparent)]"
      />

      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onExportJSON={() => data && downloadJSONReport(data)}
        canExport={Boolean(data)}
      />

      <SearchToolbar
        currentUsername={username}
        selectedYear={selectedYear}
        isLoading={loading}
        isDark={isDark}
        recentUsernames={recentUsernames}
        onSearchUser={handleSearchUser}
        onChangeYear={handleChangeYear}
        onRefresh={() => fetchAnalytics(username, selectedYear)}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="relative z-10 flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-7">
        {loading && !data ? (
          <LoadingSkeleton />
        ) : error && !data ? (
          <div className="obsidian-card p-10 text-center max-w-xl mx-auto mt-8">
            <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
              No pudimos cargar este perfil
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1.5">{error}</p>
            <button
              type="button"
              onClick={() => fetchAnalytics(username, selectedYear)}
              className="mt-5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-emerald-500 dark:text-zinc-950 hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : data ? (
          <div className={loading ? 'opacity-60 pointer-events-none transition-opacity' : ''}>
            {error && (
              <div className="mb-5 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-4">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="font-medium underline cursor-pointer shrink-0"
                >
                  Ocultar
                </button>
              </div>
            )}

            <motion.div
              key={activeView}
              initial={{opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            >
              {activeView === 'overview' && (
                <OverviewView data={data} onNavigate={setActiveView} />
              )}
              {activeView === 'activity' && <ActivityCharts data={data} />}
              {activeView === 'languages' && <LanguageCharts data={data} />}
              {activeView === 'repositories' && <RepoExplorer data={data} />}
              {activeView === 'compare' && (
                <CompareView primaryData={data} selectedYear={selectedYear} />
              )}
            </motion.div>
          </div>
        ) : null}
      </main>

      <footer className="relative z-10 border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#08090B] mt-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-zinc-500">
          <span>GitScope · Analítica pública de perfiles de GitHub</span>
          {data && (
            <span className="font-mono tabular-nums">
              Datos públicos de @{data.user.login} · Actualizado {formatDateES(data.fetchedAt)}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="obsidian-card p-6">
        <div className="flex items-center gap-5 pb-6 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="w-20 h-20 rounded-2xl bg-slate-200 dark:bg-zinc-900 shrink-0" />
          <div className="space-y-2.5 flex-1">
            <div className="h-6 bg-slate-200 dark:bg-zinc-900 rounded w-56" />
            <div className="h-4 bg-slate-200 dark:bg-zinc-900 rounded w-96 max-w-full" />
            <div className="h-3 bg-slate-200 dark:bg-zinc-900 rounded w-64" />
          </div>
        </div>
        <div className="pt-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 bg-slate-200 dark:bg-zinc-900 rounded w-24" />
              <div className="h-7 bg-slate-200 dark:bg-zinc-900 rounded w-20" />
              <div className="h-3 bg-slate-200 dark:bg-zinc-900 rounded w-32" />
            </div>
          ))}
        </div>
      </div>
      <div className="obsidian-card p-6 h-72" />
    </div>
  );
}
