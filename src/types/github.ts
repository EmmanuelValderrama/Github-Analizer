export interface GitHubUser {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  email: string | null;
  bio: string | null;
  twitter_username: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  homepage: string | null;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  topics?: string[];
  license: {
    key: string;
    name: string;
    spdx_id: string | null;
  } | null;
  default_branch: string;
}

export interface GitHubEvent {
  id: string;
  type: string;
  actor: {
    login: string;
    avatar_url: string;
  };
  repo: {
    id: number;
    name: string;
  };
  payload: {
    action?: string;
    size?: number;
    ref?: string;
    ref_type?: string;
    commits?: Array<{
      sha: string;
      message: string;
    }>;
    pull_request?: {
      title: string;
      number: number;
    };
    issue?: {
      title: string;
      number: number;
    };
  };
  created_at: string;
}

export interface GitHubOrg {
  id: number;
  login: string;
  avatar_url: string;
  description: string | null;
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

export interface GitHubAnalyticsPayload {
  user: GitHubUser;
  repos: GitHubRepo[];
  events: GitHubEvent[];
  orgs: GitHubOrg[];
  contributions: ContributionCalendar;
  languageBytes: Record<string, number>;
  totals: {
    pullRequests: number | null;
    issues: number | null;
  };
  fetchedAt: string;
}

export interface RepoDetailPayload {
  languages: Record<string, number>;
  commits: Array<{
    sha: string;
    html_url: string;
    commit: {
      message: string;
      author: {
        name: string;
        date: string;
      };
    };
  }>;
  contributors: Array<{
    login: string;
    avatar_url: string;
    contributions: number;
    html_url: string;
  }>;
}

export type DashboardView = 'overview' | 'activity' | 'languages' | 'repositories' | 'compare';

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  longestStreakStart: string | null;
  longestStreakEnd: string | null;
  bestDayDate: string | null;
  bestDayCount: number;
  activeDays: number;
  totalDays: number;
  activeRatio: number;
  averagePerActiveDay: number;
  averagePerDay: number;
}

export interface LanguageStat {
  name: string;
  color: string;
  bytes: number;
  bytesPercent: number;
  repoCount: number;
  repoPercent: number;
  stars: number;
  forks: number;
}

export interface RadarAxis {
  label: string;
  value: number; // 0 to 100
  rawLabel: string;
  formulaHint: string;
}
