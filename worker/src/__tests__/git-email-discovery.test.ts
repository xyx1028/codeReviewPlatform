import { describe, expect, it } from 'vitest'
import { TEST_REPOSITORIES } from './repository-catalog.fixture.js'
import { GitLabReadonlyClient, GitLabReadonlyError } from '../git/gitlab-readonly-client.js'
import { gitEmailDiscoveryErrorCode } from '../index.js'

const BASE = 'https://git.example.com'

interface StubRoute {
  body: unknown
  nextPage?: string
}

/**
 * 按 path+query 精确匹配的 GitLab stub。
 *
 * 故意不做模糊匹配：这个测试要守住的正是"请求打到了哪个 endpoint、带了哪个 author_id"，
 * 模糊匹配会让 URL 拼错的回归悄悄通过。
 */
function stubFetch(routes: Record<string, StubRoute>, calls: string[] = []) {
  const impl = (async (input: unknown) => {
    const url = new URL(String(input))
    const key = `${url.pathname}?${[...url.searchParams.entries()]
      .filter(([name]) => name !== 'per_page' && name !== 'page')
      .map(([name, value]) => `${name}=${value}`)
      .sort()
      .join('&')}`
    calls.push(key)
    const route = routes[key]
    if (route === undefined) {
      return new Response('[]', { status: 404, headers: { 'content-type': 'application/json' } })
    }
    return new Response(JSON.stringify(route.body), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        ...(route.nextPage === undefined ? {} : { 'x-next-page': route.nextPage }),
      },
    })
  }) as unknown as typeof fetch
  return { impl, calls }
}

