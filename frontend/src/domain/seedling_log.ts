import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'seedling_log'
export const ENTITY = '更新幼苗'
export const NAME = '更新幼苗'
export const OPERATION_TERM = "登记幼苗"
export const FIELDS = ["母树物种", "幼苗数量", "更新方式", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["母树物种", "幼苗数量", "更新方式"]
export const STATUS_ORDER = ["待记录", "已记录", "已核实", "已汇总"]
export const ACTION_RULES: Record<string, string> = {"登记幼苗": "已记录", "核实数量": "已核实", "汇总上报": "已汇总"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const species = values['母树物种']?.trim()
  if (!species) return issues
  // 母树物种是否在植物种类中登记
  const speciesRows = _allRows['plant_species'] ?? []
  if (!speciesRows.some(row => String(row['物种名称'] ?? '') === species)) {
    issues.push(`母树物种「${species}」未在植物种类中登记`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const verified = rows.filter(r => r.status === '已核实' || r.status === '已汇总').length
  const summarized = rows.filter(r => r.status === '已汇总').length
  const verifyRate = total > 0 ? Math.round((verified / total) * 100) : 0
  // 更新方式分布
  const byMethod: Record<string, number> = {}
  for (const r of rows) {
    const method = String(r['更新方式'] ?? '未知')
    byMethod[method] = (byMethod[method] || 0) + 1
  }
  // 幼苗总数
  const totalSeedlings = rows.reduce((sum, r) => sum + (parseInt(String(r['幼苗数量'] ?? '0'), 10) || 0), 0)
  return { total, verified, summarized, verifyRate, byMethod, totalSeedlings }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  for (const r of rows) {
    const count = parseInt(String(r['幼苗数量'] ?? '-1'), 10)
    const species = String(r['母树物种'] ?? '')
    // 幼苗数量异常
    if (count < 0) anomalies.push({ id: Number(r.id), reason: `物种「${species}」幼苗数量为负数` })
    if (count > 1000) anomalies.push({ id: Number(r.id), reason: `物种「${species}」幼苗数量${count}过大` })
    // 未登记母树物种
    if (!species) anomalies.push({ id: Number(r.id), reason: '缺少母树物种名称' })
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