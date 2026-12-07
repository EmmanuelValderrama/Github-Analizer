import {useMemo, useState} from 'react';
import {ExternalLink, Star, GitFork} from 'lucide-react';
import {DashboardView, GitHubAnalyticsPayload} from '../types/github';
import {
  computeLanguageStats,
  computeRadarAxes,
  computeRepoSummary,
  formatCompactNumber,
  formatDateES,
  formatNumber,
} from '../utils/analytics';
import {ContributionCharts} from './charts/ContributionCharts';
import {RadarChart} from './charts/RadarChart';

interface OverviewViewProps {
  data: GitHubAnalyticsPayload;
  onNavigate: (view: DashboardView) => void;
}

export function OverviewView({data, onNavigate}: OverviewViewProps) {
  const [imgError, setImgError] = useState(false);

  const repoSummary = useMemo(() => computeRepoSummary(data.repos), [data.repos]);
  const radarAxes = useMemo(() => computeRadarAxes(data), [data]);
  const topLanguages = useMemo(
    () => computeLanguageStats(data.repos, data.languageBytes).slice(0, 6),
    [data.repos, data.languageBytes]
  );

  const topRepos = useMemo(
    () =>
      [...data.repos]
        .filter((r) => !r.fork)
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 5),
    [data.repos]
  );

  const accountYears = useMemo(() => {
    const created = new Date(data.user.created_at);
    const diff = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    return Math.max(0.1, diff).toFixed(1);
  }, [data.user.created_at]);

  const followerRatio =
    data.user.following > 0
      ? (data.user.followers / data.user.following).toFixed(1)
      : String(data.user.followers);

  const originalShare =
    repoSummary.totalReposAnalyzed > 0
      ? Math.round((repoSummary.originalCount / repoSummary.totalReposAnalyzed) * 100)
      : 100;

  const initials = (data.user.name || data.user.login)
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="space-y-6">
      {/* Profile Summary Header + 4-Column KPI Strip */}
      <section className="obsidian-card p-6 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-start sm:items-center gap-5 min-w-0">
            {!imgError && data.user.avatar_url ? (
              <img
                src={data.user.avatar_url}
                alt={`Avatar de ${data.user.login}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-white/15 shrink-0 bg-slate-100 dark:bg-zinc-900"
              />
            ) : (
              <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl ring-1 ring-slate-200 dark:ring-white/15 bg-slate-100 dark:bg-zinc-900 flex items-center justify-center font-display text-xl font-bold text-slate-700 dark:text-zinc-200 shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {data.user.name || data.user.login}
                </h1>
                <span className="font-mono text-sm text-slate-500 dark:text-emerald-400/90">
                  @{data.user.login}
                </span>
              </div>

              {data.user.bio && (
                <p className="text-sm text-slate-600 dark:text-zinc-300 mt-1.5 max-w-3xl leading-relaxed">
                  {data.user.bio}
                </p>
              )}

              {/* Clean unboxed metadata separated by middot */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-zinc-400 mt-2.5">
                {data.user.company && <span>{data.user.company}</span>}
                {data.user.company && data.user.location && <span aria-hidden="true">·</span>}
                {data.user.location && <span>{data.user.location}</span>}
                {(data.user.company || data.user.location) && <span aria-hidden="true">·</span>}
                <span>Miembro desde {formatDateES(data.user.created_at)} ({accountYears} años)</span>
                {data.orgs.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span>
                        {data.orgs.length} {data.orgs.length === 1 ? 'org' : 'orgs'}:
                      </span>
                      <span className="inline-flex items-center -space-x-1">
                        {data.orgs.slice(0, 4).map((org) => (
                          <img
                            key={org.id}
                            src={org.avatar_url}
                            alt={org.login}
                            title={org.login}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full ring-1 ring-white dark:ring-[#0B0C0E] bg-zinc-800"
                          />
                        ))}
                      </span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <a
            href={data.user.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.03] text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
          >
            <span>Abrir en GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* 4-column KPI Strip with subtle vertical hairlines */}
        <div className="pt-6 grid grid-cols-2 lg:grid-cols-4 gap-y-6 lg:gap-y-0 lg:divide-x lg:divide-slate-100 dark:lg:divide-white/[0.06]">
          <div className="lg:pr-6">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Estrellas Recibidas
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white mt-1.5">
              {formatNumber(repoSummary.totalStars)}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 font-mono tabular-nums">
              {repoSummary.avgStarsPerOriginal.toFixed(1)} promedio / repo propio
            </p>
          </div>

          <div className="lg:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Repositorios Públicos
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white mt-1.5">
              {formatNumber(data.user.public_repos)}
            </p>
            <div className="mt-2 space-y-1">
              <div className="h-1 w-full max-w-[160px] rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  style={{width: `${originalShare}%`}}
                  className="h-full bg-emerald-500 rounded-full"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                {repoSummary.originalCount} propios ({originalShare}%) · {repoSummary.forkCount} forks
              </p>
            </div>
          </div>

          <div className="lg:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Seguidores
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white mt-1.5">
              {formatNumber(data.user.followers)}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 font-mono tabular-nums">
              {formatNumber(data.user.following)} siguiendo · ratio {followerRatio}x
            </p>
          </div>

          <div className="lg:pl-6">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              PRs e Issues Totales
            </p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white mt-1.5">
              {data.totals.pullRequests !== null && data.totals.issues !== null
                ? formatNumber(data.totals.pullRequests + data.totals.issues)
                : formatNumber(repoSummary.totalForks)}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 font-mono tabular-nums">
              {data.totals.pullRequests !== null && data.totals.issues !== null
                ? `${formatCompactNumber(data.totals.pullRequests)} PRs · ${formatCompactNumber(data.totals.issues)} Issues`
                : `${formatNumber(repoSummary.totalForks)} forks totales recibidos`}
            </p>
          </div>
        </div>
      </section>

      {/* Main Contribution Heatmap / Monthly / Cumulative Chart */}
      <ContributionCharts
        days={data.contributions.days}
        totalContributions={data.contributions.totalContributions}
        yearLabel={data.contributions.year}
      />

      {/* Secondary 2-Column Analytical Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 5-Axis Developer DNA Radar */}
        <section className="lg:col-span-5 obsidian-card p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Perfil Multidimensional
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-4">
              Equilibrio normalizado entre consistencia, impacto, creación, colaboración y diversidad técnica.
            </p>
            <RadarChart axes={radarAxes} primaryName={data.user.login} />
          </div>
        </section>

        {/* Right: Top Languages Bar + Top 5 Repositories */}
        <section className="lg:col-span-7 obsidian-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Distribución de Lenguajes
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Proporción de código y repositorios principales
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('languages')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver desglose completo
              </button>
            </div>

            {topLanguages.length > 0 ? (
              <>
                <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-zinc-900 gap-0.5 p-0.5">
                  {topLanguages.map((lang) => (
                    <div
                      key={lang.name}
                      style={{
                        width: `${Math.max(2, lang.bytesPercent)}%`,
                        backgroundColor: lang.color,
                      }}
                      className="rounded-full"
                      title={`${lang.name}: ${lang.bytesPercent.toFixed(1)}%`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3.5 text-xs text-slate-600 dark:text-zinc-300">
                  {topLanguages.map((lang) => (
                    <span key={lang.name} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{backgroundColor: lang.color}}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{lang.name}</span>
                      <span className="font-mono tabular-nums text-slate-400 dark:text-zinc-500">
                        {lang.bytesPercent.toFixed(1)}%
                      </span>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-2">
                No se detectaron lenguajes en repositorios públicos.
              </p>
            )}
          </div>

          {/* Top 5 Repos */}
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/[0.06]">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Repositorios con Mayor Impacto
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('repositories')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explorar todos ({data.repos.length})
              </button>
            </div>

            {topRepos.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-4">
                Este perfil aún no tiene repositorios originales públicos.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {topRepos.map((repo) => (
                  <div
                    key={repo.id}
                    className="py-3 flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0">
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-slate-900 dark:text-zinc-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors truncate block"
                      >
                        {repo.name}
                      </a>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {repo.description || 'Sin descripción'}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                      {repo.language && (
                        <span className="hidden sm:inline text-slate-500 dark:text-zinc-500 font-sans">
                          {repo.language}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1" title="Estrellas">
                        <Star className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                        {formatNumber(repo.stargazers_count)}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Forks">
                        <GitFork className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" aria-hidden="true" />
                        {formatNumber(repo.forks_count)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
