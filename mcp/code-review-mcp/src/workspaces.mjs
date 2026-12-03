/**
 * Linky 可选项目组清单（MCP 侧副本）。默认留空，不写入真实组织名称。
 *
 * 这份清单必须与 `src/components/linky/workspace-presets.ts` 完全一致，
 * 一致性由 `workspace-presets-sync.test.ts` 验证。前端与 MCP 使用不同模块系统，
 * 因此保留两份小型清单；调用方仍可输入部署环境里的完整项目组名称。
 */

export const LINKY_WORKSPACE_PRESETS = Object.freeze([])

/**
 * 按关键字筛项目组。
 *
 * 匹配不区分大小写，并且**子串命中即算**（而不是前缀），便于按简称查找候选项。
 */
export function filterWorkspaces(keyword, presets = LINKY_WORKSPACE_PRESETS) {
  const needle = String(keyword ?? '').trim().toLowerCase()
  if (needle === '') return [...presets]
  const hits = presets.filter((name) => name.toLowerCase().includes(needle))
  if (hits.length > 0) return hits
  // 子串没命中就退一步：把关键字拆成单字，为可选清单中的候选项评分。
  const chars = [...new Set([...needle])].filter((char) => char.trim() !== '')
  if (chars.length === 0) return []
  const scored = presets
    .map((name) => ({
      name,
      score: chars.filter((char) => name.toLowerCase().includes(char)).length,
    }))
    .filter((entry) => entry.score >= Math.min(2, chars.length))
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
  return scored.map((entry) => entry.name)
}
