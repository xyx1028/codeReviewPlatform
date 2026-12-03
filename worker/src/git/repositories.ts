/**
 * Fixed repository whitelist. The MVP does not accept arbitrary Git URLs from
 * users or from the model. Only these repositories may ever be prepared or
 * searched. (Plan §8.1, §6.2, §11.4)
 *
 * Deployment owners edit `repositories.config.json` and run
 * `npm run repositories:apply`. The command updates the marked generated areas and
 * creates a new SQL migration plus a matching database test. Do not edit generated
 * values by hand, and never derive a repository path from its display name.
 */

// <repository-catalog:generated:start>
export const DEFAULT_GITLAB_BASE_URL = 'https://git.example.com'

const GENERATED_REPOSITORIES = [
  {
    name: 'kdmanage-backend',
    path: '/kwork/manage/kdmanage-backend.git',
    url: `${DEFAULT_GITLAB_BASE_URL}/kwork/manage/kdmanage-backend.git`,
  },
  {
    name: 'kdmanage-frontend',
    path: '/kwork/manage/kdmanage-frontend.git',
    url: `${DEFAULT_GITLAB_BASE_URL}/kwork/manage/kdmanage-frontend.git`,
  },
  {
    name: 'kwork-server',
    path: '/kwork/kwork-server.git',
    url: `${DEFAULT_GITLAB_BASE_URL}/kwork/kwork-server.git`,
  },
  {
    name: 'tmanage-backend',
    path: '/kwork/manage/tmanage-backend.git',
    url: `${DEFAULT_GITLAB_BASE_URL}/kwork/manage/tmanage-backend.git`,
  },
  {
    name: 'tmanage-frontend',
    path: '/kwork/manage/tmanage-frontend.git',
    url: `${DEFAULT_GITLAB_BASE_URL}/kwork/manage/tmanage-frontend.git`,
  },
] as const
// <repository-catalog:generated:end>

export interface RepositoryCatalogEntry {
  name: string
  path: string
  url: string
}

function readRepositoryCatalog(): readonly RepositoryCatalogEntry[] {
  const raw = process.env.CRP_REPOSITORY_CATALOG_JSON
  if (!raw) return GENERATED_REPOSITORIES
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('CRP_REPOSITORY_CATALOG_JSON must be valid JSON')
  }
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new Error('CRP_REPOSITORY_CATALOG_JSON must contain 1 to 20 repositories')
  }
  const catalog = value.map((entry) => {
    if (typeof entry !== 'object' || entry === null) throw new Error('invalid repository catalog entry')
    const candidate = entry as Record<string, unknown>
    const name = typeof candidate.name === 'string' ? candidate.name : ''
    const path = typeof candidate.path === 'string' ? candidate.path : ''
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(name) || !/^\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+\.git$/.test(path) || path.includes('..')) {
      throw new Error('invalid repository name or path in CRP_REPOSITORY_CATALOG_JSON')
    }
    return { name, path, url: `${DEFAULT_GITLAB_BASE_URL}${path}` }
  })
  if (new Set(catalog.map((entry) => entry.name)).size !== catalog.length) {
    throw new Error('duplicate repository name in CRP_REPOSITORY_CATALOG_JSON')
  }
  return catalog
}

export const REPOSITORIES: readonly RepositoryCatalogEntry[] = readRepositoryCatalog()

// Deployment catalogs are configurable; runtime whitelist checks remain the security boundary.
export type RepositoryName = string

export const REPOSITORY_NAMES: readonly RepositoryName[] = REPOSITORIES.map(
  (r) => r.name,
) as RepositoryName[]

export const ALLOWED_BRANCHES = ['feature_dev', 'feature_sit', 'release'] as const
export type BranchName = (typeof ALLOWED_BRANCHES)[number]

/** True if the given string is one of the whitelisted repository names. */
export function isRepositoryName(value: unknown): value is RepositoryName {
  return (
    typeof value === 'string' &&
    REPOSITORY_NAMES.includes(value as RepositoryName)
  )
}

/** True if the given string is one of the three allowed branch names. */
export function isBranchName(value: unknown): value is BranchName {
  return (
    typeof value === 'string' &&
    (ALLOWED_BRANCHES as readonly string[]).includes(value)
  )
}

/**
 * Validate a trusted deployment GitLab origin. Repository paths are never
 * accepted from this value: only scheme + host + optional port may vary.
 */
export function normalizeGitLabBaseUrl(value: string): string {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocol')
    if (url.username || url.password || url.search || url.hash) throw new Error('credentials/query')
    if (url.pathname !== '/' && url.pathname !== '') throw new Error('path')
    return url.origin
  } catch {
    throw new Error('invalid GITLAB_BASE_URL: expected an HTTP(S) origin without credentials, path, query or hash')
  }
}

/**
 * Resolve a repository name to its whitelisted clone URL on the configured
 * trusted GitLab origin. The repository path always comes from REPOSITORIES.
 */
export function getRepositoryUrl(
  name: string,
  baseUrl: string = DEFAULT_GITLAB_BASE_URL,
): string {
  const repo = REPOSITORIES.find((r) => r.name === name)
  if (!repo) {
    throw new Error(`repository not in whitelist: ${redactRepoName(name)}`)
  }
  return `${normalizeGitLabBaseUrl(baseUrl)}${repo.path}`
}

/** Assert the branch is one of the allowed enum values. */
export function assertBranch(value: unknown): BranchName {
  if (!isBranchName(value)) {
    throw new Error(`branch not allowed: ${String(value)}`)
  }
  return value
}

/** Assert the repository name is whitelisted. */
export function assertRepositoryName(value: unknown): RepositoryName {
  if (!isRepositoryName(value)) {
    throw new Error(`repository not in whitelist: ${redactRepoName(value)}`)
  }
  return value
}

function redactRepoName(value: unknown): string {
  const s = String(value)
  return s.length > 64 ? `${s.slice(0, 64)}…` : s
}
