import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'liana_survey'
export const ENTITY = '藤本调查'
export const NAME = '藤本调查'
export const OPERATION_TERM = "登记藤本"
export const FIELDS = ["藤本物种", "攀附乔木", "基部直径", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["藤本物种", "攀附乔木", "基部直径"]
export const STATUS_ORDER = ["待登记", "已登记", "已复核", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记藤本": "已登记", "复核数据": "已复核", "归档记录": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const species = values['藤本物种']?.trim()
  if (species) {
    const speciesRows = _allRows['plant_species'] ?? []
    if (!speciesRows.some(row => String(row['物种名称'] ?? '') === species)) {
      issues.push(`藤本物种「${species}」未在植物种类中登记`)
    }
  }
  const treeId = values['攀附乔木']?.trim()
  if (treeId) {
    const dbhRows = _allRows['dbh_measure'] ?? []
    if (!dbhRows.some(row => String(row['乔木编号'] ?? '') === treeId)) {
      issues.push(`攀附乔木编号「${treeId}」未在胸径测定中登记`)
    }
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const checked = rows.filter(r => r.status === '已复核' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const checkRate = total > 0 ? Math.round((checked / total) * 100) : 0
  // 藤本物种分布
  const bySpecies: Record<string, number> = {}
  for (const r of rows) {
    const sp = String(r['藤本物种'] ?? '未知')
    bySpecies[sp] = (bySpecies[sp] || 0) + 1
  }
  const totalDiameter = rows.reduce((sum, r) => sum + (parseFloat(String(r['基部直径'] ?? '0')) || 0), 0)
  const avgDiameter = total > 0 ? Math.round((totalDiameter / total) * 10) / 10 : 0
  return { total, checked, archived, checkRate, bySpecies, avgDiameter }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const diameter = parseFloat(String(r['基部直径'] ?? '-1'))
    if (diameter < 0) anomalies.push({ id: Number(r.id), reason: `基部直径${diameter}为负数` })
    if (!String(r['攀附乔木'] ?? '')) anomalies.push({ id: Number(r.id), reason: '缺少攀附乔木编号' })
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