const NOW = new Date('2026-09-20T00:00:00.000Z')
const UPDATED_AFTER = new Date(NOW.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString()

function mrListKey(project: string, authorId: string): string {
  return `/api/v4/projects/${encodeURIComponent(project)}/merge_requests`
    + `?author_id=${authorId}&order_by=updated_at&scope=all&sort=desc&state=all`
    + `&updated_after=${UPDATED_AFTER}`
}

function mrCommitsKey(project: string, iid: number): string {
  return `/api/v4/projects/${encodeURIComponent(project)}/merge_requests/${iid}/commits?`
}

/** 邮箱归属反查（V1.13.1）：`GET /users?search=<邮箱>`。 */
function emailOwnerKey(email: string): string {
  return `/api/v4/users?search=${email}`
}

describe('GitLabReadonlyClient.discoverAuthorCommitEmails', () => {
  it('用用户名换 id，再从他自己的 MR 里聚合出提交邮箱候选', async () => {
    const { impl, calls } = stubFetch({
      '/api/v4/users?username=test_user': {
        body: [{ id: 1001, username: 'test_user', name: '示例用户' }],
      },
      [mrListKey('kwork/manage/tmanage-backend', '1001')]: {
        body: [
          { iid: 3725, updated_at: '2026-09-19T02:00:00Z' },
          { iid: 3611, updated_at: '2026-09-15T02:00:00Z' },
        ],
      },
      [mrListKey('kwork/manage/kdmanage-backend', '1001')]: {
        body: [{ iid: 88, updated_at: '2026-09-10T02:00:00Z' }],
      },
      [mrListKey('kwork/manage/kdmanage-frontend', '1001')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-frontend', '1001')]: { body: [] },
      [mrListKey('kwork/kwork-server', '1001')]: { body: [] },
      [mrCommitsKey('kwork/manage/tmanage-backend', 3725)]: {
        body: [
          {
            id: 'a'.repeat(40),
            author_email: 'Test.User@Example.com',
            author_name: '示例用户',
            committed_date: '2026-09-18T10:00:00+08:00',
          },
          {
            // 同一封邮箱的第二条提交：计数要去重到 sha，而不是重复累加同一个 sha
            id: 'b'.repeat(40),
            author_email: 'test.user@example.com',
            author_name: 'test_user',
            committed_date: '2026-09-19T11:00:00+08:00',
          },
          { id: 'b'.repeat(40), author_email: 'test.user@example.com', author_name: 'test_user' },
        ],
      },
      [mrCommitsKey('kwork/manage/tmanage-backend', 3611)]: {
        body: [
          {
            id: 'c'.repeat(40),
            author_email: 'old.user@example.com',
            author_name: 'user_a',
            committed_date: '2026-09-11T09:00:00+08:00',
          },
          // 残缺记录：没有 sha 或邮箱形状不对的一律丢掉，不能让整次查找失败
          { id: 'd'.repeat(40), author_email: 'not-an-email' },
          { author_email: 'missing.sha@example.com' },
        ],
      },
      [mrCommitsKey('kwork/manage/kdmanage-backend', 88)]: {
        body: [
          {
            id: 'e'.repeat(40),
            author_email: 'test.user@example.com',
            author_name: '示例用户',
            committed_date: '2026-09-09T09:00:00+08:00',
          },
        ],
      },
      // 归属反查：GitLab 说这个邮箱就是 1001 自己的
      [emailOwnerKey('test.user@example.com')]: {
        body: [{ id: 1001, username: 'test_user' }],
      },
      // 私人邮箱在 GitLab 上查不到 → 落到较弱的判据
      [emailOwnerKey('old.user@example.com')]: { body: [] },
    })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE,
      apiToken: 'test-token',
      fetchImpl: impl,
      now: () => NOW,
    })

    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'test_user',
      lookbackDays: 365,
    })

    expect(result.gitlabUserId).toBe('1001')
    expect(result.gitlabDisplayName).toBe('示例用户')
    expect(result.mergeRequestCount).toBe(3)
    expect(result.partial).toBe(false)
    expect(result.candidates).toEqual([
      {
        email: 'test.user@example.com',
        author_names: ['test_user', '示例用户'],
        commit_count: 3,
        last_committed_at: '2026-09-19T11:00:00+08:00',
        repositories: { 'kdmanage-backend': 1, 'tmanage-backend': 2 },
        merge_request_refs: ['kdmanage-backend!88', 'tmanage-backend!3725'],
        match_reason: 'GITLAB_EMAIL_MATCH',
      },
      {
        email: 'old.user@example.com',
        author_names: ['user_a'],
        commit_count: 1,
        last_committed_at: '2026-09-11T09:00:00+08:00',
        repositories: { 'tmanage-backend': 1 },
        merge_request_refs: ['tmanage-backend!3611'],
        // 作者名 user_a 与用户名对不上、邮箱也不在 GitLab 上，但它是他自己那个 MR 的唯一作者
        match_reason: 'SOLE_AUTHOR_IN_OWN_MERGE_REQUEST',
      },
    ])
    expect(result.excludedCandidateCount).toBe(0)
    // 四个白名单仓库各问一次 MR 列表，且只问白名单
    // 每个受评审仓库各查一次 MR 列表。
    expect(calls.filter((call) => call.includes('/merge_requests?')).length).toBe(
      TEST_REPOSITORIES.length
    )
    expect(calls.some((call) => call.includes('not-in-whitelist'))).toBe(false)
  })

  it('审核人提的集成 MR 里别人的提交邮箱必须被剔除（sample_one 场景）', async () => {
    const { impl } = stubFetch({
      '/api/v4/users?username=sample_one': {
        body: [{ id: 2956, username: 'sample_one', name: 'sample_one' }],
      },
      [mrListKey('kwork/manage/kdmanage-backend', '2956')]: {
        body: [
          // 集成 MR：源分支是共享分支，里面是全组人的提交
          { iid: 1796, updated_at: '2026-09-19T02:00:00Z', source_branch: 'feature_sit', target_branch: 'release' },
          // 他自己的功能 MR
          { iid: 1794, updated_at: '2026-09-18T02:00:00Z', source_branch: 'feature_sit_gujin', target_branch: 'feature_sit' },
        ],
      },
      [mrListKey('kwork/manage/kdmanage-frontend', '2956')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-backend', '2956')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-frontend', '2956')]: { body: [] },
      [mrListKey('kwork/kwork-server', '2956')]: { body: [] },
      [mrCommitsKey('kwork/manage/kdmanage-backend', 1796)]: {
        body: [
          // 别人的提交占绝大多数：过滤前它会排在第一个候选
          ...Array.from({ length: 5 }, (_value, index) => ({
            id: `${index}`.repeat(40),
            author_email: 'sample_two@example.com',
            author_name: 'sample_two',
            committed_date: '2026-09-17T02:00:00Z',
          })),
          {
            id: 'a'.repeat(40),
            author_email: 'sample_one@example.com',
            author_name: 'sample_one',
            committed_date: '2026-09-18T02:00:00Z',
          },
          // 既查不到 GitLab 账号、作者名也对不上：只出现在集成 MR 里 → 无依据，剔除
          {
            id: 'b'.repeat(40),
            author_email: 'external.user@example.com',
            author_name: 'sample_three',
            committed_date: '2026-09-16T02:00:00Z',
          },
        ],
      },
      [mrCommitsKey('kwork/manage/kdmanage-backend', 1794)]: {
        body: [{
          id: 'c'.repeat(40),
          author_email: 'sample_one@example.com',
          author_name: 'sample_one',
          committed_date: '2026-09-18T03:00:00Z',
        }],
      },
      [emailOwnerKey('sample_one@example.com')]: { body: [{ id: 2956, username: 'sample_one' }] },
      [emailOwnerKey('sample_two@example.com')]: { body: [{ id: 2960, username: 'sample_two' }] },
      [emailOwnerKey('external.user@example.com')]: { body: [] },
    })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'sample_one', lookbackDays: 365,
    })

    expect(result.candidates.map((candidate) => candidate.email)).toEqual(['sample_one@example.com'])
    expect(result.candidates[0]?.match_reason).toBe('GITLAB_EMAIL_MATCH')
    expect(result.candidates[0]?.commit_count).toBe(2)
    expect(result.excludedCandidateCount).toBe(2)
    expect(result.partial).toBe(false)
  })

  it('归属反查失败时不剔除也不放行别人的邮箱，只标 partial', async () => {
    const { impl } = stubFetch({
      '/api/v4/users?username=sample_one': {
        body: [{ id: 2956, username: 'sample_one', name: 'sample_one' }],
      },
      [mrListKey('kwork/manage/kdmanage-backend', '2956')]: {
        body: [{ iid: 1796, updated_at: '2026-09-19T02:00:00Z', source_branch: 'feature_sit' }],
      },
      [mrListKey('kwork/manage/kdmanage-frontend', '2956')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-backend', '2956')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-frontend', '2956')]: { body: [] },
      [mrListKey('kwork/kwork-server', '2956')]: { body: [] },
      [mrCommitsKey('kwork/manage/kdmanage-backend', 1796)]: {
        body: [
          { id: 'a'.repeat(40), author_email: 'sample_one@example.com', author_name: 'sample_one' },
          { id: 'b'.repeat(40), author_email: 'sample_two@example.com', author_name: 'sample_two' },
        ],
      },
      // 两个 search 都没有路由 → 404 → 归属查不到
    })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'sample_one', lookbackDays: 365,
    })
    // 查不到归属时只剩作者名判据：本人的留下，别人的照样进不来
    expect(result.candidates.map((candidate) => candidate.email)).toEqual(['sample_one@example.com'])
    expect(result.candidates[0]?.match_reason).toBe('AUTHOR_NAME_MATCH')
    expect(result.excludedCandidateCount).toBe(1)
    expect(result.partial).toBe(true)
  })

  it('大小写不同的用户名可以匹配，但必须是精确用户名而不是模糊命中', async () => {
    const { impl } = stubFetch({
      '/api/v4/users?username=Test_User': {
        body: [
          { id: 7, username: 'test_user_2', name: '同名的另一个人' },
          { id: 8, username: 'TEST_USER', name: '示例用户' },
        ],
      },
      [mrListKey('kwork/manage/kdmanage-backend', '8')]: { body: [] },
      [mrListKey('kwork/manage/kdmanage-frontend', '8')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-backend', '8')]: { body: [] },
      [mrListKey('kwork/manage/tmanage-frontend', '8')]: { body: [] },
      [mrListKey('kwork/kwork-server', '8')]: { body: [] },
    })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'Test_User',
      lookbackDays: 365,
    })
    expect(result.gitlabUserId).toBe('8')
    expect(result.candidates).toEqual([])
  })

  it('用户名查不到时以 GITLAB_USER_NOT_FOUND 失败', async () => {
    const { impl } = stubFetch({ '/api/v4/users?username=ghost': { body: [] } })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    await expect(client.discoverAuthorCommitEmails({
      gitlabUsername: 'ghost', lookbackDays: 365,
    })).rejects.toMatchObject({ code: 'GITLAB_USER_NOT_FOUND' })
  })

  it('没有配 API token 时立刻失败，而不是静默返回空候选', async () => {
    const client = new GitLabReadonlyClient({ baseUrl: BASE, apiToken: null })
    await expect(client.discoverAuthorCommitEmails({
      gitlabUsername: 'test_user', lookbackDays: 365,
    })).rejects.toMatchObject({ code: 'GITLAB_API_TOKEN_MISSING' })
  })

  it('用户名形状不合法时不发任何请求', async () => {
    const { impl, calls } = stubFetch({})
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    await expect(client.discoverAuthorCommitEmails({
      gitlabUsername: 'bad name!', lookbackDays: 365,
    })).rejects.toBeInstanceOf(GitLabReadonlyError)
    expect(calls).toEqual([])
  })

  it('单个仓库读失败只标 partial，其余仓库的候选照常返回', async () => {
    const { impl } = stubFetch({
      '/api/v4/users?username=test_user': {
        body: [{ id: 1001, username: 'test_user', name: '示例用户' }],
      },
      // kdmanage-* 两个仓库没有路由 → stub 返回 404 → 被计入 partial
      [mrListKey('kwork/manage/tmanage-backend', '1001')]: {
        body: [{ iid: 1, updated_at: '2026-09-19T02:00:00Z' }],
      },
      [mrListKey('kwork/manage/tmanage-frontend', '1001')]: { body: [] },
      [mrListKey('kwork/kwork-server', '1001')]: { body: [] },
      [mrCommitsKey('kwork/manage/tmanage-backend', 1)]: {
        body: [{
          id: 'f'.repeat(40),
          author_email: 'test.user@example.com',
          author_name: '示例用户',
          committed_date: '2026-09-19T11:00:00+08:00',
        }],
      },
      [emailOwnerKey('test.user@example.com')]: { body: [] },
    })
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'test_user', lookbackDays: 365,
    })
    expect(result.partial).toBe(true)
    expect(result.candidates.map((candidate) => candidate.email)).toEqual(['test.user@example.com'])
  })

  it('MR 数超过上限时截断并标 partial，先取最近更新的', async () => {
    const many = Array.from({ length: 5 }, (_value, index) => ({
      iid: index + 1,
      updated_at: `2026-09-${String(10 + index).padStart(2, '0')}T02:00:00Z`,
    }))
    const routes: Record<string, StubRoute> = {
      '/api/v4/users?username=test_user': {
        body: [{ id: 1001, username: 'test_user' }],
      },
      [mrListKey('kwork/manage/tmanage-backend', '1001')]: { body: many },
      [mrListKey('kwork/manage/tmanage-frontend', '1001')]: { body: [] },
      [mrListKey('kwork/kwork-server', '1001')]: { body: [] },
      [mrListKey('kwork/manage/kdmanage-backend', '1001')]: { body: [] },
      [mrListKey('kwork/manage/kdmanage-frontend', '1001')]: { body: [] },
    }
    // 只有最近两个 MR（iid 5、4）应该被读取
    routes[mrCommitsKey('kwork/manage/tmanage-backend', 5)] = {
      body: [{ id: '5'.repeat(40), author_email: 'newest@example.com', committed_date: '2026-09-14T02:00:00Z' }],
    }
    routes[mrCommitsKey('kwork/manage/tmanage-backend', 4)] = {
      body: [{ id: '4'.repeat(40), author_email: 'newest@example.com', committed_date: '2026-09-13T02:00:00Z' }],
    }
    routes[emailOwnerKey('newest@example.com')] = { body: [] }
    const { impl, calls } = stubFetch(routes)
    const client = new GitLabReadonlyClient({ repositories: TEST_REPOSITORIES,
      baseUrl: BASE, apiToken: 'test-token', fetchImpl: impl, now: () => NOW,
    })
    const result = await client.discoverAuthorCommitEmails({
      gitlabUsername: 'test_user', lookbackDays: 365, maxMergeRequests: 2,
    })
    expect(result.mergeRequestCount).toBe(2)
    expect(result.partial).toBe(true)
    expect(result.candidates).toEqual([{
      email: 'newest@example.com',
      author_names: [],
      commit_count: 2,
      last_committed_at: '2026-09-14T02:00:00Z',
      repositories: { 'tmanage-backend': 2 },
      merge_request_refs: ['tmanage-backend!4', 'tmanage-backend!5'],
      match_reason: 'SOLE_AUTHOR_IN_OWN_MERGE_REQUEST',
    }])
    expect(calls.filter((call) => call.includes('/commits?'))).toEqual([
      mrCommitsKey('kwork/manage/tmanage-backend', 5),
      mrCommitsKey('kwork/manage/tmanage-backend', 4),
    ])
  })
})

