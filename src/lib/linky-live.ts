/**
 * 浏览器直连 Linky 取数接口（V1.20 修订）。
 *
 * 为什么前端直连：需求在 Linky 那边随时在改，看板要的是**现在**的样子。走平台镜像就必然
 * 有一个"上次同步到什么时候"的中间状态，而那个状态本身就是误导。接口 CORS 全开
 * （实测回显任意 Origin），所以浏览器可以直接读。
 *
 * 如果接口只在专用网络/VPN 可达，拿不到数据时必须明确提示网络不可达，
 * 而不是显示一个空列表假装没有需求。
 *
 * 这里**只读**。把需求落进批次是另一条路径（`request_linky_batch_import` → Worker
 * 取数并冻结），原因是：让浏览器提供"需求正文"这一评审输入，平台无从判断它是否真的
 * 来自 Linky。
 */

import { runtimeConfig } from './runtime-config'

export function linkyApiBase(): string | null {
  const configured = runtimeConfig.linkyApiBaseUrl
  return configured && configured.trim() !== '' ? configured.replace(/\/+$/, '') : null
}

function requireLinkyApiBase(): string {
  const base = linkyApiBase()
  if (base === null) {
    throw new LinkyLiveError('未配置 Linky 取数接口，相关功能已停用；需要时请在部署配置中显式设置地址。', 'DISABLED')
  }
  return base
}

export interface LinkyLiveStory {
  issueId: string
  storyCode: string
  title: string
  workspaceId: string
  workspaceName: string
  statusLabel: string | null
  assigneeName: string | null
  iteration: string | null
  releaseWindow: string | null
  subjectName: string | null
}

export interface LinkyLiveTeamMember {
  id: string | null
  name: string
}

export interface LinkyLiveDetail {
  storyCode: string
  requirementDetail: string | null
  team: { req: LinkyLiveTeamMember[]; dev: LinkyLiveTeamMember[]; test: LinkyLiveTeamMember[] } | null
  teamResolveError: string | null
}

export interface LinkyLiveAttachment {
  id: string
  filename: string
  contentType: string | null
  sizeBytes: number | null
  downloadUrl: string
}

export type LinkyLiveErrorKind = 'NETWORK' | 'NOT_FOUND' | 'HTTP' | 'PARSE' | 'TIMEOUT' | 'DISABLED'

export class LinkyLiveError extends Error {
  readonly kind: LinkyLiveErrorKind

  constructor(message: string, kind: LinkyLiveErrorKind) {
    super(message)
    this.name = 'LinkyLiveError'
    this.kind = kind
  }
}

const UNREACHABLE =
  'Linky 取数接口连不上。请确认当前网络或 VPN 可以访问部署时配置的服务地址。'

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

