import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'phenology'
export const ENTITY = '物候记录'
export const NAME = '物候记录'
export const OPERATION_TERM = "登记物候"
export const FIELDS = ["物种名称", "物候期", "记录日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物种名称", "物候期", "记录日期"]
export const STATUS_ORDER = ["待记录", "已记录", "已比对", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记物候": "已记录", "比对趋势": "已比对", "归档记录": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const species = values['物种名称']?.trim()
  if (species) {
    const speciesRows = _allRows['plant_species'] ?? []
    if (!speciesRows.some(row => String(row['物种名称'] ?? '') === species)) {
      issues.push(`物种「${species}」未在植物种类中登记`)
    }
  }
  const phase = values['物候期']?.trim()
  if (phase && !['展叶期', '开花期', '结实期', '叶变色期', '落叶期', '休眠期'].includes(phase)) {
    issues.push(`物候期「${phase}」不在标准物候期范围内`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const compared = rows.filter(r => r.status === '已比对' || r.status === '已归档').length
  const archived = rows.filter(r => r.status === '已归档').length
  const compareRate = total > 0 ? Math.round((compared / total) * 100) : 0
  // 物候期分布
  const byPhase: Record<string, number> = {}
  for (const r of rows) {
    const phase = String(r['物候期'] ?? '未知')
    byPhase[phase] = (byPhase[phase] || 0) + 1
  }
  // 物种分布
  const bySpecies: Record<string, number> = {}
  for (const r of rows) {
    const sp = String(r['物种名称'] ?? '未知')
    bySpecies[sp] = (bySpecies[sp] || 0) + 1
  }
  return { total, compared, archived, compareRate, byPhase, bySpecies }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Map<string, string>()
  for (const r of rows) {
    const species = String(r['物种名称'] ?? '')
    const phase = String(r['物候期'] ?? '')
    const key = `${species}|${phase}`
    if (species && phase) {
      if (seen.has(key)) {
        anomalies.push({ id: Number(r.id), reason: `物种「${species}」的「${phase}」记录重复` })
      }
      seen.set(key, String(r.id))
    }
    if (!species) anomalies.push({ id: Number(r.id), reason: '缺少物种名称' })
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