import {
  ContributionDay,
  GitHubAnalyticsPayload,
  GitHubEvent,
  GitHubRepo,
  LanguageStat,
  RadarAxis,
  StreakStats,
} from '../types/github';

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  Rust: '#DEA584',
  Go: '#00ADD8',
  Java: '#B07219',
  'C++': '#F34B7D',
  C: '#555555',
  'C#': '#178600',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Dart: '#00B4AB',
  HTML: '#E34C26',
  CSS: '#563D7C',
  SCSS: '#C6538C',
  Shell: '#89E051',
  Vue: '#41B883',
  Svelte: '#FF3E00',
  Astro: '#FF5A03',
  SQL: '#E38C00',
  Dockerfile: '#384D54',
  Lua: '#000080',
  Elixir: '#6E4A7E',
  Haskell: '#5E5086',
  Scala: '#C22D40',
  R: '#198CE7',
  Jupyter: '#DA5B0B',
  'Jupyter Notebook': '#DA5B0B',
  MDX: '#FCB32C',
  Nix: '#7E7EFF',
  Zig: '#EC915C',
};

const FALLBACK_PALETTE = [
  '#059669',
  '#0284C7',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
  '#4F46E5',
  '#EA580C',
];

export function getLanguageColor(language: string, index = 0): string {
  return LANGUAGE_COLORS[language] ?? FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-ES').format(value);
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

export function formatDateES(isoOrDate: string): string {
  const normalized = isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function computeStreaks(days: ContributionDay[]): StreakStats {
  if (days.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      longestStreakStart: null,
      longestStreakEnd: null,
      bestDayDate: null,
      bestDayCount: 0,
      activeDays: 0,
      totalDays: 0,
      activeRatio: 0,
      averagePerActiveDay: 0,
      averagePerDay: 0,
    };
  }

  let longestStreak = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;
  let run = 0;
  let runStart: string | null = null;

  let bestDayDate: string | null = null;
  let bestDayCount = 0;
  let activeDays = 0;
  let total = 0;

  for (const day of days) {
    total += day.count;
    if (day.count > 0) {
      activeDays += 1;
      if (run === 0) runStart = day.date;
      run += 1;
      if (run >= longestStreak) {
        longestStreak = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
      if (day.count > bestDayCount) {
        bestDayCount = day.count;
        bestDayDate = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  // Current streak: check from the end, allowing today to be 0 if yesterday had activity
  let currentStreak = 0;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].count > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  const totalDays = days.length;
  return {
    currentStreak,
    longestStreak,
    longestStreakStart: longestStart,
    longestStreakEnd: longestEnd,
    bestDayDate,
    bestDayCount,
    activeDays,
    totalDays,
    activeRatio: totalDays > 0 ? (activeDays / totalDays) * 100 : 0,
    averagePerActiveDay: activeDays > 0 ? total / activeDays : 0,
    averagePerDay: totalDays > 0 ? total / totalDays : 0,
  };
}

const MONTH_NAMES_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const WEEKDAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export interface MonthlyBucket {
  key: string;
  label: string;
  count: number;
  cumulative: number;
  activeDays: number;
}

export function computeMonthlyContributions(days: ContributionDay[]): MonthlyBucket[] {
  const map = new Map<string, {label: string; count: number; activeDays: number}>();
  for (const day of days) {
    const [year, month] = day.date.split('-');
    const key = `${year}-${month}`;
    const monthIndex = Math.max(0, Math.min(11, Number(month) - 1));
    const label = `${MONTH_NAMES_ES[monthIndex]} ${year.slice(2)}`;
    const prev = map.get(key) ?? {label, count: 0, activeDays: 0};
    prev.count += day.count;
    if (day.count > 0) prev.activeDays += 1;
    map.set(key, prev);
  }

  let cumulative = 0;
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, val]) => {
      cumulative += val.count;
      return {
        key,
        label: val.label,
        count: val.count,
        cumulative,
        activeDays: val.activeDays,
      };
    });
}

export interface WeekdayBucket {
  dayIndex: number; // 0=Mon..6=Sun for ordered display
  label: string;
  count: number;
  percent: number;
}

export function computeWeekdayContributions(days: ContributionDay[]): WeekdayBucket[] {
  const totals = [0, 0, 0, 0, 0, 0, 0]; // 0=Sun..6=Sat
  for (const day of days) {
    const d = new Date(`${day.date}T12:00:00`);
    if (!Number.isNaN(d.getTime())) {
      totals[d.getDay()] += day.count;
    }
  }
  const grandTotal = totals.reduce((a, b) => a + b, 0) || 1;
  // Order Mon (1) .. Sun (0)
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((jsDay, idx) => ({
    dayIndex: idx,
    label: WEEKDAY_NAMES_ES[jsDay],
    count: totals[jsDay],
    percent: (totals[jsDay] / grandTotal) * 100,
  }));
}

export interface HourlyActivity {
  hour: number;
  label: string;
  count: number;
}

export function formatHour12h(hour: number, compact = false): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h >= 12 ? (compact ? 'p' : ' PM') : (compact ? 'a' : ' AM');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${period}`;
}

export function formatHourTime12h(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${period}`;
}

