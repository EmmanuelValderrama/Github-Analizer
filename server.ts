import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import {createServer as createViteServer} from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const GITHUB_API = 'https://api.github.com';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): void {
  if (cache.size > 200) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, {data, expiresAt: Date.now() + CACHE_TTL_MS});
}

const VALID_USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const VALID_REPO_PART = /^[a-zA-Z0-9._-]+$/;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'GitScope-Analytics-WebApp',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) {
    headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(url: string): Promise<{ok: boolean; status: number; data?: T; rateRemaining?: number; rateReset?: number}> {
  const res = await fetch(url, {headers: githubHeaders()});
  const rateRemaining = Number(res.headers.get('x-ratelimit-remaining') ?? -1);
  const rateReset = Number(res.headers.get('x-ratelimit-reset') ?? 0);
  if (!res.ok) {
    return {ok: false, status: res.status, rateRemaining, rateReset};
  }
  const data = (await res.json()) as T;
  return {ok: true, status: res.status, data, rateRemaining, rateReset};
}

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionCalendar {
  year: string;
  totalContributions: number;
  days: ContributionDay[];
}

async function fetchContributionCalendar(username: string, year?: string): Promise<ContributionCalendar> {
  const cleanYear = year && /^\d{4}$/.test(year) ? year : 'last';
  const cacheKey = `contrib:${username.toLowerCase()}:${cleanYear}`;
  const cached = getCached<ContributionCalendar>(cacheKey);
  if (cached) return cached;

  const url =
    cleanYear === 'last'
      ? `https://github.com/users/${encodeURIComponent(username)}/contributions`
      : `https://github.com/users/${encodeURIComponent(username)}/contributions?from=${cleanYear}-01-01&to=${cleanYear}-12-31`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'GitScope-Analytics-WebApp',
      'Accept': 'text/html',
    },
  });

  if (!res.ok) {
    throw new Error(`No se pudieron cargar las contribuciones (${res.status})`);
  }

  const html = await res.text();

  // Map tooltip counts by element id
  const tooltipCounts = new Map<string, number>();
  const tooltipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  let match: RegExpExecArray | null;
  while ((match = tooltipRegex.exec(html)) !== null) {
    const id = match[1];
    const text = match[2].replace(/\s+/g, ' ').trim();
    if (/^No contributions/i.test(text)) {
      tooltipCounts.set(id, 0);
    } else {
      const numMatch = text.match(/([\d,]+)\s+contribution/i);
      if (numMatch) {
        tooltipCounts.set(id, Number(numMatch[1].replace(/,/g, '')) || 0);
      }
    }
  }

  // Extract td cells with data-date
  const days: ContributionDay[] = [];
  const tdRegex = /<td\b([^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*)>/g;
  while ((match = tdRegex.exec(html)) !== null) {
    const attrs = match[1];
    const date = match[2];
    const levelMatch = attrs.match(/data-level="(\d)"/);
    const idMatch = attrs.match(/\bid="([^"]+)"/);
    const dataCountMatch = attrs.match(/data-count="(\d+)"/);

    const levelNum = levelMatch ? Math.min(4, Math.max(0, Number(levelMatch[1]))) : 0;
    const level = levelNum as 0 | 1 | 2 | 3 | 4;

    let count = 0;
    if (idMatch && tooltipCounts.has(idMatch[1])) {
      count = tooltipCounts.get(idMatch[1]) ?? 0;
    } else if (dataCountMatch) {
      count = Number(dataCountMatch[1]) || 0;
    } else if (level > 0) {
      // Fallback approximation if GitHub changes tooltip markup
      count = level * 2;
    }

    days.push({date, count, level});
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  let totalContributions = days.reduce((sum, d) => sum + d.count, 0);
  const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the last year|\d{4})/i);
  if (headingMatch) {
    const parsedTotal = Number(headingMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(parsedTotal) && parsedTotal >= totalContributions) {
      totalContributions = parsedTotal;
    }
  }

  const result: ContributionCalendar = {
    year: cleanYear,
    totalContributions,
    days,
  };

  setCached(cacheKey, result);
  return result;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.get('/api/github/contributions/:username', async (req, res) => {
    const {username} = req.params;
    const year = typeof req.query.year === 'string' ? req.query.year : 'last';

    if (!VALID_USERNAME.test(username)) {
      res.status(400).json({error: 'Nombre de usuario de GitHub inválido.'});
      return;
    }

    try {
      const calendar = await fetchContributionCalendar(username, year);
      res.json(calendar);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error al obtener contribuciones';
      res.status(502).json({error: message});
    }
  });

  app.get('/api/github/analytics/:username', async (req, res) => {
    const {username} = req.params;
    const year = typeof req.query.year === 'string' ? req.query.year : 'last';

    if (!VALID_USERNAME.test(username)) {
      res.status(400).json({error: 'Nombre de usuario de GitHub inválido.'});
      return;
    }

    const cacheKey = `analytics:${username.toLowerCase()}:${year}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      // 1. User profile
      const userRes = await fetchGitHubJson<Record<string, unknown>>(
        `${GITHUB_API}/users/${encodeURIComponent(username)}`
      );

      if (!userRes.ok) {
        if (userRes.status === 404) {
          res.status(404).json({error: `No se encontró el usuario "${username}" en GitHub.`});
          return;
        }
        if (userRes.status === 403 || userRes.status === 429) {
          res.status(429).json({
            error: 'Se alcanzó el límite temporal de peticiones de la API pública de GitHub. Intenta nuevamente en unos minutos.',
            rateReset: userRes.rateReset,
          });
          return;
        }
        res.status(userRes.status).json({error: `GitHub respondió con estado ${userRes.status}.`});
        return;
      }

      const user = userRes.data!;
      const canonicalLogin = String(user.login || username);

      // 2. Parallel fetches: repos (page 1), events (page 1), orgs, contributions
      const [reposPage1, eventsPage1, orgsRes, contributions] = await Promise.all([
        fetchGitHubJson<Array<Record<string, unknown>>>(
          `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/repos?per_page=100&sort=pushed&page=1`
        ),
        fetchGitHubJson<Array<Record<string, unknown>>>(
          `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/events/public?per_page=100&page=1`
        ),
        fetchGitHubJson<Array<Record<string, unknown>>>(
          `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/orgs`
        ),
        fetchContributionCalendar(canonicalLogin, year).catch(() => ({
          year,
          totalContributions: 0,
          days: [],
        })),
      ]);

      const repos: Array<Record<string, unknown>> = reposPage1.ok && reposPage1.data ? [...reposPage1.data] : [];
      const events: Array<Record<string, unknown>> = eventsPage1.ok && eventsPage1.data ? [...eventsPage1.data] : [];

      // Fetch extra pages if needed & rate limit allows
      const remaining = reposPage1.rateRemaining ?? 30;
      const extraPromises: Array<Promise<void>> = [];

      if (repos.length === 100 && remaining > 12) {
        extraPromises.push(
          fetchGitHubJson<Array<Record<string, unknown>>>(
            `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/repos?per_page=100&sort=pushed&page=2`
          ).then((r) => {
            if (r.ok && r.data) repos.push(...r.data);
          })
        );
      }

      if (events.length === 100 && remaining > 12) {
        extraPromises.push(
          fetchGitHubJson<Array<Record<string, unknown>>>(
            `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/events/public?per_page=100&page=2`
          ).then((r) => {
            if (r.ok && r.data) events.push(...r.data);
          })
        );
        extraPromises.push(
          fetchGitHubJson<Array<Record<string, unknown>>>(
            `${GITHUB_API}/users/${encodeURIComponent(canonicalLogin)}/events/public?per_page=100&page=3`
          ).then((r) => {
            if (r.ok && r.data) events.push(...r.data);
          })
        );
      }

      // Search PRs & Issues totals (best effort)
      let totalPRs: number | null = null;
      let totalIssues: number | null = null;
      if (remaining > 8) {
        extraPromises.push(
          fetchGitHubJson<{total_count?: number}>(
            `${GITHUB_API}/search/issues?q=author:${encodeURIComponent(canonicalLogin)}+type:pr&per_page=1`
          ).then((r) => {
            if (r.ok && typeof r.data?.total_count === 'number') totalPRs = r.data.total_count;
          })
        );
        extraPromises.push(
          fetchGitHubJson<{total_count?: number}>(
            `${GITHUB_API}/search/issues?q=author:${encodeURIComponent(canonicalLogin)}+type:issue&per_page=1`
          ).then((r) => {
            if (r.ok && typeof r.data?.total_count === 'number') totalIssues = r.data.total_count;
          })
        );
      }

      await Promise.all(extraPromises);

      // 3. Language bytes for top 8 non-fork repos (best effort within rate limit)
      const languageBytes: Record<string, number> = {};
      const nonForkTopRepos = repos
        .filter((r) => !r.fork)
        .sort((a, b) => Number(b.stargazers_count ?? 0) - Number(a.stargazers_count ?? 0))
        .slice(0, 8);

      if (remaining > 15 && nonForkTopRepos.length > 0) {
        const langResults = await Promise.all(
          nonForkTopRepos.map((repo) =>
            fetchGitHubJson<Record<string, number>>(
              `${GITHUB_API}/repos/${encodeURIComponent(canonicalLogin)}/${encodeURIComponent(String(repo.name))}/languages`
            ).catch(() => ({ok: false, status: 500, data: undefined}))
          )
        );
        for (const lr of langResults) {
          if (lr.ok && lr.data) {
            for (const [lang, bytes] of Object.entries(lr.data)) {
              languageBytes[lang] = (languageBytes[lang] ?? 0) + bytes;
            }
          }
        }
      }

      const payload = {
        user,
        repos,
        events,
        orgs: orgsRes.ok && orgsRes.data ? orgsRes.data : [],
        contributions,
        languageBytes,
        totals: {
          pullRequests: totalPRs,
          issues: totalIssues,
        },
        fetchedAt: new Date().toISOString(),
      };

      setCached(cacheKey, payload);
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error inesperado al consultar GitHub.';
      res.status(500).json({error: message});
    }
  });

  app.get('/api/github/repo/:owner/:repo', async (req, res) => {
    const {owner, repo} = req.params;
    if (!VALID_USERNAME.test(owner) || !VALID_REPO_PART.test(repo)) {
      res.status(400).json({error: 'Repositorio inválido.'});
      return;
    }

    const cacheKey = `repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const [languagesRes, commitsRes, contributorsRes] = await Promise.all([
        fetchGitHubJson<Record<string, number>>(
          `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`
        ),
        fetchGitHubJson<Array<Record<string, unknown>>>(
          `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=12`
        ),
        fetchGitHubJson<Array<Record<string, unknown>>>(
          `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contributors?per_page=8`
        ),
      ]);

      const result = {
        languages: languagesRes.ok && languagesRes.data ? languagesRes.data : {},
        commits: commitsRes.ok && commitsRes.data ? commitsRes.data : [],
        contributors: contributorsRes.ok && contributorsRes.data ? contributorsRes.data : [],
      };

      setCached(cacheKey, result);
      res.json(result);
    } catch {
      res.status(500).json({error: 'No se pudo cargar el detalle del repositorio.'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GitScope server listening on http://localhost:${PORT}`);
  });
}

startServer();
