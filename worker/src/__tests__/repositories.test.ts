import { describe, it, expect } from 'vitest'
import {
  assertBranch,
  assertRepositoryName,
  getRepositoryUrl,
  normalizeGitLabBaseUrl,
  DEFAULT_GITLAB_BASE_URL,
  isBranchName,
  isRepositoryName,
  REPOSITORIES,
  REPOSITORY_NAMES,
  ALLOWED_BRANCHES,
} from '../git/repositories.js'

describe('branch enum validation', () => {
  it('accepts the three allowed branches', () => {
    for (const b of ALLOWED_BRANCHES) {
      expect(isBranchName(b)).toBe(true)
      expect(assertBranch(b)).toBe(b)
    }
  })

  it('rejects unknown or malformed branches', () => {
    for (const b of ['main', 'master', 'FEATURE_DEV', 'feature-dev', '', null, 123]) {
      expect(isBranchName(b as unknown)).toBe(false)
    }
    expect(() => assertBranch('main')).toThrow(/branch not allowed/)
  })
})

describe('repository whitelist', () => {
  it('has a non-empty, unique configured repository catalog', () => {
    expect(REPOSITORY_NAMES.length).toBeGreaterThan(0)
    expect(new Set(REPOSITORY_NAMES).size).toBe(REPOSITORY_NAMES.length)
  })

  it('resolves whitelisted names to example git URLs', () => {
    for (const r of REPOSITORIES) {
      expect(getRepositoryUrl(r.name)).toBe(r.url)
      expect(r.url.startsWith(`${DEFAULT_GITLAB_BASE_URL}/`)).toBe(true)
      expect(isRepositoryName(r.name)).toBe(true)
      expect(assertRepositoryName(r.name)).toBe(r.name)
    }
  })

  it('keeps every configured repository path explicit and normalized', () => {
    for (const repository of REPOSITORIES) {
      expect(repository.path).toMatch(/^\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+\.git$/)
      expect(repository.path).not.toContain('..')
    }
  })

  it('supports a trusted custom origin while keeping every repository path fixed', () => {
    const first = REPOSITORIES[0]
    expect(getRepositoryUrl(first.name, 'http://git-mock:8080')).toBe(
      `http://git-mock:8080${first.path}`,
    )
    expect(normalizeGitLabBaseUrl('https://git.example.com/')).toBe('https://git.example.com')
  })

  it('rejects unsafe GitLab base URLs', () => {
    for (const value of [
      'ftp://git.example.com',
      'https://user:password@git.example.com',
      'https://git.example.com/attacker-controlled',
      'https://git.example.com?token=value',
      'https://git.example.com#fragment',
      'not-a-url',
    ]) {
      expect(() => normalizeGitLabBaseUrl(value)).toThrow(/invalid GITLAB_BASE_URL/)
    }
  })

  it('rejects arbitrary repository names and URLs', () => {
    expect(isRepositoryName('evil-repo')).toBe(false)
    expect(isRepositoryName('https://attacker.example/repo.git')).toBe(false)
    expect(() => getRepositoryUrl('evil-repo')).toThrow(/not in whitelist/)
    expect(() => getRepositoryUrl('https://attacker.example/x.git')).toThrow(/not in whitelist/)
    expect(() => assertRepositoryName('nope')).toThrow(/not in whitelist/)
  })
})