describe('gitEmailDiscoveryErrorCode', () => {
  it('GitLab 侧的错误码原样保留', () => {
    expect(gitEmailDiscoveryErrorCode(new GitLabReadonlyError('GITLAB_USER_NOT_FOUND', 'x')))
      .toBe('GITLAB_USER_NOT_FOUND')
    expect(gitEmailDiscoveryErrorCode(new GitLabReadonlyError('MR_METADATA_TIMEOUT', 'x')))
      .toBe('MR_METADATA_TIMEOUT')
  })

  it('数据库抛的稳定错误码必须透出，不能收敛成通用失败', () => {
    // 本地实测踩过：pepper 没配时被吞成 GIT_EMAIL_DISCOVERY_FAILED，
    // 页面只会说"请重试"，而真正要做的是让管理员去配 Vault secret。
    expect(gitEmailDiscoveryErrorCode(new Error(
      'failed to run RPC complete_git_email_discovery: IDENTITY_PEPPER_MISSING',
    ))).toBe('IDENTITY_PEPPER_MISSING')
    expect(gitEmailDiscoveryErrorCode(new Error('… TASK_LEASE_LOST …'))).toBe('TASK_LEASE_LOST')
    expect(gitEmailDiscoveryErrorCode(new Error('… GIT_EMAIL_CANDIDATE_LIST_INVALID …')))
      .toBe('GIT_EMAIL_CANDIDATE_LIST_INVALID')
  })

  it('认不出来的异常才退化成通用失败', () => {
    expect(gitEmailDiscoveryErrorCode(new Error('socket hang up'))).toBe('GIT_EMAIL_DISCOVERY_FAILED')
    expect(gitEmailDiscoveryErrorCode('boom')).toBe('GIT_EMAIL_DISCOVERY_FAILED')
  })
})
