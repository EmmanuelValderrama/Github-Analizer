import {FormEvent, useMemo, useState} from 'react';
import {ArrowDown, ArrowUp, Search} from 'lucide-react';
import {GitHubAnalyticsPayload} from '../types/github';
import {
  computeLanguageStats,
  computeMonthlyContributions,
  computeRadarAxes,
  computeRepoSummary,
  computeStreaks,
  formatNumber,
} from '../utils/analytics';
import {RadarChart} from './charts/RadarChart';

interface CompareViewProps {
  primaryData: GitHubAnalyticsPayload;
  selectedYear: string;
}

export function CompareView({primaryData, selectedYear}: CompareViewProps) {
  const [targetInput, setTargetInput] = useState(
    primaryData.user.login.toLowerCase() === 'gaearon' ? 'yyx990803' : 'gaearon'
  );
  const [secondaryData, setSecondaryData] = useState<GitHubAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadComparison = async (username: string) => {
    const clean = username.trim().replace(/^@/, '');
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/github/analytics/${encodeURIComponent(clean)}?year=${encodeURIComponent(selectedYear)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'No se pudo cargar el perfil a comparar.');
      }
      setSecondaryData(json as GitHubAnalyticsPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al comparar perfiles.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    loadComparison(targetInput);
  };

  const primaryAxes = useMemo(() => computeRadarAxes(primaryData), [primaryData]);
  const secondaryAxes = useMemo(
    () => (secondaryData ? computeRadarAxes(secondaryData) : undefined),
    [secondaryData]
  );

  const primarySummary = useMemo(() => computeRepoSummary(primaryData.repos), [primaryData.repos]);
  const secondarySummary = useMemo(
    () => (secondaryData ? computeRepoSummary(secondaryData.repos) : null),
    [secondaryData]
  );

  const primaryStreaks = useMemo(
    () => computeStreaks(primaryData.contributions.days),
    [primaryData.contributions.days]
  );
  const secondaryStreaks = useMemo(
    () => (secondaryData ? computeStreaks(secondaryData.contributions.days) : null),
    [secondaryData]
  );

  const primaryMonthly = useMemo(
    () => computeMonthlyContributions(primaryData.contributions.days),
    [primaryData.contributions.days]
  );
  const secondaryMonthly = useMemo(
    () => (secondaryData ? computeMonthlyContributions(secondaryData.contributions.days) : []),
    [secondaryData]
  );

  const langOverlap = useMemo(() => {
    if (!secondaryData) return {shared: [] as string[], onlyA: [] as string[], onlyB: [] as string[]};
    const langsA = new Set(computeLanguageStats(primaryData.repos, primaryData.languageBytes).map((l) => l.name));
    const langsB = new Set(computeLanguageStats(secondaryData.repos, secondaryData.languageBytes).map((l) => l.name));
    const shared = Array.from(langsA).filter((l) => langsB.has(l));
    const onlyA = Array.from(langsA).filter((l) => !langsB.has(l));
    const onlyB = Array.from(langsB).filter((l) => !langsA.has(l));
    return {shared, onlyA, onlyB};
  }, [primaryData, secondaryData]);

  const comparisonRows = useMemo(() => {
    if (!secondaryData || !secondarySummary || !secondaryStreaks) return [];
    return [
      {
        label: 'Contribuciones en el período',
        a: primaryData.contributions.totalContributions,
        b: secondaryData.contributions.totalContributions,
      },
      {
        label: 'Estrellas recibidas',
        a: primarySummary.totalStars,
        b: secondarySummary.totalStars,
      },
      {
        label: 'Forks recibidos',
        a: primarySummary.totalForks,
        b: secondarySummary.totalForks,
      },
      {
        label: 'Repositorios públicos',
        a: primaryData.user.public_repos,
        b: secondaryData.user.public_repos,
      },
      {
        label: 'Seguidores',
        a: primaryData.user.followers,
        b: secondaryData.user.followers,
      },
      {
        label: 'Racha máxima (días)',
        a: primaryStreaks.longestStreak,
        b: secondaryStreaks.longestStreak,
      },
      {
        label: 'Días activos',
        a: primaryStreaks.activeDays,
        b: secondaryStreaks.activeDays,
      },
    ];
  }, [primaryData, secondaryData, primarySummary, secondarySummary, primaryStreaks, secondaryStreaks]);

  return (
    <div className="space-y-6">
      {/* Selector Banner */}
      <section className="obsidian-card p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Comparativa Directa de Perfiles
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Compara <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">@{primaryData.user.login}</span> frente a cualquier otro desarrollador en GitHub
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative w-56">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder="Segundo usuario..."
                aria-label="Usuario de GitHub para comparar"
                className="w-full h-10 pl-9 pr-3 text-sm rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !targetInput.trim()}
              className="h-10 px-4 text-sm font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-zinc-950 dark:hover:bg-sky-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Cargando...' : 'Comparar'}
            </button>
          </form>
        </div>

        {error && (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
        )}
      </section>

      {!secondaryData ? (
        <section className="obsidian-card p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Elige un segundo perfil para iniciar la comparativa
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 max-w-md mx-auto">
            Visualizarás un radar superpuesto de 5 ejes, tabla de diferencias numéricas, evolución mensual conjunta y lenguajes compartidos.
          </p>
          <button
            type="button"
            onClick={() => loadComparison(targetInput)}
            className="mt-5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-zinc-950 hover:opacity-90 transition-opacity cursor-pointer"
          >
            Comparar ahora con @{targetInput}
          </button>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-5 obsidian-card p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Radar Comparativo (5 Ejes)
              </h3>
              <RadarChart
                axes={primaryAxes}
                primaryName={primaryData.user.login}
                secondaryAxes={secondaryAxes}
                secondaryName={secondaryData.user.login}
              />
            </section>

            <section className="lg:col-span-7 obsidian-card p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Diferencias Clave
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-zinc-400">
                      <th className="py-2.5 pr-4 font-medium">Métrica</th>
                      <th className="py-2.5 px-4 font-mono text-right text-emerald-700 dark:text-emerald-400">
                        @{primaryData.user.login}
                      </th>
                      <th className="py-2.5 px-4 font-mono text-right text-sky-700 dark:text-sky-400">
                        @{secondaryData.user.login}
                      </th>
                      <th className="py-2.5 pl-4 font-medium text-right">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {comparisonRows.map((row) => {
                      const diff = row.a - row.b;
                      const isPositive = diff > 0;
                      const isZero = diff === 0;
                      return (
                        <tr key={row.label} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                          <td className="py-3 pr-4 font-medium text-slate-800 dark:text-zinc-200">
                            {row.label}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            {formatNumber(row.a)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            {formatNumber(row.b)}
                          </td>
                          <td className="py-3 pl-4 text-right font-mono tabular-nums">
                            {isZero ? (
                              <span className="text-slate-400 dark:text-zinc-500">Igual</span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  isPositive
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-sky-700 dark:text-sky-400'
                                }`}
                              >
                                {isPositive ? (
                                  <ArrowUp className="w-3 h-3" aria-hidden="true" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" aria-hidden="true" />
                                )}
                                {formatNumber(Math.abs(diff))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    En común ({langOverlap.shared.length})
                  </p>
                  <p className="text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {langOverlap.shared.slice(0, 8).join(', ') || 'Ninguno'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-emerald-700 dark:text-emerald-400">
                    Solo @{primaryData.user.login} ({langOverlap.onlyA.length})
                  </p>
                  <p className="text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {langOverlap.onlyA.slice(0, 8).join(', ') || 'Ninguno'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-sky-700 dark:text-sky-400">
                    Solo @{secondaryData.user.login} ({langOverlap.onlyB.length})
                  </p>
                  <p className="text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {langOverlap.onlyB.slice(0, 8).join(', ') || 'Ninguno'}
                  </p>
                </div>
              </div>
            </section>
          </div>

          {primaryMonthly.length > 0 && secondaryMonthly.length > 0 && (
            <section className="obsidian-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Comparativa Mensual de Contribuciones
                </h3>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-zinc-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    @{primaryData.user.login}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-zinc-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
                    @{secondaryData.user.login}
                  </span>
                </div>
              </div>

              {(() => {
                const maxVal = Math.max(
                  1,
                  ...primaryMonthly.map((m) => m.count),
                  ...secondaryMonthly.map((m) => m.count)
                );
                return (
                  <div className="h-52 flex items-end gap-2 sm:gap-3 pt-4">
                    {primaryMonthly.map((mA, idx) => {
                      const mB = secondaryMonthly[idx];
                      const hA = Math.max(3, (mA.count / maxVal) * 100);
                      const hB = Math.max(3, ((mB?.count ?? 0) / maxVal) * 100);
                      return (
                        <div key={mA.key} className="flex-1 flex flex-col items-center h-full justify-end">
                          <div className="w-full flex-1 flex items-end justify-center gap-1">
                            <div
                              style={{height: `${hA}%`}}
                              title={`@${primaryData.user.login} (${mA.label}): ${mA.count}`}
                              className="w-1/2 max-w-[14px] rounded-t bg-emerald-500"
                            />
                            <div
                              style={{height: `${hB}%`}}
                              title={`@${secondaryData.user.login} (${mA.label}): ${mB?.count ?? 0}`}
                              className="w-1/2 max-w-[14px] rounded-t bg-sky-500"
                            />
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-zinc-500 mt-2 truncate max-w-full">
                            {mA.label.split(' ')[0]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
          )}
        </>
      )}
    </div>
  );
}
