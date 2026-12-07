import {useEffect, useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Download,
  GitFork,
  LayoutGrid,
  Search,
  Star,
  Table as TableIcon,
  X,
} from 'lucide-react';
import {GitHubAnalyticsPayload, GitHubRepo, RepoDetailPayload} from '../types/github';
import {
  downloadReposCSV,
  formatBytes,
  formatDateES,
  formatNumber,
  getLanguageColor,
} from '../utils/analytics';

interface RepoExplorerProps {
  data: GitHubAnalyticsPayload;
}

type SortKey = 'stars' | 'forks' | 'updated' | 'size' | 'issues';
type ViewMode = 'table' | 'grid';

export function RepoExplorer({data}: RepoExplorerProps) {
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState('ALL');
  const [includeForks, setIncludeForks] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('stars');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [hoveredRepo, setHoveredRepo] = useState<GitHubRepo | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [repoDetail, setRepoDetail] = useState<RepoDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const r of data.repos) {
      if (r.language) set.add(r.language);
    }
    return Array.from(set).sort();
  }, [data.repos]);

  const filteredRepos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.repos
      .filter((r) => {
        if (!includeForks && r.fork) return false;
        if (langFilter !== 'ALL' && r.language !== langFilter) return false;
        if (q) {
          const hay = `${r.name} ${r.description ?? ''} ${(r.topics ?? []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'forks':
            return b.forks_count - a.forks_count;
          case 'updated':
            return b.pushed_at.localeCompare(a.pushed_at);
          case 'size':
            return b.size - a.size;
          case 'issues':
            return b.open_issues_count - a.open_issues_count;
          case 'stars':
          default:
            return b.stargazers_count - a.stargazers_count;
        }
      });
  }, [data.repos, includeForks, langFilter, search, sortBy]);

  const scatterData = useMemo(() => {
    const sample = filteredRepos.slice(0, 60);
    const maxStars = Math.max(1, ...sample.map((r) => r.stargazers_count));
    const maxForks = Math.max(1, ...sample.map((r) => r.forks_count));
    const maxSize = Math.max(1, ...sample.map((r) => r.size));

    return sample.map((repo) => {
      const xRatio = Math.log1p(repo.forks_count) / Math.log1p(maxForks);
      const yRatio = Math.log1p(repo.stargazers_count) / Math.log1p(maxStars);
      const rRatio = Math.sqrt(repo.size / maxSize);
      return {
        repo,
        x: 56 + xRatio * 670,
        y: 195 - yRatio * 165,
        radius: Math.max(4.5, Math.min(16, 4.5 + rRatio * 11)),
        color: repo.language ? getLanguageColor(repo.language) : '#71717A',
      };
    });
  }, [filteredRepos]);

  const hoveredPoint = useMemo(
    () => scatterData.find((p) => p.repo.id === hoveredRepo?.id) ?? null,
    [scatterData, hoveredRepo]
  );

  useEffect(() => {
    if (!selectedRepo) {
      setRepoDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    const [owner, name] = selectedRepo.full_name.split('/');
    fetch(`/api/github/repo/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Error'))))
      .then((json: RepoDetailPayload) => {
        if (!cancelled) setRepoDetail(json);
      })
      .catch(() => {
        if (!cancelled) setRepoDetail({languages: {}, commits: [], contributors: []});
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRepo]);

  return (
    <div className="space-y-6">
      {/* Scatter Plot */}
      <section className="obsidian-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Mapa de Dispersión: Forks vs. Estrellas
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Escala logarítmica · El tamaño de cada burbuja representa el tamaño del código en KB · Haz clic para inspeccionar
            </p>
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-300">
            {hoveredRepo ? (
              <span>
                <strong className="text-slate-900 dark:text-white">{hoveredRepo.name}</strong> ·{' '}
                {formatNumber(hoveredRepo.stargazers_count)} ★ · {formatNumber(hoveredRepo.forks_count)} forks ·{' '}
                {formatBytes(hoveredRepo.size * 1024)}
              </span>
            ) : (
              <span>Mostrando {scatterData.length} repositorios</span>
            )}
          </div>
        </div>

        {scatterData.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
            No hay repositorios que coincidan con los filtros actuales.
          </div>
        ) : (
          <svg viewBox="0 0 760 230" className="w-full h-56 overflow-visible">
            <line
              x1="56"
              y1="20"
              x2="56"
              y2="195"
              className="stroke-slate-200 dark:stroke-white/[0.1]"
            />
            <line
              x1="56"
              y1="195"
              x2="735"
              y2="195"
              className="stroke-slate-200 dark:stroke-white/[0.1]"
            />
            <text
              x="395"
              y="220"
              textAnchor="middle"
              className="fill-slate-400 dark:fill-zinc-500 text-[11px]"
            >
              Forks (escala logarítmica)
            </text>
            <text
              x="16"
              y="108"
              textAnchor="middle"
              transform="rotate(-90 16 108)"
              className="fill-slate-400 dark:fill-zinc-500 text-[11px]"
            >
              Estrellas (log)
            </text>

            {[0.25, 0.5, 0.75].map((r) => (
              <line
                key={r}
                x1="56"
                y1={195 - r * 165}
                x2="735"
                y2={195 - r * 165}
                className="stroke-slate-100 dark:stroke-white/[0.05]"
                strokeDasharray="3 3"
              />
            ))}

            {hoveredPoint && (
              <>
                <line
                  x1={hoveredPoint.x}
                  y1="20"
                  x2={hoveredPoint.x}
                  y2="195"
                  className="stroke-emerald-500/40"
                  strokeDasharray="3 3"
                />
                <line
                  x1="56"
                  y1={hoveredPoint.y}
                  x2="735"
                  y2={hoveredPoint.y}
                  className="stroke-emerald-500/40"
                  strokeDasharray="3 3"
                />
              </>
            )}

            {scatterData.map((pt) => {
              const isHover = hoveredRepo?.id === pt.repo.id;
              return (
                <circle
                  key={pt.repo.id}
                  cx={pt.x}
                  cy={pt.y}
                  r={isHover ? pt.radius + 3 : pt.radius}
                  fill={pt.color}
                  fillOpacity={isHover ? 1 : 0.78}
                  stroke={isHover ? '#FFFFFF' : '#0B0C0E'}
                  strokeWidth={isHover ? 2 : 1}
                  onMouseEnter={() => setHoveredRepo(pt.repo)}
                  onMouseLeave={() => setHoveredRepo(null)}
                  onClick={() => setSelectedRepo(pt.repo)}
                  className="cursor-pointer transition-all duration-100"
                />
              );
            })}
          </svg>
        )}
      </section>

      {/* Filter Toolbar + Table/Grid */}
      <section className="obsidian-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-60">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar repositorios..."
                aria-label="Filtrar repositorios"
                className="w-full h-9 pl-9 pr-3 text-xs rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              aria-label="Filtrar por lenguaje"
              className="h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-zinc-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">Todos los lenguajes</option>
              {availableLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Ordenar repositorios"
              className="h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-zinc-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="stars">Ordenar: Más estrellas</option>
              <option value="forks">Ordenar: Más forks</option>
              <option value="updated">Ordenar: Último push</option>
              <option value="size">Ordenar: Mayor tamaño</option>
              <option value="issues">Ordenar: Issues abiertos</option>
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeForks}
                onChange={(e) => setIncludeForks(e.target.checked)}
                className="rounded border-slate-300 dark:border-zinc-700 bg-transparent text-emerald-500 focus:ring-emerald-500"
              />
              Incluir forks
            </label>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => downloadReposCSV(data.user.login, filteredRepos)}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#13151A] border border-transparent dark:border-white/[0.06] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Vista de tabla"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <TableIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Vista de cuadrícula"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {filteredRepos.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500 dark:text-zinc-400">
            No se encontraron repositorios con estos filtros.
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto custom-scrollbar pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-zinc-400">
                  <th className="py-3 pr-4 font-medium">Repositorio</th>
                  <th className="py-3 px-4 font-medium">Lenguaje</th>
                  <th className="py-3 px-4 font-medium text-right">Estrellas</th>
                  <th className="py-3 px-4 font-medium text-right">Forks</th>
                  <th className="py-3 px-4 font-medium text-right">Issues</th>
                  <th className="py-3 px-4 font-medium text-right">Tamaño</th>
                  <th className="py-3 pl-4 font-medium text-right">Último Push</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {filteredRepos.map((repo) => (
                  <tr
                    key={repo.id}
                    onClick={() => setSelectedRepo(repo)}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3 pr-4 max-w-xs">
                      <div className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {repo.name}
                        {repo.fork && (
                          <span className="ml-2 font-normal text-slate-400 dark:text-zinc-500">
                            (fork)
                          </span>
                        )}
                        {repo.archived && (
                          <span className="ml-2 font-normal text-amber-600 dark:text-amber-400">
                            (archivado)
                          </span>
                        )}
                      </div>
                      {repo.description && (
                        <p className="text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {repo.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-zinc-300">
                      {repo.language || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white font-medium">
                      {formatNumber(repo.stargazers_count)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                      {formatNumber(repo.forks_count)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                      {formatNumber(repo.open_issues_count)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                      {formatBytes(repo.size * 1024)}
                    </td>
                    <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateES(repo.pushed_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-5">
            {filteredRepos.map((repo) => (
              <button
                key={repo.id}
                type="button"
                onClick={() => setSelectedRepo(repo)}
                className="text-left p-5 rounded-xl border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.18] bg-slate-50/50 dark:bg-[#07080A] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {repo.name}
                    </h3>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {repo.description || 'Sin descripción disponible.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-zinc-300 font-mono tabular-nums">
                  {repo.language && (
                    <span className="font-sans font-medium">{repo.language}</span>
                  )}
                  {repo.language && <span aria-hidden="true" className="text-slate-300 dark:text-zinc-700">·</span>}
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    {formatNumber(repo.stargazers_count)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-zinc-700">·</span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" aria-hidden="true" />
                    {formatNumber(repo.forks_count)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-zinc-700">·</span>
                  <span>{formatBytes(repo.size * 1024)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Repository Inspector Drawer */}
      {selectedRepo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detalles de ${selectedRepo.name}`}
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
          onClick={() => setSelectedRepo(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#0B0C0E] border-l border-slate-200 dark:border-white/[0.1] h-full overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
                  {selectedRepo.name}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
                  {selectedRepo.full_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRepo(null)}
                aria-label="Cerrar panel"
                className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedRepo.description && (
              <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
                {selectedRepo.description}
              </p>
            )}

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100 dark:border-white/[0.06] text-xs">
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Estrellas</span>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatNumber(selectedRepo.stargazers_count)}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Forks</span>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatNumber(selectedRepo.forks_count)}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Tamaño</span>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatBytes(selectedRepo.size * 1024)}
                </p>
              </div>
            </div>

            {detailLoading ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-4 bg-slate-200 dark:bg-zinc-900 rounded w-1/3" />
                <div className="h-3 bg-slate-200 dark:bg-zinc-900 rounded w-full" />
                <div className="h-3 bg-slate-200 dark:bg-zinc-900 rounded w-5/6" />
              </div>
            ) : (
              repoDetail && (
                <>
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                      Desglose de Código
                    </h4>
                    {Object.keys(repoDetail.languages).length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Sin datos detallados de lenguajes.
                      </p>
                    ) : (
                      (() => {
                        const total = Object.values(repoDetail.languages).reduce((a, b) => a + b, 0) || 1;
                        const entries = Object.entries(repoDetail.languages).sort((a, b) => b[1] - a[1]);
                        return (
                          <div className="space-y-2.5">
                            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-[#16181D]">
                              {entries.map(([lang, bytes]) => (
                                <div
                                  key={lang}
                                  style={{
                                    width: `${(bytes / total) * 100}%`,
                                    backgroundColor: getLanguageColor(lang),
                                  }}
                                />
                              ))}
                            </div>
                            <div className="space-y-1 text-xs">
                              {entries.map(([lang, bytes]) => (
                                <div key={lang} className="flex items-center justify-between">
                                  <span className="inline-flex items-center gap-2 text-slate-700 dark:text-zinc-300">
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{backgroundColor: getLanguageColor(lang)}}
                                    />
                                    {lang}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                                    {((bytes / total) * 100).toFixed(1)}% · {formatBytes(bytes)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>

                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                      Commits Recientes
                    </h4>
                    {repoDetail.commits.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        No hay commits recientes disponibles.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                        {repoDetail.commits.slice(0, 8).map((c) => (
                          <div key={c.sha} className="py-2.5">
                            <a
                              href={c.html_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-slate-800 dark:text-zinc-200 hover:text-emerald-700 dark:hover:text-emerald-400 block truncate"
                            >
                              {c.commit.message.split('\n')[0]}
                            </a>
                            <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 block">
                              {c.sha.slice(0, 7)} · {c.commit.author.name} · {formatDateES(c.commit.author.date)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-3">
              <a
                href={selectedRepo.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center py-2.5 px-4 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 transition-colors"
              >
                Ver Repositorio en GitHub
              </a>
              {selectedRepo.homepage && (
                <a
                  href={selectedRepo.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  Sitio Web
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
