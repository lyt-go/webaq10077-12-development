import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'season_report'
export const ENTITY = '年度报告'
export const NAME = '年度报告'
export const OPERATION_TERM = "提交报告"
export const FIELDS = ["报告年度", "样方数量", "主要发现", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["报告年度", "样方数量", "主要发现"]
export const STATUS_ORDER = ["待编写", "已提交", "已审核", "已发布"]
export const ACTION_RULES: Record<string, string> = {"提交报告": "已提交", "审核报告": "已审核", "发布报告": "已发布"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const year = values['报告年度']?.trim()
  const quadratCount = parseInt(String(values['样方数量'] ?? '0'), 10)
  if (quadratCount > 0) {
    const quadratRows = _allRows['quadrat'] ?? []
    const actualActive = quadratRows.filter(r => r.status !== '已废弃').length
    if (quadratCount !== actualActive) {
      issues.push(`报告样方数量${quadratCount}与当前活跃样方${actualActive}不一致`)
    }
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const approved = rows.filter(r => r.status === '已审核' || r.status === '已发布').length
  const published = rows.filter(r => r.status === '已发布').length
  const approveRate = total > 0 ? Math.round((approved / total) * 100) : 0
  const byYear: Record<string, number> = {}
  for (const r of rows) {
    const y = String(r['报告年度'] ?? '未知')
    byYear[y] = (byYear[y] || 0) + 1
  }
  return { total, approved, published, approveRate, byYear }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    const year = String(r['报告年度'] ?? '')
    if (year && seen.has(year)) {
      anomalies.push({ id: Number(r.id), reason: `报告年度「${year}」存在重复报告` })
    }
    if (year) seen.add(year)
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