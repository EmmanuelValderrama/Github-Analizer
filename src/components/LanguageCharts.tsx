import {useMemo, useState} from 'react';
import {GitHubAnalyticsPayload} from '../types/github';
import {
  computeLanguageStats,
  computeRepoSummary,
  formatBytes,
  formatNumber,
} from '../utils/analytics';

interface LanguageChartsProps {
  data: GitHubAnalyticsPayload;
}

type LangMode = 'treemap' | 'donut' | 'bars' | 'table';

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance check
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export function LanguageCharts({data}: LanguageChartsProps) {
  const [mode, setMode] = useState<LangMode>('treemap');
  const [hoveredLang, setHoveredLang] = useState<string | null>(null);

  const stats = useMemo(
    () => computeLanguageStats(data.repos, data.languageBytes),
    [data.repos, data.languageBytes]
  );
  const summary = useMemo(() => computeRepoSummary(data.repos), [data.repos]);

  const totalBytes = useMemo(() => stats.reduce((s, l) => s + l.bytes, 0), [stats]);
  const hasRealBytes = totalBytes > 0;

  const topForCharts = useMemo(() => stats.slice(0, 10), [stats]);
  const maxStars = useMemo(() => Math.max(1, ...stats.map((s) => s.stars)), [stats]);
  const maxRepos = useMemo(() => Math.max(1, ...stats.map((s) => s.repoCount)), [stats]);

  const activeStat = useMemo(
    () => stats.find((s) => s.name === hoveredLang) ?? stats[0] ?? null,
    [stats, hoveredLang]
  );

  const treemapItems = useMemo(() => {
    const items = topForCharts.filter((s) => s.bytesPercent > 0);
    const total = items.reduce((a, b) => a + b.bytesPercent, 0) || 1;
    return items.map((item) => ({
      ...item,
      share: (item.bytesPercent / total) * 100,
    }));
  }, [topForCharts]);

  return (
    <div className="space-y-6">
      {/* Main Multi-Mode Language Panel */}
      <section className="obsidian-card p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.06]">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Ecosistema de Lenguajes ({stats.length} detectados)
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {hasRealBytes
                ? `Analizado sobre ${formatBytes(totalBytes)} de código en los repositorios principales y ${summary.originalCount} proyectos propios.`
                : `Basado en el lenguaje principal de ${summary.originalCount} repositorios originales.`}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Modos de visualización de lenguajes"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#13151A] border border-transparent dark:border-white/[0.06] rounded-lg overflow-x-auto max-w-full"
          >
            {(
              [
                {id: 'treemap', label: 'Treemap'},
                {id: 'donut', label: 'Anillo Donut'},
                {id: 'bars', label: 'Comparativa'},
                {id: 'table', label: 'Tabla'},
              ] as Array<{id: LangMode; label: string}>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-6">
          {stats.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
              No hay lenguajes públicos registrados en este perfil.
            </p>
          ) : mode === 'treemap' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5 min-h-[280px] rounded-lg overflow-hidden">
                {treemapItems.map((item) => {
                  const lightBg = isLightHex(item.color);
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onMouseEnter={() => setHoveredLang(item.name)}
                      onFocus={() => setHoveredLang(item.name)}
                      style={{
                        flexGrow: Math.max(1, Math.round(item.share * 10)),
                        flexBasis: `${Math.max(12, Math.min(55, item.share * 1.4))}%`,
                        backgroundColor: item.color,
                      }}
                      className={`min-h-[86px] p-3.5 text-left rounded-md ring-1 ring-inset ring-black/10 dark:ring-white/15 transition-transform duration-150 hover:brightness-105 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        lightBg ? 'text-zinc-950' : 'text-white'
                      }`}
                    >
                      <span className="font-display font-semibold text-sm truncate">
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs opacity-90">
                        {item.bytesPercent.toFixed(1)}%
                        {item.bytes > 0 ? ` · ${formatBytes(item.bytes)}` : ` · ${item.repoCount} repos`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeStat && (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-slate-600 dark:text-zinc-300 font-mono tabular-nums">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm"
                      style={{backgroundColor: activeStat.color}}
                    />
                    <span className="font-sans font-semibold text-slate-900 dark:text-white">
                      {activeStat.name}
                    </span>
                  </div>
                  <div>
                    {activeStat.bytes > 0 && `${formatBytes(activeStat.bytes)} · `}
                    {activeStat.repoCount} repos · {formatNumber(activeStat.stars)} estrellas · {formatNumber(activeStat.forks)} forks
                  </div>
                </div>
              )}
            </div>
          ) : mode === 'donut' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-5 flex justify-center">
                <svg viewBox="0 0 240 240" className="w-60 h-60">
                  {(() => {
                    const radius = 84;
                    const circumference = 2 * Math.PI * radius;
                    let offset = 0;
                    const totalShare = topForCharts.reduce((a, b) => a + b.bytesPercent, 0) || 1;

                    return topForCharts.map((item) => {
                      const ratio = item.bytesPercent / totalShare;
                      const dash = ratio * circumference;
                      const currentOffset = offset;
                      offset += dash;
                      const isActive = activeStat?.name === item.name;
                      return (
                        <circle
                          key={item.name}
                          cx="120"
                          cy="120"
                          r={radius}
                          fill="none"
                          stroke={item.color}
                          strokeWidth={isActive ? 30 : 24}
                          strokeDasharray={`${dash} ${circumference}`}
                          strokeDashoffset={-currentOffset}
                          transform="rotate(-90 120 120)"
                          onMouseEnter={() => setHoveredLang(item.name)}
                          className="cursor-pointer transition-all duration-150"
                        />
                      );
                    });
                  })()}
                  <text
                    x="120"
                    y="113"
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-white text-base font-display font-bold"
                  >
                    {activeStat?.name ?? 'Total'}
                  </text>
                  <text
                    x="120"
                    y="134"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-zinc-400 text-xs font-mono"
                  >
                    {activeStat ? `${activeStat.bytesPercent.toFixed(1)}%` : ''}
                  </text>
                </svg>
              </div>

              <div className="md:col-span-7 divide-y divide-slate-100 dark:divide-white/[0.06]">
                {topForCharts.map((lang) => (
                  <div
                    key={lang.name}
                    onMouseEnter={() => setHoveredLang(lang.name)}
                    className={`py-2.5 px-2.5 flex items-center justify-between text-xs rounded transition-colors cursor-pointer ${
                      activeStat?.name === lang.name ? 'bg-slate-50 dark:bg-white/[0.04]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{backgroundColor: lang.color}}
                      />
                      <span className="font-medium text-slate-900 dark:text-zinc-100">
                        {lang.name}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-slate-600 dark:text-zinc-300 flex items-center gap-4">
                      <span>{lang.repoCount} repos</span>
                      <span className="w-14 text-right font-semibold">
                        {lang.bytesPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : mode === 'bars' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-zinc-400 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                  % Código / Uso
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
                  Repositorios
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                  Estrellas ganadas
                </span>
              </div>

              {topForCharts.map((lang) => (
                <div key={lang.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900 dark:text-zinc-100">
                      {lang.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                      {lang.bytesPercent.toFixed(1)}% · {lang.repoCount} repos · {formatNumber(lang.stars)} ★
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-slate-100 dark:bg-[#16181D] rounded-full overflow-hidden">
                      <div
                        style={{width: `${Math.max(2, lang.bytesPercent)}%`}}
                        className="h-full bg-emerald-500 rounded-full"
                      />
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-[#16181D] rounded-full overflow-hidden">
                      <div
                        style={{width: `${Math.max(lang.repoCount > 0 ? 2 : 0, (lang.repoCount / maxRepos) * 100)}%`}}
                        className="h-full bg-sky-500 rounded-full"
                      />
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-[#16181D] rounded-full overflow-hidden">
                      <div
                        style={{width: `${Math.max(lang.stars > 0 ? 2 : 0, (lang.stars / maxStars) * 100)}%`}}
                        className="h-full bg-amber-400 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-zinc-400">
                    <th className="py-2.5 pr-4 font-medium">Lenguaje</th>
                    <th className="py-2.5 px-4 font-medium text-right">Volumen</th>
                    <th className="py-2.5 px-4 font-medium text-right">% Uso</th>
                    <th className="py-2.5 px-4 font-medium text-right">Repos</th>
                    <th className="py-2.5 px-4 font-medium text-right">Estrellas</th>
                    <th className="py-2.5 pl-4 font-medium text-right">Forks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {stats.map((lang) => (
                    <tr
                      key={lang.name}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-zinc-100">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{backgroundColor: lang.color}}
                          />
                          {lang.name}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                        {lang.bytes > 0 ? formatBytes(lang.bytes) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                        {lang.bytesPercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                        {lang.repoCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white font-medium">
                        {formatNumber(lang.stars)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                        {formatNumber(lang.forks)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Row 2: Topics & Open Source Licenses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="obsidian-card p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Temas y Tecnologías Frecuentes (Topics)
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-4">
            Etiquetas declaradas en tus repositorios originales
          </p>

          {summary.topTopics.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-zinc-400 py-6">
              Este perfil no tiene topics configurados en sus repositorios.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {summary.topTopics.map((topic) => (
                <div key={topic.name} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-800 dark:text-zinc-200">{topic.name}</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                    {topic.count} {topic.count === 1 ? 'repo' : 'repos'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="obsidian-card p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Licencias de Código Abierto
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-4">
            Distribución legal de tus repositorios públicos
          </p>

          {summary.licenses.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-zinc-400 py-6">
              No se detectaron licencias explícitas en los repositorios.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.licenses.map((lic) => {
                const pct = (lic.count / Math.max(1, summary.originalCount)) * 100;
                return (
                  <div key={lic.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-medium text-slate-800 dark:text-zinc-200">
                        {lic.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                        {lic.count} repos ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#16181D] overflow-hidden">
                      <div
                        style={{width: `${Math.max(4, pct)}%`}}
                        className="h-full bg-sky-500 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
