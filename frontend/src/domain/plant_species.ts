import type { EntryRow } from '@/data/types'
import { allRows } from '@/data/local-store'

export const MODULE = 'plant_species'
export const ENTITY = '植物种类'
export const NAME = '植物种类'
export const OPERATION_TERM = "确认物种"
export const FIELDS = ["物种名称", "拉丁学名", "生活型", "登记编号", "调查员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物种名称", "拉丁学名", "生活型"]
export const STATUS_ORDER = ["待鉴定", "已确认", "已复核", "已归档"]
export const ACTION_RULES: Record<string, string> = {"确认物种": "已确认", "复核物种": "已复核", "归档记录": "已归档"}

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
  // 物种名称是否在物候记录中存在
  const phenologyRows = _allRows['phenology'] ?? []
  if (phenologyRows.some(row => String(row['物种名称'] ?? '') === speciesName)) {
    issues.push(`物种「${speciesName}」在物候记录中已有记录`)
  }
  // 物种名称是否在覆盖度测量中存在
  const coverRows = _allRows['cover_survey'] ?? []
  if (coverRows.some(row => String(row['物种名称'] ?? '') === speciesName)) {
    issues.push(`物种「${speciesName}」在覆盖度测量中已有记录`)
  }
  return issues
}

export function aggregations(rows: EntryRow[]) {
  const total = rows.length
  const identified = rows.filter(r => r.status !== '待鉴定').length
  const archived = rows.filter(r => r.status === '已归档').length
  const identifyRate = total > 0 ? Math.round((identified / total) * 100) : 0
  // 生活型分布
  const byLifeForm: Record<string, number> = {}
  for (const r of rows) {
    const form = String(r['生活型'] ?? '未知')
    byLifeForm[form] = (byLifeForm[form] || 0) + 1
  }
  return { total, identified, archived, identifyRate, byLifeForm }
}

export function detectAnomalies(rows: EntryRow[], _allRows?: Record<string, EntryRow[]>) {
  const all = _allRows ?? allRows()
  const anomalies: { id: number; reason: string }[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    const name = String(r['物种名称'] ?? '')
    const latinName = String(r['拉丁学名'] ?? '')
    // 重复物种名称
    if (name && seen.has(name)) {
      anomalies.push({ id: Number(r.id), reason: `物种名称「${name}」重复` })
    }
    if (name) seen.add(name)
    // 物种已归档但在物候记录中仍有未完成记录
    if (r.status === '已归档') {
      const phenologyRows = all['phenology'] ?? []
      if (phenologyRows.some(pr => String(pr['物种名称'] ?? '') === name && pr.status !== '已归档')) {
        anomalies.push({ id: Number(r.id), reason: `已归档物种「${name}」在物候记录中仍有未归档记录` })
      }
    }
    // 拉丁学名为空
    if (!latinName) {
      anomalies.push({ id: Number(r.id), reason: `物种「${name}」缺少拉丁学名` })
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