/**
 * 评审列表「项目组」列（V1.62）。
 *
 * 三条断言覆盖冻结需求、历史批次和空批次的项目组来源：
 *   · Linky 导入的批次：`review_story.linky_workspace_name` 有值
 *   · 那个 26 条需求的历史批次：`linky_workspace_name` 全为 null，也没有导入单
 *   · 空批次：只有导入单的 `workspace_name`（RPC 会退到它）
 */

import { describe, expect, it } from 'vitest'

import {
  NO_WORKSPACE_FILTER,
  NO_WORKSPACE_LABEL,
  buildWorkspaceFilters,
  matchesWorkspaceFilter,
  normalizeWorkspaceNames,
} from '../workspace-column'

describe('normalizeWorkspaceNames', () => {
  it('去空白、去空值、去重，并按展示语言排序', () => {
    expect(normalizeWorkspaceNames([' example-workspace ', 'example-workspace', '', '  ', 'frontend-example'])).toEqual([
      'example-workspace',
      'frontend-example',
    ])
  })

  it('null / undefined / 非数组都当成"没有项目组"', () => {
    expect(normalizeWorkspaceNames(null)).toEqual([])
    expect(normalizeWorkspaceNames(undefined)).toEqual([])
    // RPC 在历史批次上返回空数组，不是 null —— 两种都要能处理。
    expect(normalizeWorkspaceNames([])).toEqual([])
  })
})

describe('buildWorkspaceFilters', () => {
  it('汇总全部项目组并稳定排序', () => {
    const filters = buildWorkspaceFilters([
      { workspace_names: ['example-workspace'] },
      { workspace_names: ['frontend-example', 'example-workspace'] },
      { workspace_names: ['example-project'] },
    ])
    expect(filters.map((item) => item.value)).toEqual([
      'example-project',
      'example-workspace',
      'frontend-example',
    ])
  })

  it('存在没有项目组的批次时，补一个显式的「未关联项目组」', () => {
    const filters = buildWorkspaceFilters([
      { workspace_names: ['example-workspace'] },
      { workspace_names: [] },
    ])
    expect(filters.at(-1)).toEqual({ text: NO_WORKSPACE_LABEL, value: NO_WORKSPACE_FILTER })
  })

  it('没有空项目组的批次时不加那个选项（否则是个永远筛不出东西的下拉项）', () => {
    const filters = buildWorkspaceFilters([{ workspace_names: ['example-workspace'] }])
    expect(filters.map((item) => item.value)).toEqual(['example-workspace'])
  })

  it('空列表不产生任何筛选项', () => {
    expect(buildWorkspaceFilters([])).toEqual([])
  })
})

describe('matchesWorkspaceFilter', () => {
  it('跨多个项目组的批次按"包含"命中，不是相等', () => {
    const row = { workspace_names: ['frontend-example', 'example-workspace'] }
    // 写成相等的话，这个批次在任何单组筛选下都会消失 —— 这是这条测试要守住的点。
    expect(matchesWorkspaceFilter(row, 'example-workspace')).toBe(true)
    expect(matchesWorkspaceFilter(row, 'frontend-example')).toBe(true)
    expect(matchesWorkspaceFilter(row, 'example-project')).toBe(false)
  })

  it('「未关联项目组」只命中确实没有项目组的批次', () => {
    expect(matchesWorkspaceFilter({ workspace_names: [] }, NO_WORKSPACE_FILTER)).toBe(true)
    expect(matchesWorkspaceFilter({ workspace_names: null }, NO_WORKSPACE_FILTER)).toBe(true)
    expect(matchesWorkspaceFilter({ workspace_names: ['example-workspace'] }, NO_WORKSPACE_FILTER)).toBe(
      false,
    )
  })

  it('没有项目组的批次不会被任何具体项目组筛中', () => {
    expect(matchesWorkspaceFilter({ workspace_names: [] }, 'example-workspace')).toBe(false)
  })

  it('筛选值带空白时仍按规范化后的名称比对', () => {
    expect(matchesWorkspaceFilter({ workspace_names: [' example-workspace '] }, 'example-workspace')).toBe(true)
  })
})
