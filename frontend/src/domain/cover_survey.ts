import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'cover_survey'
export const ENTITY = '覆盖度测量'
export const NAME = '覆盖度测量'
export const OPERATION_TERM = "登记测量"
export const FIELDS = ["物种名称", "覆盖百分比", "测量日期", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物种名称", "覆盖百分比", "测量日期"]
export const STATUS_ORDER = ["待测量", "已测量", "已核实", "已封存"]
export const ACTION_RULES: Record<string, string> = {"登记测量": "已测量", "提交核实": "已核实", "封存数据": "已封存"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function validateCrossModule(values: Record<string, string>, _allRows: Record<string, EntryRow[]> = allRows()): string[] {
  const issues: string[] = []
  const speciesName = values['物种名称']?.trim()
  if (!speciesName) return issues
  // 物种名称是否在植物种类中确认
  const speciesRows = _allRows['plant_species'] ?? []
  const found = speciesRows.some(row => String(row['物种名称'] ?? '') === speciesName)
  if (!found) {
    issues.push(`物种「${speciesName}」未在植物种类中登记`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const verified = rows.filter(r => r.status === '已核实' || r.status === '已封存').length
  const sealed = rows.filter(r => r.status === '已封存').length
  const verifyRate = total > 0 ? Math.round((verified / total) * 100) : 0
  // 覆盖率分布
  let lowCover = 0, midCover = 0, highCover = 0
  for (const r of rows) {
    const pct = parseFloat(String(r['覆盖百分比'] ?? '0'))
    if (pct <= 25) lowCover++
    else if (pct <= 50) midCover++
    else highCover++
  }
  return { total, verified, sealed, verifyRate, coverDistribution: { low: lowCover, mid: midCover, high: highCover } }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Map<string, number>()
  for (const r of rows) {
    const species = String(r['物种名称'] ?? '')
    const pct = parseFloat(String(r['覆盖百分比'] ?? '-1'))
    // 覆盖百分比越界
    if (pct < 0 || pct > 100) {
      anomalies.push({ id: Number(r.id), reason: `物种「${species}」覆盖百分比${pct}越界（应为0-100）` })
    }
    // 同一物种多次测量
    if (species) {
      if (seen.has(species)) {
        anomalies.push({ id: Number(r.id), reason: `物种「${species}」存在重复测量记录` })
      }
      seen.set(species, Number(r.id))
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