export function formatHourRange12h(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${period} – ${h12}:59 ${period}`;
}

export function computeHourlyAndPunchcard(events: GitHubEvent[]): {
  hourly: HourlyActivity[];
  punchcard: number[][]; // [7 days Mon..Sun][24 hours]
  peakHour: number;
  chronotype: string;
  weekendShare: number;
} {
  const hourlyCounts = new Array<number>(24).fill(0);
  const punchcard = Array.from({length: 7}, () => new Array<number>(24).fill(0));
  let weekendEvents = 0;

  for (const ev of events) {
    const d = new Date(ev.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const hour = d.getHours();
    const jsDay = d.getDay(); // 0=Sun..6=Sat
    const monIdx = jsDay === 0 ? 6 : jsDay - 1;
    const weight = ev.type === 'PushEvent' ? Math.max(1, ev.payload?.commits?.length ?? ev.payload?.size ?? 1) : 1;

    hourlyCounts[hour] += weight;
    punchcard[monIdx][hour] += weight;
    if (jsDay === 0 || jsDay === 6) weekendEvents += weight;
  }

  const totalWeight = hourlyCounts.reduce((a, b) => a + b, 0);
  let peakHour = 0;
  for (let h = 1; h < 24; h++) {
    if (hourlyCounts[h] > hourlyCounts[peakHour]) peakHour = h;
  }

  let morning = 0;
  let afternoon = 0;
  let night = 0;
  for (let h = 0; h < 24; h++) {
    if (h >= 6 && h < 12) morning += hourlyCounts[h];
    else if (h >= 12 && h < 19) afternoon += hourlyCounts[h];
    else night += hourlyCounts[h];
  }

  let chronotype = 'Equilibrado';
  if (totalWeight > 0) {
    if (night >= morning && night >= afternoon) chronotype = 'Nocturno (7:00 PM – 5:59 AM)';
    else if (morning >= afternoon && morning >= night) chronotype = 'Madrugador (6:00 AM – 11:59 AM)';
    else chronotype = 'Vespertino / Laboral (12:00 PM – 6:59 PM)';
  }

  const hourly = hourlyCounts.map((count, hour) => ({
    hour,
    label: formatHour12h(hour),
    count,
  }));

  return {
    hourly,
    punchcard,
    peakHour,
    chronotype,
    weekendShare: totalWeight > 0 ? (weekendEvents / totalWeight) * 100 : 0,
  };
}

export interface EventTypeBreakdown {
  type: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

const EVENT_LABELS: Record<string, {label: string; color: string}> = {
  PushEvent: {label: 'Commits (Push)', color: '#059669'},
  PullRequestEvent: {label: 'Pull Requests', color: '#0284C7'},
  IssuesEvent: {label: 'Issues', color: '#D97706'},
  IssueCommentEvent: {label: 'Comentarios en Issues', color: '#7C3AED'},
  PullRequestReviewEvent: {label: 'Revisiones de PR', color: '#0D9488'},
  PullRequestReviewCommentEvent: {label: 'Comentarios de Código', color: '#4F46E5'},
  CreateEvent: {label: 'Ramas / Tags Creados', color: '#16A34A'},
  WatchEvent: {label: 'Estrellas Dadas', color: '#EAB308'},
  ForkEvent: {label: 'Forks Realizados', color: '#EC4899'},
  ReleaseEvent: {label: 'Publicaciones (Releases)', color: '#EA580C'},
  DeleteEvent: {label: 'Ramas Eliminadas', color: '#64748B'},
};

export function computeEventBreakdown(events: GitHubEvent[]): EventTypeBreakdown[] {
  const counts = new Map<string, number>();
  for (const ev of events) {
    counts.set(ev.type, (counts.get(ev.type) ?? 0) + 1);
  }
  const total = events.length || 1;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type, count], idx) => {
      const meta = EVENT_LABELS[type];
      return {
        type,
        label: meta?.label ?? type.replace(/Event$/, ''),
        count,
        percent: (count / total) * 100,
        color: meta?.color ?? FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
      };
    });
}

export function computeLanguageStats(
  repos: GitHubRepo[],
  languageBytes: Record<string, number>
): LanguageStat[] {
  const repoStats = new Map<string, {count: number; stars: number; forks: number}>();
  const nonForkRepos = repos.filter((r) => !r.fork);
  const sourceRepos = nonForkRepos.length > 0 ? nonForkRepos : repos;

  for (const r of sourceRepos) {
    if (!r.language) continue;
    const prev = repoStats.get(r.language) ?? {count: 0, stars: 0, forks: 0};
    prev.count += 1;
    prev.stars += r.stargazers_count;
    prev.forks += r.forks_count;
    repoStats.set(r.language, prev);
  }

  const allLangNames = new Set<string>([
    ...Object.keys(languageBytes),
    ...Array.from(repoStats.keys()),
  ]);

  const totalBytes = Object.values(languageBytes).reduce((a, b) => a + b, 0);
  const totalReposWithLang = Array.from(repoStats.values()).reduce((a, b) => a + b.count, 0) || 1;

  const list: LanguageStat[] = Array.from(allLangNames).map((name, idx) => {
    const bytes = languageBytes[name] ?? 0;
    const rs = repoStats.get(name) ?? {count: 0, stars: 0, forks: 0};
    return {
      name,
      color: getLanguageColor(name, idx),
      bytes,
      bytesPercent: totalBytes > 0 ? (bytes / totalBytes) * 100 : (rs.count / totalReposWithLang) * 100,
      repoCount: rs.count,
      repoPercent: (rs.count / totalReposWithLang) * 100,
      stars: rs.stars,
      forks: rs.forks,
    };
  });

  // Sort primarily by bytes if available, else by repoCount & stars
  return list.sort((a, b) => {
    if (totalBytes > 0 && b.bytes !== a.bytes) return b.bytes - a.bytes;
    if (b.repoCount !== a.repoCount) return b.repoCount - a.repoCount;
    return b.stars - a.stars;
  });
}

export function computeRepoSummary(repos: GitHubRepo[]) {
  const originalRepos = repos.filter((r) => !r.fork);
  const forkRepos = repos.filter((r) => r.fork);
  const archivedRepos = repos.filter((r) => r.archived);
  const totalStars = repos.reduce((sum, r) => sum + r.stargazers_count, 0);
  const totalForks = repos.reduce((sum, r) => sum + r.forks_count, 0);
  const totalOpenIssues = repos.reduce((sum, r) => sum + r.open_issues_count, 0);
  const totalSizeKB = repos.reduce((sum, r) => sum + r.size, 0);

  const topicMap = new Map<string, number>();
  const licenseMap = new Map<string, number>();

  for (const r of originalRepos) {
    if (Array.isArray(r.topics)) {
      for (const topic of r.topics) {
        topicMap.set(topic, (topicMap.get(topic) ?? 0) + 1);
      }
    }
    const lic = r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : r.license?.name;
    if (lic) {
      licenseMap.set(lic, (licenseMap.get(lic) ?? 0) + 1);
    }
  }

  const topTopics = Array.from(topicMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name, count]) => ({name, count}));

  const licenses = Array.from(licenseMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({name, count}));

  return {
    totalReposAnalyzed: repos.length,
    originalCount: originalRepos.length,
    forkCount: forkRepos.length,
    archivedCount: archivedRepos.length,
    totalStars,
    totalForks,
    totalOpenIssues,
    totalSizeKB,
    avgStarsPerOriginal: originalRepos.length > 0 ? totalStars / originalRepos.length : 0,
    topTopics,
    licenses,
  };
}

export function computeRadarAxes(data: GitHubAnalyticsPayload): RadarAxis[] {
  const streaks = computeStreaks(data.contributions.days);
  const repoSummary = computeRepoSummary(data.repos);
  const langStats = computeLanguageStats(data.repos, data.languageBytes);

  const prPlusIssues =
    (data.totals.pullRequests ?? 0) + (data.totals.issues ?? 0);

  // Transparent log-scaled normalization against realistic GitHub benchmarks
  const norm = (val: number, maxRef: number) =>
    Math.min(100, Math.round((Math.log1p(val) / Math.log1p(maxRef)) * 100));

  const consistencyScore = Math.min(100, Math.round(streaks.activeRatio * 1.15));
  const impactScore = norm(repoSummary.totalStars + data.user.followers * 0.5, 5000);
  const creationScore = norm(repoSummary.originalCount, 120);
  const collabScore =
    prPlusIssues > 0
      ? norm(prPlusIssues, 400)
      : norm(data.events.filter((e) => e.type.includes('PullRequest') || e.type.includes('Issue')).length, 60);
  const diversityScore = Math.min(100, Math.round((langStats.length / 12) * 100));

  return [
    {
      label: 'Consistencia',
      value: consistencyScore,
      rawLabel: `${streaks.activeRatio.toFixed(0)}% días activos`,
      formulaHint: 'Porcentaje de días con al menos 1 contribución en el período',
    },
    {
      label: 'Impacto',
      value: impactScore,
      rawLabel: `${formatCompactNumber(repoSummary.totalStars)} estrellas`,
      formulaHint: 'Basado en estrellas acumuladas y seguidores',
    },
    {
      label: 'Creación',
      value: creationScore,
      rawLabel: `${repoSummary.originalCount} repos propios`,
      formulaHint: 'Cantidad de repositorios originales no bifurcados',
    },
    {
      label: 'Colaboración',
      value: collabScore,
      rawLabel: prPlusIssues > 0 ? `${formatCompactNumber(prPlusIssues)} PRs/Issues` : `${data.events.length} eventos`,
      formulaHint: 'Pull Requests e Issues creados en GitHub',
    },
    {
      label: 'Diversidad',
      value: diversityScore,
      rawLabel: `${langStats.length} lenguajes`,
      formulaHint: 'Variedad de lenguajes detectados en proyectos',
    },
  ];
}

export function downloadJSONReport(data: GitHubAnalyticsPayload): void {
  const streaks = computeStreaks(data.contributions.days);
  const repoSummary = computeRepoSummary(data.repos);
  const languages = computeLanguageStats(data.repos, data.languageBytes);
  const snapshot = {
    exportedAt: new Date().toISOString(),
    username: data.user.login,
    profile: {
      name: data.user.name,
      followers: data.user.followers,
      following: data.user.following,
      publicRepos: data.user.public_repos,
      createdAt: data.user.created_at,
    },
    contributions: {
      year: data.contributions.year,
      total: data.contributions.totalContributions,
      streaks,
    },
    repositoriesSummary: repoSummary,
    languages,
    totals: data.totals,
  };

  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `github-stats-${data.user.login}-${data.contributions.year}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadReposCSV(username: string, repos: GitHubRepo[]): void {
  const header = ['Nombre', 'Lenguaje', 'Estrellas', 'Forks', 'Issues Abiertos', 'Tamaño (KB)', 'Es Fork', 'Archivado', 'Último Push', 'URL'];
  const rows = repos.map((r) => [
    `"${r.name.replace(/"/g, '""')}"`,
    `"${r.language ?? ''}"`,
    r.stargazers_count,
    r.forks_count,
    r.open_issues_count,
    r.size,
    r.fork ? 'Sí' : 'No',
    r.archived ? 'Sí' : 'No',
    r.pushed_at,
    r.html_url,
  ]);
  const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `github-repos-${username}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