async function getJson(
  url: string,
  signal?: AbortSignal,
  request: 'list' | 'detail' | 'attachments' = 'list',
): Promise<unknown> {
  const timeoutMs = request === 'list' ? 15_000 : 45_000
  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort(signal?.reason)
  if (signal?.aborted) cancel()
  else signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (response.status === 404) {
      throw new LinkyLiveError('Linky 里找不到这条需求或附件。', 'NOT_FOUND')
    }
    if (!response.ok) {
      throw new LinkyLiveError(`Linky 返回 HTTP ${response.status}`, 'HTTP')
    }
    try {
      return await response.json()
    } catch (error) {
      if (controller.signal.aborted) throw error
      throw new LinkyLiveError('Linky 返回的不是合法 JSON', 'PARSE')
    }
  } catch (error) {
    // React Query 取消旧查询时沿用取消语义，不伪装成网络故障。
    if (signal?.aborted) throw error
    if (timedOut) {
      throw new LinkyLiveError(
        request === 'list'
          ? 'Linky 响应超过 15 秒。跨全部项目组查询可能较慢，可输入完整项目组名称后按组查询。'
          : `Linky ${request === 'detail' ? '需求详情' : '附件列表'}响应超过 45 秒，请稍后重新打开详情重试。`,
        'TIMEOUT',
      )
    }
    if (error instanceof LinkyLiveError) throw error
    throw new LinkyLiveError(UNREACHABLE, 'NETWORK')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

function toStory(raw: Record<string, unknown>): LinkyLiveStory | null {
  const issueId = text(raw.id)
  const storyCode = text(raw.code)
  const workspaceId = text(raw.workspace_id)
  if (issueId === null || storyCode === null || workspaceId === null) return null
  return {
    issueId,
    storyCode,
    title: text(raw.title) ?? storyCode,
    workspaceId,
    workspaceName: text(raw.workspace_name) ?? '',
    statusLabel: text(raw.status),
    assigneeName: text(raw.assignee),
    iteration: text(raw.iteration),
    releaseWindow: text(raw.release_window),
    subjectName: text(raw.subject),
  }
}

/**
 * 拉一个范围内的全部故事。
 *
 * 为什么不按上游分页只取一页：上游 `/stories` 只认 `workspace_name` 与 `assignee_name`
 * 两个过滤参数，发布窗口、状态、编号关键字都只能在本地筛。手上只有一页时，这些筛选的
 * 口径就退化成"当前这一页"，下拉里也看不到其它页存在的取值。
 *
 * 不带工作区就是跨全部启用工作区汇总 —— 项目组下拉只能这么得到，因为接口没有
 * "列出工作区"的端点。`maxPages` 是安全阀：上游 total 与实际条数不一致时得有地方停下。
 */
export async function fetchLinkyStories(
  options: { workspaceName?: string | null; signal?: AbortSignal; maxPages?: number } = {},
): Promise<{ stories: LinkyLiveStory[]; total: number; scopes: number }> {
  const base = requireLinkyApiBase()
  const maxPages = Math.max(options.maxPages ?? 12, 1)
  const collected: LinkyLiveStory[] = []
  let total = 0
  let scopes = 1
  for (let page = 1; page <= maxPages; page += 1) {
    const url = new URL(`${base}/stories`)
    url.searchParams.set('page', String(page))
    url.searchParams.set('page_size', '200')
    if (options.workspaceName) url.searchParams.set('workspace_name', options.workspaceName)
    const payload = await getJson(url.toString(), options.signal)
    if (typeof payload !== 'object' || payload === null) {
      throw new LinkyLiveError('Linky 列表响应不是对象', 'PARSE')
    }
    const record = payload as Record<string, unknown>
    const items = Array.isArray(record.items) ? record.items : []
    total = typeof record.total === 'number' ? record.total : items.length
    scopes = typeof record.scopes === 'number' ? record.scopes : 1
    for (const item of items) {
      if (typeof item !== 'object' || item === null) continue
      const story = toStory(item as Record<string, unknown>)
      if (story !== null) collected.push(story)
    }
    if (items.length === 0 || collected.length >= total) break
  }
  return { stories: collected, total, scopes }
}

export async function fetchLinkyStoryDetail(
  storyCode: string,
  signal?: AbortSignal,
  issueId?: string,
): Promise<LinkyLiveDetail> {
  // 列表已提供 issue UUID；直接定位，避免上游按格式化编号逐个工作区查找。
  const payload = await getJson(
    `${requireLinkyApiBase()}/stories/${encodeURIComponent(issueId ?? storyCode)}`,
    signal,
    'detail',
  )
  const record = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>
  const fieldValues = (typeof record.field_values === 'object' && record.field_values !== null
    ? record.field_values
    : {}) as Record<string, unknown>
  const rawTeam = record.team
  const team =
    typeof rawTeam === 'object' && rawTeam !== null && !Array.isArray(rawTeam)
      ? (rawTeam as Record<string, unknown>)
      : null
  const members = (role: string): LinkyLiveTeamMember[] => {
    const list = team?.[role]
    if (!Array.isArray(list)) return []
    return list.flatMap((entry) => {
      if (typeof entry !== 'object' || entry === null) return []
      const name = text((entry as Record<string, unknown>).name)
      if (name === null) return []
      return [{ id: text((entry as Record<string, unknown>).id), name }]
    })
  }
  return {
    storyCode,
    // 实测上游 description 恒为空，正文在 field_values.gf_description。
    requirementDetail: text(fieldValues.gf_description) ?? text(record.description),
    team: team === null ? null : { req: members('req'), dev: members('dev'), test: members('test') },
    teamResolveError: text(record.team_resolve_error),
  }
}

export async function fetchLinkyAttachments(
  storyCode: string,
  signal?: AbortSignal,
  issueId?: string,
): Promise<LinkyLiveAttachment[]> {
  const storyId = encodeURIComponent(issueId ?? storyCode)
  const base = requireLinkyApiBase()
  const payload = await getJson(
    `${base}/stories/${storyId}/attachments`,
    signal,
    'attachments',
  )
  const record = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>
  const items = Array.isArray(record.items) ? record.items : []
  const seen = new Set<string>()
  const result: LinkyLiveAttachment[] = []
  for (const entry of items) {
    if (typeof entry !== 'object' || entry === null) continue
    const item = entry as Record<string, unknown>
    const id = text(item.id)
    const filename = text(item.filename)
    if (id === null || filename === null || seen.has(id)) continue
    seen.add(id)
    result.push({
      id,
      filename,
      contentType: text(item.content_type),
      sizeBytes: typeof item.size_bytes === 'number' ? item.size_bytes : null,
      // 刻意用平台的下载端点而不是上游返回的 download_url：后者实测直连返回 401。
      downloadUrl: `${base}/stories/${storyId}/attachments/${encodeURIComponent(id)}/download`,
    })
  }
  return result
}

export function describeLinkyLiveError(error: unknown): string {
  if (error instanceof LinkyLiveError) return error.message
  if (error instanceof Error) return error.message
  return String(error)
}
