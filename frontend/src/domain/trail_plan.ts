import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'trail_plan'
export const ENTITY = '踏查路线'
export const NAME = '踏查路线'
export const OPERATION_TERM = "发布路线"
export const FIELDS = ["路线名称", "起点", "终点", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["路线名称", "起点", "终点"]
export const STATUS_ORDER = ["待规划", "已发布", "已调整", "已关闭"]
export const ACTION_RULES: Record<string, string> = {"发布路线": "已发布", "调整路线": "已调整", "关闭路线": "已关闭"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(_values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  // 踏查路线串联调查样方，可检查活跃样方数量与路线的关系
  const quadratRows = _allRows['quadrat'] ?? []
  const activeQuadrats = quadratRows.filter(r => r.status !== '已废弃').length
  if (activeQuadrats === 0) {
    issues.push('当前没有活跃样方，踏查路线暂无串接对象')
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const published = rows.filter(r => r.status === '已发布').length
  const adjusted = rows.filter(r => r.status === '已调整').length
  const closed = rows.filter(r => r.status === '已关闭').length
  const activeRoute = rows.filter(r => r.status !== '已关闭').length
  const publishRate = total > 0 ? Math.round((published / total) * 100) : 0
  return { total, published, adjusted, closed, activeRoute, publishRate }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    const name = String(r['路线名称'] ?? '')
    if (name && seen.has(name)) {
      anomalies.push({ id: Number(r.id), reason: `路线名称「${name}」重复` })
    }
    if (name) seen.add(name)
    // 已关闭路线但仍有样方引用
    if (r.status === '已关闭') {
      anomalies.push({ id: Number(r.id), reason: `路线「${name}」已关闭，请确认是否仍有样方依赖此路线` })
    }
  }
  return { anomalies, total: anomalies.length }
}

export function domainSnapshot(rows: EntryRow[]) {
  const stats = aggregations(rows)
  const anomalyCheck = detectAnomalies(rows)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
    aggregations: stats,
    anomalyCount: anomalyCheck.total,
  }
}